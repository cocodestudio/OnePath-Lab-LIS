/**
 * Pure filtering, ranking, and deduplication utilities for SearchableCombobox.
 * Kept free of UI/DOM dependencies for strict unit testability.
 */

export function normalizeComboboxOptions(
  options: Array<string | null | undefined>,
  currentValue?: string | null
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of options) {
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }

  const cur = String(currentValue ?? "").trim();
  if (cur && !seen.has(cur.toLowerCase())) {
    result.push(cur);
  }

  return result;
}

export function hasExactComboboxMatch(
  options: Array<string | null | undefined>,
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  return options.some((opt) => String(opt ?? "").trim().toLowerCase() === q);
}

/**
 * Filters and ranks options when user types a search query.
 * When `isFiltering` is false (initial click/focus before typing), returns all options
 * so the user sees the full list immediately without needing to clear the selected value.
 */
export function filterComboboxOptions(
  options: string[],
  query: string,
  isFiltering: boolean
): string[] {
  const cleanOptions = normalizeComboboxOptions(options);
  if (!isFiltering) return cleanOptions;

  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return cleanOptions;

  const tokens = trimmed.split(/\s+/).filter(Boolean);

  type Ranked = { item: string; tier: number; idx: number };
  const ranked: Ranked[] = [];

  cleanOptions.forEach((item, idx) => {
    const lower = item.toLowerCase();
    const matchesAll = tokens.every((tok) => lower.includes(tok));
    if (!matchesAll) return;

    let tier = 3;
    if (lower === trimmed) {
      tier = 0;
    } else if (lower.startsWith(trimmed)) {
      tier = 1;
    } else {
      // Word-boundary match (helps "sharma" rank "Dr. Amit Sharma" near top)
      const words = lower.split(/[\s.,/()-]+/).filter(Boolean);
      if (words.some((w) => w.startsWith(trimmed) || (tokens.length === 1 && w.startsWith(tokens[0])))) {
        tier = 2;
      }
    }

    ranked.push({ item, tier, idx });
  });

  ranked.sort((a, b) => (a.tier !== b.tier ? a.tier - b.tier : a.idx - b.idx));
  return ranked.map((r) => r.item);
}
