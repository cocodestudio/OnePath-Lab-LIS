import { fetchFromLaravel, getStoredUser, registerTestCacheClearListener } from "./api-client";

const PICKER_LS_KEY = "lis_cached_tests_picker";
const LEGACY_LS_KEY = "lis_cached_tests";
const IDB_NAME = "onepath_lis_catalog_db";
const IDB_STORE = "catalogs";
const VERSION_CHECK_FRESH_MS = 8000;

interface CachedEnvelope {
  scope: string;
  version: string;
  updatedAt: number;
  checkedAt?: number;
  items: any[];
}

const memoryPickerCache = new Map<string, CachedEnvelope>();
const memoryFullCache = new Map<string, CachedEnvelope>();

export function getTestCatalogScope(): string {
  if (typeof window === "undefined") return "ssr";
  const u = getStoredUser();
  if (!u) return "anon";
  const labId = String(u.lab_id ?? u.labId ?? "nolab").trim() || "nolab";
  const userId = String(u.id ?? u.email ?? "nouser").trim() || "nouser";
  const role = String(u.role ?? "ADMIN").trim().toUpperCase();
  const tier = String(u.rate_list_id ?? u.rateListId ?? u.patient_rate_list_id ?? u.rate_tier ?? "").trim();
  return `${labId}:${userId}:${role}:${tier}`;
}

/**
 * Strips heavy HTML templates (customLayout, interpretation), ageRanges, customOptions,
 * and redundant reference ranges from any test object so picker caches stay compact (< 450 KB).
 */
export function stripToPickerTest(t: any): any {
  if (!t || typeof t !== "object") return t;
  const subs = Array.isArray(t.subTests)
    ? t.subTests
    : (Array.isArray(t.sub_tests) ? t.sub_tests : []);

  const slimSubs = subs.length > 0
    ? subs.map((s: any) => {
        const sub: Record<string, any> = {
          id: s?.id ?? "",
          name: s?.name ?? "",
        };
        const sc = s?.testCode ?? s?.test_code;
        if (sc) sub.testCode = sc;
        if (typeof s?.price === "number" || (s?.price !== undefined && s?.price !== null)) {
          sub.price = Number(s.price);
        }
        return sub;
      })
    : undefined;

  const code = t.testCode ?? t.test_code ?? "";
  const fieldType = t.fieldType ?? t.field_type ?? "Single Field";
  const out: Record<string, any> = {
    id: t.id ?? "",
    name: t.name ?? "",
    testCode: code,
    test_code: code,
    category: t.category ?? "General",
    type: t.type ?? "Pathology",
    fieldType,
    price: Number(t.price ?? 0),
    sortOrder: Number(t.sortOrder ?? t.sort_order ?? 0),
    isPickerOnly: true,
    subTestsCount: typeof t.subTestsCount === "number" ? t.subTestsCount : subs.length,
  };

  if (t.sampleType ?? t.sample_type) out.sampleType = t.sampleType ?? t.sample_type;
  if (t.base_mrp !== undefined) out.base_mrp = Number(t.base_mrp);
  if (t.rate_list_price !== undefined) out.rate_list_price = Number(t.rate_list_price);
  if (t.patient_rate_list_name) out.patient_rate_list_name = t.patient_rate_list_name;
  if (t.b2b_price !== undefined || t.b2bPrice !== undefined) {
    const b2b = Number(t.b2b_price ?? t.b2bPrice);
    out.b2b_price = b2b;
    out.b2bPrice = b2b;
  }
  for (const key of ["b2b_price_high", "b2b_price_medium", "b2b_price_low", "cost_price"]) {
    if (t[key] !== undefined && t[key] !== null) {
      out[key] = Number(t[key]);
    }
  }
  if (t.parentId ?? t.parent_id) {
    out.parentId = t.parentId ?? t.parent_id;
    out.parent_id = out.parentId;
  }
  if (t.isHidden ?? t.is_hidden) out.isHidden = true;
  if (slimSubs) out.subTests = slimSubs;

  return out;
}

function openCatalogDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key: string): Promise<CachedEnvelope | null> {
  const db = await openCatalogDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as CachedEnvelope) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, val: CachedEnvelope): Promise<void> {
  const db = await openCatalogDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(val, key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openCatalogDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readPickerEnvelopeFromLocalStorage(scope: string): CachedEnvelope | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PICKER_LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.scope === scope && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed as CachedEnvelope;
      }
    }
  } catch {}
  try {
    const legacy = localStorage.getItem(LEGACY_LS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return {
          scope,
          version: "",
          updatedAt: 0,
          items: parsed.map(stripToPickerTest),
        };
      }
    }
  } catch {}
  return null;
}

/**
 * Synchronous 0ms picker cache read for initial React state hydration.
 */
export function getCachedPickerTestsSync(): any[] {
  const scope = getTestCatalogScope();
  const mem = memoryPickerCache.get(scope);
  if (mem && Array.isArray(mem.items) && mem.items.length > 0) {
    return mem.items;
  }
  const lsEnv = readPickerEnvelopeFromLocalStorage(scope);
  if (lsEnv && lsEnv.items.length > 0) {
    memoryPickerCache.set(scope, lsEnv);
    return lsEnv.items;
  }
  return [];
}

