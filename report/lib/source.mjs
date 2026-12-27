/**
 * The data source: where it is (a private file on this Mac, never in this repo), and how it is asked. Two requests at a time,
 * at most 150 a minute, and none around a full ten minutes, when it is busy reading new measurements. Every answer is kept
 * in a private folder, so a run that stops can go on where it was.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const ADDRESS_FILE = join(homedir(), ".config", "austria-weather-stories", "source.txt");
export const RAW_FOLDER = join(homedir(), ".cache", "austria-weather-stories");
const GAP = 400; // milliseconds between two starts: 150 a minute
const AT_ONCE = 2;

export function address(env = process.env) {
  const file = env.SOURCE_FILE || ADDRESS_FILE;
  if (!existsSync(file)) throw new Error("The private file with the data source's address is missing (HOW-TO.md says where it belongs).");
  return readFileSync(file, "utf8").trim().replace(/\/+$/, "");
}

/** Milliseconds to wait so that nothing is asked from 15 seconds before a full ten minutes to 75 seconds after it. */
export function untilQuiet(now) {
  const into = now % 600000;
  if (into < 75000) return 75000 - into;
  if (into >= 585000) return 675000 - into;
  return 0;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Source {
  constructor(folder, { base = address(), get = fetch, now = Date.now, pause = wait } = {}) {
    Object.assign(this, { folder, base, get, now, pause, next: 0, asked: 0 });
  }

  file(name) {
    return join(this.folder, `${name}.json`);
  }

  /** The `data` of a kept answer; null where the source said it has none (404, 422). */
  read(name) {
    const text = readFileSync(this.file(name), "utf8");
    return JSON.parse(text).data;
  }

  async turn() {
    const start = Math.max(this.now(), this.next);
    this.next = start + GAP;
    await this.pause(start - this.now());
    for (let quiet; (quiet = untilQuiet(this.now())) > 0; ) await this.pause(quiet);
  }

  async ask({ name, path }) {
    if (existsSync(this.file(name))) return;
    let last = "";
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (attempt) await this.pause(5000 * attempt);
      await this.turn();
      this.asked += 1;
      let answer;
      let text;
      try {
        answer = await this.get(this.base + path, { signal: AbortSignal.timeout(90000) });
        text = await answer.text();
      } catch (e) {
        last = e.name;
        continue;
      }
      if (answer.status === 200) return this.keep(name, JSON.stringify(JSON.parse(text)));
      if (answer.status === 404 || answer.status === 422) return this.keep(name, JSON.stringify({ data: null, status: answer.status }));
      last = `answer ${answer.status}`;
      if (answer.status === 400 || answer.status === 403) break;
    }
    throw new Error(`${name}: ${last}`); // the name of the question, never the address
  }

  keep(name, text) {
    const file = this.file(name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.part`, text);
    renameSync(`${file}.part`, file);
  }

  /** Asks everything, two at a time. Goes on past a failure, but stops after five; then says which failed. */
  async all(questions) {
    const queue = questions.filter((q) => !existsSync(this.file(q.name)));
    const failed = [];
    const work = async () => {
      for (let q; failed.length < 5 && (q = queue.shift()); ) await this.ask(q).catch((e) => failed.push(e.message));
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    if (failed.length) throw new Error(`The data source did not answer everything. Run it again later.\n${failed.join("\n")}`);
  }
}
