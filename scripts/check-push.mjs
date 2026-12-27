/**
 * Runs by itself before every push (.githooks/pre-push). Looks at each commit about to become public:
 * its message, the names of its files and their whole contents. Refuses the push if anything private is in it.
 * Commits that are already public are not looked at again.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { needsCorrection } from "./lib/corrections.mjs";
import { findBlocked, isPrivatePath, loadBlocked, looksRaw } from "./lib/blocked.mjs";

const git = (...args) => execFileSync("git", args, { maxBuffer: 1 << 30 });
const lines = (buf) => buf.toString("utf8").split("\n").filter(Boolean);
const ZERO = /^0+$/;

function hasCommit(sha) {
  try {
    execFileSync("git", ["cat-file", "-e", `${sha}^{commit}`], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function checkCommit(sha, list) {
  const found = [];
  const look = (text, where) => {
    const hits = findBlocked(text, list);
    if (hits.length) found.push(`${where}: blocked text (entry ${hits.join(", ")} of the private list)`);
  };
  const short = sha.slice(0, 8);
  look(git("log", "-1", "--format=%an%n%ae%n%cn%n%ce%n%B", sha).toString("utf8"), `commit ${short}, its message or author`);

  const changed = git("diff-tree", "--root", "-r", "-m", "--no-commit-id", "--name-only", "--diff-filter=d", "-z", sha);
  const paths = new Set(changed.toString("utf8").split("\0").filter(Boolean));
  let i = 0;
  for (const path of paths) {
    i += 1;
    // A blocked file name must not be repeated on the screen either.
    const shown = findBlocked(path, list).length ? `file ${i}` : path;
    const where = `commit ${short}, ${shown}`;
    look(path, `${where} (the file's name)`);
    if (isPrivatePath(path)) found.push(`${where}: drafts and raw data stay on this Mac`);
    const text = git("show", `${sha}:${path}`).toString("latin1");
    look(text, where);
    if (looksRaw(text)) found.push(`${where}: a raw answer from the data source`);
  }
  return found;
}

/** A published report whose figures change must carry a dated correction. Compared with what is on main now. */
function checkReports(sha, remote) {
  const base = `${remote}/main`;
  if (!hasCommit(base)) return [];
  const at = (ref, path) => JSON.parse(git("show", `${ref}:${path}`).toString("utf8"));
  const changed = lines(git("diff", "--name-only", "--diff-filter=M", base, sha, "--", "src/reports")).filter((p) => p.endsWith("/figures.json"));
  return changed.flatMap((path) => {
    const words = path.replace("figures.json", "text.json");
    const why = needsCorrection({ figures: at(base, path), text: at(base, words) }, { figures: at(sha, path), text: at(sha, words) });
    return why ? [`${path}: ${why}`] : [];
  });
}

function main() {
  const remote = process.argv[2] || "origin";
  const list = loadBlocked();
  const commits = new Set();
  const found = [];
  for (const line of lines(readFileSync(0))) {
    const [localRef, localSha, remoteRef, remoteSha] = line.split(" ");
    if (!localSha || ZERO.test(localSha)) continue; // deleting a branch publishes nothing
    const hits = findBlocked(`${localRef} ${remoteRef}`, list);
    if (hits.length) found.push(`the branch or tag name: blocked text (entry ${hits.join(", ")} of the private list)`);
    if (git("cat-file", "-t", localSha).toString().trim() === "tag") {
      const inTag = findBlocked(git("cat-file", "tag", localSha).toString("utf8"), list);
      if (inTag.length) found.push(`a tag's message: blocked text (entry ${inTag.join(", ")} of the private list)`);
    }
    const known = !ZERO.test(remoteSha) && hasCommit(remoteSha) ? [remoteSha] : [];
    found.push(...checkReports(localSha, remote));
    for (const c of lines(git("rev-list", localSha, "--not", ...known, `--remotes=${remote}`))) commits.add(c);
  }
  for (const c of commits) found.push(...checkCommit(c, list));
  if (found.length) throw new Error(found.join("\n"));
  console.log(`Push check: ${commits.size} new commit(s), nothing private found.`);
}

try {
  main();
} catch (e) {
  console.error(`\nPUSH REFUSED. Nothing was made public.\n${e.message}\n`);
  process.exit(1);
}
