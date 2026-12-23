/**
 * The list of text that must never become public. It is not in this repo, because the list itself would
 * give it away. On the Mac it is a private file; in the GitHub workflow it is a repository secret.
 * No list means no answer: the check fails rather than passing something it could not read.
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const LIST_FILE = join(homedir(), ".config", "austria-weather-stories", "blocked.txt");

export function parseList(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l && !l.startsWith("#"));
}

export function loadBlocked(env = process.env) {
  const file = env.BLOCKED_FILE || LIST_FILE;
  const text = env.BLOCKED_TEXT || (existsSync(file) ? readFileSync(file, "utf8") : "");
  const list = parseList(text);
  if (list.length === 0) throw new Error("The private list of blocked text is missing or empty, so nothing can be checked.");
  return list;
}

/** Which entries of the list appear in the text. Returns their numbers, never the text, so a log gives nothing away. */
export function findBlocked(text, list) {
  const lower = text.toLowerCase();
  return list.flatMap((entry, i) => (lower.includes(entry) ? [i + 1] : []));
}

/** A saved answer from the data source, whole or in part. Only our own calculated figures belong in the repo. */
export function looksRaw(text) {
  return /"generated_at"\s*:/.test(text) && /"attribution"\s*:/.test(text);
}

const PRIVATE_FOLDER = /(^|\/)(drafts|raw)\//;
export const isPrivatePath = (path) => PRIVATE_FOLDER.test(path);

/** For the tests only: a tiny raw answer, put together here so that no file in the repo looks like one. */
export const sampleRaw = () => JSON.stringify({ meta: { generated_at: "x", attribution: [] }, data: {} });
