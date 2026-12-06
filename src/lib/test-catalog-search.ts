export interface SearchableCatalogTest {
  id: string;
  name?: string;
  testCode?: string;
  test_code?: string;
  code?: string;
  category?: string;
  price?: number | string;
}

export interface CatalogSearchResult<T> {
  items: T[];
  totalMatches: number;
}

/**
 * Resolve per-patient temporary test price in Real-time Invoice Summary without mutating catalog defaults.
 */
export function resolveTemporaryTestPrice(defaultPrice: number, customRaw?: string | number | null): number {
  if (customRaw === undefined || customRaw === null) {
    return Math.max(0, Number(defaultPrice) || 0);
  }
  const str = String(customRaw).trim();
  if (str === "") {
    return 0;
  }
  const parsed = Number(str);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return Math.max(0, Number(defaultPrice) || 0);
  }
  return parsed;
}

/**
 * Fast ranked search across catalog tests. Returns 0 results when query is empty so large catalogs
 * never mount thousands of DOM nodes on modal open, and caps rendered results for 0ms UI responsiveness.
 */
export function searchCatalogTests<T extends SearchableCatalogTest>(
  tests: T[],
  query: string,
  maxResults = 50
): CatalogSearchResult<T> {
  const term = String(query || "").trim().toLowerCase();
  if (!term || !Array.isArray(tests) || tests.length === 0) {
    return { items: [], totalMatches: 0 };
  }

  const tokens = term.split(/\s+/).filter(Boolean);
  const scored: Array<{ test: T; rank: number; nameLen: number }> = [];

  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    const name = String(t.name || "").toLowerCase();
    const code = String(t.testCode || t.test_code || t.code || "").toLowerCase();
    const cat = String(t.category || "").toLowerCase();

    // Multi-word AND match across combined metadata for accurate clinical queries (e.g. "vitamin d3", "xray chest")
    const combined = `${name} ${code} ${cat}`;
    let allTokensMatch = true;
    for (let j = 0; j < tokens.length; j++) {
      if (!combined.includes(tokens[j])) {
        allTokensMatch = false;
        break;
      }
    }
    if (!allTokensMatch) continue;

    let rank = 4;
    if (code === term || name === term) {
      rank = 0;
    } else if (code.startsWith(term) || name.startsWith(term)) {
      rank = 1;
    } else if (name.includes(` ${term}`) || name.includes(`(${term}`)) {
      rank = 2;
    } else if (name.includes(term) || code.includes(term)) {
      rank = 3;
    }

    scored.push({ test: t, rank, nameLen: name.length });
  }

  scored.sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.nameLen - b.nameLen));

  const totalMatches = scored.length;
  const items = scored.slice(0, Math.max(1, maxResults)).map((s) => s.test);
  return { items, totalMatches };
}
