/** Pushes between throwaway repos in a temporary folder on this computer, with the real hook. Nothing leaves it. */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { sampleRaw } from "../scripts/lib/blocked.mjs";

const top = mkdtempSync(join(tmpdir(), "push-check-"));
const list = join(top, "blocked.txt");
const env = { ...process.env, BLOCKED_FILE: list, BLOCKED_TEXT: "", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_PREFIX"]) delete env[k];
let n = 0;

function repo() {
  const dir = join(top, `r${++n}`);
  const bare = `${dir}.git`;
  const git = (...a) => execFileSync("git", a, { cwd: dir, env, stdio: "pipe" }).toString();
  mkdirSync(dir);
  execFileSync("git", ["init", "-q", "--bare", bare], { env });
  git("init", "-q", "-b", "main");
  git("config", "user.name", "T");
  git("config", "user.email", "t@example.org");
  git("remote", "add", "origin", bare);
  const commit = (files, message = "change") => {
    for (const [p, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), text);
    }
    git("add", "-Af");
    git("commit", "-q", "-m", message);
  };
  const push = (ref = "main") => spawnSync("git", ["push", "origin", ref], { cwd: dir, env, encoding: "utf8" });

  // As in the real repo: the first public commit already holds the text, and the check came later.
  commit({ "README.md": "see secret.host" });
  assert.equal(push().status, 0);
  cpSync("scripts", join(dir, "scripts"), { recursive: true });
  cpSync(".githooks", join(dir, ".githooks"), { recursive: true });
  git("config", "core.hooksPath", ".githooks");
  commit({ "README.md": "clean" });
  return { git, commit, push };
}

const refused = (result, why) => {
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /PUSH REFUSED/);
  assert.match(result.stderr, why);
};

before(() => writeFileSync(list, "# comment\nsecret.host\n"));
after(() => rmSync(top, { recursive: true, force: true }));

test("a clean push goes through, though an old public commit holds the text", () => {
  const result = repo().push();
  assert.equal(result.status, 0, result.stderr);
});

test("text in a file is refused, even if a later commit removes it", () => {
  const { commit, push } = repo();
  commit({ "a.txt": "x SECRET.Host y" });
  commit({ "a.txt": "gone" });
  const result = push();
  refused(result, /a\.txt: blocked text/);
  assert.doesNotMatch(result.stderr, /secret\.host/i, "the message must not repeat the text");
});

test("text in a commit message is refused", () => {
  const { commit, push } = repo();
  commit({ "a.txt": "1" }, "from secret.host");
  refused(push(), /message or author/);
});

test("text in a file's name is refused", () => {
  const { commit, push } = repo();
  commit({ "secret.host.txt": "1" });
  const result = push();
  refused(result, /the file's name/);
  assert.doesNotMatch(result.stderr, /secret\.host/i);
});

test("text in a branch's name is refused", () => {
  refused(repo().push("main:refs/heads/secret.host"), /branch or tag name/);
});

test("text on a new branch is refused", () => {
  const { git, commit, push } = repo();
  git("switch", "-q", "-c", "other");
  commit({ "a.txt": "secret.host" });
  refused(push("other"), /a\.txt/);
});

test("text in a tag's message is refused", () => {
  const { git, push } = repo();
  git("tag", "-a", "v1", "-m", "secret.host");
  refused(push("v1"), /tag's message/);
});

test("drafts and raw answers are refused", () => {
  const a = repo();
  a.commit({ "drafts/x.md": "1" });
  refused(a.push(), /drafts and raw data/);
  const b = repo();
  b.commit({ "x.json": sampleRaw() });
  refused(b.push(), /raw answer/);
});

test("without the private list nothing can be pushed", () => {
  const { push } = repo();
  writeFileSync(list, "# only a comment\n");
  try {
    refused(push(), /missing or empty/);
  } finally {
    writeFileSync(list, "secret.host\n");
  }
});

test("a published report's figures change only with a dated correction", () => {
  const { git, commit, push } = repo();
  const report = (middle, corrections) => ({
    "src/reports/2026-12/figures.json": JSON.stringify({ fetched: "x", middle }),
    "src/reports/2026-12/text.json": JSON.stringify({ corrections }),
  });
  commit(report(12, []));
  assert.equal(push().status, 0);
  git("fetch", "-q", "origin");
  commit(report(13, []));
  refused(push(), /1 published figure\(s\) would change \(first: middle, 12 to 13\)/);
  commit(report(13, [{ date: "2027-02-03", en: "x", de: "y" }]));
  const result = push();
  assert.equal(result.status, 0, result.stderr);
});
