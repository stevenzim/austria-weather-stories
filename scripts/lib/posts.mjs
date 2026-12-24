/**
 * The order of the list on the front page: by the last day a report is about, newest first. So a winter that ended in
 * February stands above the report on the year before. Reports ending on the same day keep the order of posts.json.
 */
export function newestFirst(posts) {
  for (const p of posts) {
    const day = new Date(`${p.ends}T00:00:00Z`);
    if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== p.ends) {
      throw new Error(`posts.json: "${p.en?.title}" needs "ends", the last day it is about, as YYYY-MM-DD`);
    }
  }
  return [...posts].sort((a, b) => (a.ends < b.ends ? 1 : a.ends > b.ends ? -1 : 0));
}
