export interface CommandItem {
  id: string;
  label: string;
  keywords?: readonly string[];
  group?: string;
  disabled?: boolean;
}

const BOUNDARY = /[\s\-_/.:]/;
const START_BONUS = 100;
const BOUNDARY_BONUS = 20;
const CAMEL_BONUS = 12;
const CONSECUTIVE_BONUS = 8;
const GAP_PENALTY = 1;
const LENGTH_BONUS_CEILING = 40;

function isUpperCase(character: string | undefined): boolean {
  return character !== undefined && character !== character.toLowerCase();
}

/**
 * Scores `query` as a subsequence of `text`. Returns null when any character is missing.
 * Earlier matches, matches on word boundaries and runs of consecutive characters score
 * higher; long gaps and long labels score lower so results stay stable and predictable.
 */
function scoreCandidate(text: string, query: string): number | null {
  const haystack = text.toLowerCase();
  let score = 0;
  let from = 0;
  let previous = -2;

  for (let position = 0; position < query.length; position += 1) {
    const needle = query[position];
    if (needle === undefined) return null;

    const found = haystack.indexOf(needle, from);
    if (found < 0) return null;

    if (found === 0) score += START_BONUS;
    else if (BOUNDARY.test(haystack[found - 1] ?? "")) score += BOUNDARY_BONUS;
    else if (isUpperCase(text[found])) score += CAMEL_BONUS;

    if (found === previous + 1) score += CONSECUTIVE_BONUS;
    else score -= Math.min(found - from, 10) * GAP_PENALTY;

    previous = found;
    from = found + 1;
  }

  return score + Math.max(0, LENGTH_BONUS_CEILING - text.length);
}

/** Best score across the label and keywords, or null when the item does not match. */
export function scoreItem(item: CommandItem, query: string): number | null {
  const needle = query.trim();
  if (needle === "") return 0;

  let best = scoreCandidate(item.label, needle);
  for (const keyword of item.keywords ?? []) {
    const score = scoreCandidate(keyword, needle);
    if (score !== null && (best === null || score > best)) best = score;
  }
  return best;
}

/**
 * Filters and ranks items. An empty query keeps the caller's order untouched; equal scores
 * keep their original index so the list never reshuffles without a user keystroke.
 */
export function filterItems<T extends CommandItem>(items: readonly T[], query: string): T[] {
  if (query.trim() === "") return [...items];

  const matches: Array<{ item: T; score: number; index: number }> = [];
  items.forEach((item, index) => {
    const score = scoreItem(item, query);
    if (score !== null) matches.push({ item, score, index });
  });

  matches.sort((a, b) => b.score - a.score || a.index - b.index);
  return matches.map((match) => match.item);
}
