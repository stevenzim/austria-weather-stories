/** Has the last day of the period arrived? Asked of the stations that reported during the period, for each measurement. */
export const SHARE = 90; // per cent of them

export function lastDayArrived(answers, first, last) {
  let reported = 0;
  let there = 0;
  for (const a of answers) {
    const dates = (a?.points ?? []).filter((p) => p.value !== null && p.tier !== "raw" && p.date >= first && p.date <= last).map((p) => p.date);
    if (!dates.length) continue;
    reported += 1;
    if (dates.includes(last)) there += 1;
  }
  return { reported, there, ok: reported > 0 && there * 100 >= SHARE * reported };
}
