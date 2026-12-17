/**
 * Shortens a quote at a sentence end, so a source never shows half a word ("... evening activities. Refu").
 * Short quotes are returned whole. Without a sentence end in reach it cuts at a word and adds an ellipsis.
 */
export function clipQuote(text: string | undefined, max = 400): string | undefined {
  if (text === undefined) return undefined;
  const t = text.trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max + 1);
  const ends = [...head.matchAll(/[.!?]["”’)]?(?=\s|$)/g)].map((m) => m.index! + m[0].length);
  const lastEnd = ends.filter((i) => i <= max).pop();
  if (lastEnd !== undefined && lastEnd >= max * 0.4) return t.slice(0, lastEnd);
  const space = head.lastIndexOf(' ', max - 1);
  return `${t.slice(0, space > 0 ? space : max).trimEnd()}…`;
}
