/**
 * The Christmas card is one finished file, vienna-2026/index.html, and stays exactly as it was written.
 * Two things are changed while the site is built, and nothing else:
 *   1. its fonts come from this site instead of Google's servers;
 *   2. its footer links to the imprint and the privacy page.
 * If the card no longer looks as expected, the build stops rather than guess.
 */
const GOOGLE_FONTS = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\n<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/[^"]+">\n/;
export const OWN_FONTS = '<link rel="stylesheet" href="../assets/fonts.css">\n';
export const LEGAL_LINE =
  '    <p><span lang="en"><a href="../" style="color:inherit">More weather stories</a> · <a href="../imprint/" style="color:inherit">Imprint</a> · <a href="../privacy/" style="color:inherit">Privacy</a></span>' +
  '<span lang="de"><a href="../de/" style="color:inherit">Weitere Wettergeschichten</a> · <a href="../de/impressum/" style="color:inherit">Impressum</a> · <a href="../de/datenschutz/" style="color:inherit">Datenschutz</a></span></p>\n';

function replaceOnce(text, pattern, replacement, what) {
  const parts = text.split(pattern);
  if (parts.length !== 2) throw new Error(`The card has changed: ${what} found ${parts.length - 1} times, expected once.`);
  return parts.join(replacement);
}

export function publishCard(html) {
  const withFonts = replaceOnce(html, GOOGLE_FONTS, OWN_FONTS, "the Google Fonts lines");
  return replaceOnce(withFonts, "  </footer>\n", `${LEGAL_LINE}  </footer>\n`, "the footer");
}
