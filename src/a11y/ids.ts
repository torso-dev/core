/**
 * Turns an app's key (a tab's `id`, a roving item's key) into text that is safe inside a DOM id
 * and in an IDREF list such as `aria-labelledby`, which splits on whitespace.
 *
 * Letters, digits and `-` are kept, so most keys read as they are. `_` becomes `__`, and any
 * other character `_<hex code point>_`, so distinct keys never give the same id: `"a b"` is
 * `"a_20_b"`, `"a_b"` is `"a__b"`.
 */
export const idPart = (key: string): string => {
  let out = "";
  for (const ch of key) {
    if (/^[A-Za-z0-9-]$/.test(ch)) {
      out += ch;
    } else if (ch === "_") {
      out += "__";
    } else {
      out += `_${ch.codePointAt(0)!.toString(16)}_`;
    }
  }
  return out;
};
