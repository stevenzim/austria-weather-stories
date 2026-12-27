/**
 * Exact arithmetic on whole numbers. Values are held in hundredths (6.4 °C is 640, a trace of rain 5), so no sum or tie
 * is ever a matter of binary fractions. Ties round to even, as in the methodology's section 12.
 */
export function hundredths(value) {
  const h = Math.round(value * 100);
  if (Math.abs(h / 100 - value) > 1e-9) throw new Error(`${value} has more than two decimals`);
  return h;
}

/** a / b, rounded to a whole number, ties to even. Both must be whole numbers, b above 0. */
export function divide(a, b) {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || b <= 0) throw new Error(`cannot divide ${a} by ${b}`);
  const floor = Math.floor(a / b);
  const twice = 2 * (a - floor * b);
  const up = twice > b || (twice === b && floor % 2 !== 0);
  return (up ? floor + 1 : floor) || 0; // never -0
}

/** Hundredths to tenths: the one decimal a page prints. */
export const tenths = (h) => divide(h, 10);

/** Metres per second, in hundredths, to whole km/h. */
export const kmh = (h) => divide(h * 36, 1000);

/** The middle value of whole numbers, doubled, so that the midpoint of two stays whole. */
export function middleTwice(values) {
  if (!values.length) throw new Error("no values to take the middle of");
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? 2 * s[m] : s[m - 1] + s[m];
}

export const sum = (values) => values.reduce((a, b) => a + b, 0);