export function savePickerTestsCache(list: any[], version: string = ""): any[] {
  const scope = getTestCatalogScope();
  const slimList = Array.isArray(list) ? list.map(stripToPickerTest) : [];
  const envelope: CachedEnvelope = {
    scope,
    version: version || memoryPickerCache.get(scope)?.version || "",
    updatedAt: Date.now(),
    checkedAt: Date.now(),
    items: slimList,
  };
  memoryPickerCache.set(scope, envelope);

  if (typeof window !== "undefined") {
    void idbPut(`picker:${scope}`, envelope);
    try {
      // Remove legacy un-stripped huge key so localStorage 5 MB quota is never exhausted
      localStorage.removeItem(LEGACY_LS_KEY);
      const serialized = JSON.stringify(envelope);
      if (serialized.length < 1_800_000) {
        localStorage.setItem(PICKER_LS_KEY, serialized);
      } else {
        localStorage.removeItem(PICKER_LS_KEY);
      }
    } catch {}
  }

  return slimList;
}

export function saveFullTestsCache(list: any[], version: string = ""): void {
  const scope = getTestCatalogScope();
  const arr = Array.isArray(list) ? list : [];
  const envelope: CachedEnvelope = {
    scope,
    version: version || memoryFullCache.get(scope)?.version || "",
    updatedAt: Date.now(),
    checkedAt: Date.now(),
    items: arr,
  };
  memoryFullCache.set(scope, envelope);
  if (typeof window !== "undefined") {
    void idbPut(`full:${scope}`, envelope);
  }
  savePickerTestsCache(arr, envelope.version);
}

async function fetchServerCatalogVersion(): Promise<string | null> {
  try {
    const res = await fetchFromLaravel("/lab-catalog-version", { skipCache: true, timeoutMs: 8000 });
    return res?.version ? String(res.version) : null;
  } catch {
    return null;
  }
}

function extractTestsArray(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.tests)) return data.tests;
  return [];
}

/**
 * Fetches ultra-lightweight picker test catalog (~85% smaller than full catalog).
 * Checks lightweight /lab-catalog-version (~100 bytes) before hitting /tests when cache exists.
 */
export async function fetchPickerTestsFast(options?: { force?: boolean; timeoutMs?: number }): Promise<any[]> {
  const force = Boolean(options?.force);
  const timeoutMs = options?.timeoutMs ?? 20000;
  const scope = getTestCatalogScope();

  if (!force) {
    let cached = memoryPickerCache.get(scope) || readPickerEnvelopeFromLocalStorage(scope);
    if (!cached || cached.items.length === 0) {
      cached = await idbGet(`picker:${scope}`);
      if (cached && cached.scope === scope && cached.items.length > 0) {
        memoryPickerCache.set(scope, cached);
      }
    }

    if (cached && cached.items.length > 0 && cached.version) {
      const age = Date.now() - (cached.checkedAt ?? cached.updatedAt ?? 0);
      if (age < VERSION_CHECK_FRESH_MS) {
        return cached.items;
      }

      const serverVersion = await fetchServerCatalogVersion();
      if (serverVersion && serverVersion === cached.version) {
        cached.checkedAt = Date.now();
        memoryPickerCache.set(scope, cached);
        return cached.items;
      }
    }
  }

  const [data, ver] = await Promise.all([
    fetchFromLaravel("/tests?compact=1&mode=picker", { skipCache: force, timeoutMs }),
    fetchServerCatalogVersion(),
  ]);

  const list = extractTestsArray(data);
  if (list.length > 0 || Array.isArray(data)) {
    return savePickerTestsCache(list, ver || "");
  }
  return getCachedPickerTestsSync();
}

/**
 * Fetches full test catalog (with parameters, ranges, HTML layouts, interpretations)
 * for Test Catalog management page, backed by version-verified IndexedDB cache.
 */
export async function fetchFullTestsFast(options?: { force?: boolean; timeoutMs?: number }): Promise<any[]> {
  const force = Boolean(options?.force);
  const timeoutMs = options?.timeoutMs ?? 30000;
  const scope = getTestCatalogScope();

  if (!force) {
    let cached = memoryFullCache.get(scope);
    if (!cached || cached.items.length === 0) {
      cached = (await idbGet(`full:${scope}`)) ?? undefined;
      if (cached && cached.scope === scope && cached.items.length > 0) {
        memoryFullCache.set(scope, cached);
      }
    }

    if (cached && cached.items.length > 0 && cached.version) {
      const serverVersion = await fetchServerCatalogVersion();
      if (serverVersion && serverVersion === cached.version) {
        cached.checkedAt = Date.now();
        memoryFullCache.set(scope, cached);
        return cached.items;
      }
    }
  }

  const endpoint = force ? "/tests?fresh=1" : "/tests";
  const [data, ver] = await Promise.all([
    fetchFromLaravel(endpoint, { skipCache: force, timeoutMs }),
    fetchServerCatalogVersion(),
  ]);

  const list = extractTestsArray(data);
  if (list.length > 0 || Array.isArray(data)) {
    saveFullTestsCache(list, ver || "");
    return list;
  }

  const fallback = memoryFullCache.get(scope)?.items || [];
  return fallback;
}

export function clearTestCatalogCaches(): void {
  memoryPickerCache.clear();
  memoryFullCache.clear();
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(PICKER_LS_KEY);
      localStorage.removeItem(LEGACY_LS_KEY);
    } catch {}
    void idbClearAll();
  }
}

// Automatically purge versioned picker/full catalogs whenever api-client clears test cache
registerTestCacheClearListener(() => {
  clearTestCatalogCaches();
});
