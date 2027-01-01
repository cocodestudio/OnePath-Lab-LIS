export function getApiBaseUrl(): string {
  let envUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!envUrl) return "https://api.onepathlab.com/api/lis";
  // Dynamically map localhost/127.0.0.1 to actual host IP when accessed on mobile/LAN devices
  if (typeof window !== "undefined" && window.location?.hostname && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    envUrl = envUrl.replace(/\/\/(localhost|127\.0\.0\.1)(:\d+)?/, `//${window.location.hostname}$2`);
  }
  const clean = envUrl.replace(/\/+$/, "");
  if (clean.endsWith("/api/lis")) return clean;
  if (clean.endsWith("/api")) return `${clean}/lis`;
  return `${clean}/api/lis`;
}

export function getAuthBaseUrl(): string {
  let envUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!envUrl) return "https://api.onepathlab.com/api/auth";
  // Dynamically map localhost/127.0.0.1 to actual host IP when accessed on mobile/LAN devices
  if (typeof window !== "undefined" && window.location?.hostname && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    envUrl = envUrl.replace(/\/\/(localhost|127\.0\.0\.1)(:\d+)?/, `//${window.location.hostname}$2`);
  }
  const clean = envUrl.replace(/\/+$/, "");
  const withoutLis = clean.replace(/\/lis$/, "").replace(/\/api$/, "");
  return `${withoutLis}/api/auth`;
}

export function getStoredUser() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("lis_user");
    if (!raw || raw === "undefined" || raw === "null") return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  const lsToken = localStorage.getItem("lis_token");
  if (lsToken && lsToken.trim() && lsToken.trim() !== "null" && lsToken.trim() !== "undefined") {
    const trimmed = lsToken.trim();
    // Keep cookie synchronized so server-side middleware matches client storage
    try {
      if (!document.cookie.includes("lis_token=")) {
        const isSecure = window.location.protocol === "https:";
        document.cookie = `lis_token=${encodeURIComponent(trimmed)}; path=/; max-age=2592000; SameSite=Lax${isSecure ? "; Secure" : ""}`;
      }
    } catch (_) {}
    return trimmed;
  }

  // Check document.cookie fallback
  try {
    const match = document.cookie.match(/(?:^|;\s*)lis_token=([^;]+)/);
    if (match && match[1]) {
      const decoded = decodeURIComponent(match[1]).trim();
      if (decoded && decoded !== "null" && decoded !== "undefined") {
        localStorage.setItem("lis_token", decoded);
        return decoded;
      }
    }
  } catch (_) {}

  return null;
}

export function updateStoredUser(updates: Partial<any>) {
  const current = getStoredUser();
  if (!current) return;
  const updated = { ...current, ...updates };
  localStorage.setItem("lis_user", JSON.stringify(updated));
}

let isLoggingOutInProgress = false;

export function logout(reason?: string) {
  // Prevent re-entrant cascade calls from simultaneous storage, broadcast, and click handlers
  if (isLoggingOutInProgress) return;
  isLoggingOutInProgress = true;

  // Ensure any legacy overlay element is cleaned up immediately
  if (typeof document !== "undefined") {
    try {
      const existing = document.getElementById("lis-logout-overlay");
      if (existing) existing.remove();
    } catch {}
  }

  const token = getStoredToken();
  if (token) {
    try {
      // Fire-and-forget server token revocation with keepalive so page navigation doesn't abort it or cause ERR_FAILED
      fetch(`${getAuthBaseUrl()}/logout`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Accept": "application/json",
        },
        keepalive: true,
      }).catch(() => {});
    } catch {}
  }

  clearApiCache();
  if (typeof window !== "undefined") {
    // Clean up service workers and cache storage to prevent net::ERR_FAILED on navigation
    try {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) reg.unregister();
        }).catch(() => {});
      }
      if ("caches" in window) {
        caches.keys().then((names) => {
          for (const name of names) caches.delete(name);
        }).catch(() => {});
      }
    } catch {}

    try {
      // Real-time broadcast to all other open tabs on this browser for 0ms instant session termination
      localStorage.setItem("lis_auth_revoked_at", Date.now().toString());
      if ("BroadcastChannel" in window) {
        const bc = new BroadcastChannel("onepath_auth_channel");
        bc.postMessage({ type: "SESSION_REVOKED", reason });
        bc.close();
      }
    } catch {}

    try {
      // Thoroughly clean ALL user and lab cached items so switching accounts never leaks previous account data
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith("lis_") || k.startsWith("b2b_") || k.startsWith("admin_") || k.startsWith("dashboard_"))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
      sessionStorage.setItem("lis_logged_out", "true");
    } catch {}
  }

  const isSecure = typeof window !== "undefined" && window.location.protocol === "https:";
  document.cookie = `lis_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax${isSecure ? "; Secure" : ""};`;
  document.cookie = `lis_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;`;
  document.cookie = `lis_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax${isSecure ? "; Secure" : ""};`;
  document.cookie = `lis_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;`;

  const targetUrl = reason === "suspended" ? "/login?suspended=true" : "/login?logout=1";
  if (typeof window !== "undefined") {
    setTimeout(() => {
      try {
        window.location.replace(targetUrl);
      } catch {
        window.location.href = targetUrl;
      }
    }, 20);
  }
}

export const handleLogout = logout;

// ---------------------------------------------------------------------------
// High-Performance In-Memory API Cache & Request De-duplication Layer
// ---------------------------------------------------------------------------
interface CacheEntry {
  data: any;
  timestamp: number;
  isStale?: boolean;
}

const apiMemoryCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<any>>();
const testCacheClearListeners = new Set<() => void>();
let lastAuthCacheScope = "";

export function registerTestCacheClearListener(fn: () => void): () => void {
  testCacheClearListeners.add(fn);
  return () => testCacheClearListeners.delete(fn);
}

function notifyTestCacheCleared() {
  testCacheClearListeners.forEach((fn) => {
    try { fn(); } catch {}
  });
}

function getAuthCacheScope(tokenOverride?: string | null): string {
  if (typeof window === "undefined") return "ssr";
  const u = getStoredUser();
  const labPart = String(u?.lab_id || u?.labId || "nolab").trim() || "nolab";
  const userPart = String(u?.id || u?.email || "nouser").trim() || "nouser";
  const rawToken = (tokenOverride ?? getStoredToken() ?? "").trim();
  const tokPart = rawToken ? rawToken.slice(-12) : "notok";
  return `${labPart}:${userPart}:${tokPart}`;
}

function ensureScopedCacheFresh(scope: string) {
  if (lastAuthCacheScope && lastAuthCacheScope !== scope) {
    apiMemoryCache.clear();
    inFlightRequests.clear();
  }
  lastAuthCacheScope = scope;
}

export interface FetchFromLaravelOptions extends RequestInit {
  skipCache?: boolean;
  cacheTtlMs?: number;
  timeoutMs?: number;
}

/**
 * Invalidate cached endpoints. If prefix is provided, only matches are cleared.
 * Automatically broadcasts cache invalidation across all open browser tabs.
 */
export function clearApiCache(prefix?: string) {
  if (!prefix) {
    apiMemoryCache.clear();
    if (typeof window !== "undefined") {
      try { localStorage.removeItem("lis_cached_tests"); } catch {}
      try { localStorage.removeItem("lis_cached_tests_picker"); } catch {}
    }
    notifyTestCacheCleared();
  } else {
    const cleanPrefix = prefix.startsWith("/") ? prefix : `/${prefix}`;
    apiMemoryCache.forEach((_, key) => {
      if (key.startsWith(cleanPrefix) || key.includes(cleanPrefix)) {
        apiMemoryCache.delete(key);
      }
    });
    if (cleanPrefix.includes("test")) {
      if (typeof window !== "undefined") {
        try { localStorage.removeItem("lis_cached_tests"); } catch {}
        try { localStorage.removeItem("lis_cached_tests_picker"); } catch {}
      }
      notifyTestCacheCleared();
    }
    if (cleanPrefix.includes("report") && typeof window !== "undefined") {
      try {
        localStorage.removeItem("lis_cached_reports");
        sessionStorage.setItem("lis_reports_dirty_at", Date.now().toString());
        const keysToRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith("lis_cached_reports_")) keysToRemove.push(k);
        }
        keysToRemove.forEach((k) => sessionStorage.removeItem(k));
      } catch {}
    }
  }

  if (typeof window !== "undefined") {
    // 1. Notify current window listeners
    window.dispatchEvent(new CustomEvent("lis_cache_invalidated", { detail: { prefix } }));

    // 2. Broadcast across tabs via BroadcastChannel (modern browsers)
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("lis_cache_sync");
        channel.postMessage({ type: "INVALIDATE_CACHE", prefix });
        channel.close();
      }
    } catch {}

    // 3. Fallback broadcast across tabs via storage event
    try {
      localStorage.setItem("lis_cache_bust", JSON.stringify({ prefix, t: Date.now() }));
    } catch {}
  }
}

// Global Cross-Tab Listener for Cache Invalidation
if (typeof window !== "undefined") {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const listenChannel = new BroadcastChannel("lis_cache_sync");
      listenChannel.onmessage = (event) => {
        if (event.data?.type === "INVALIDATE_CACHE") {
          const pfx = event.data?.prefix;
          if (!pfx) {
            apiMemoryCache.clear();
            try { localStorage.removeItem("lis_cached_tests"); } catch {}
            try { localStorage.removeItem("lis_cached_tests_picker"); } catch {}
            notifyTestCacheCleared();
          } else {
            const cleanPrefix = pfx.startsWith("/") ? pfx : `/${pfx}`;
            apiMemoryCache.forEach((_, key) => {
              if (key.startsWith(cleanPrefix) || key.includes(cleanPrefix)) {
                apiMemoryCache.delete(key);
              }
            });
            if (cleanPrefix.includes("test")) {
              try { localStorage.removeItem("lis_cached_tests"); } catch {}
              try { localStorage.removeItem("lis_cached_tests_picker"); } catch {}
              notifyTestCacheCleared();
            }
          }
          window.dispatchEvent(new CustomEvent("lis_cache_invalidated", { detail: { prefix: pfx } }));
        }
      };
    }

    window.addEventListener("storage", (e) => {
      if (e.key === "lis_cache_bust" && e.newValue) {
        try {
          const data = JSON.parse(e.newValue);
          const pfx = data?.prefix;
          if (!pfx) {
            apiMemoryCache.clear();
            try { localStorage.removeItem("lis_cached_tests"); } catch {}
            try { localStorage.removeItem("lis_cached_tests_picker"); } catch {}
            notifyTestCacheCleared();
          } else {
            const cleanPrefix = pfx.startsWith("/") ? pfx : `/${pfx}`;
            apiMemoryCache.forEach((_, key) => {
              if (key.startsWith(cleanPrefix) || key.includes(cleanPrefix)) {
                apiMemoryCache.delete(key);
              }
            });
            if (cleanPrefix.includes("test")) {
              try { localStorage.removeItem("lis_cached_tests"); } catch {}
              try { localStorage.removeItem("lis_cached_tests_picker"); } catch {}
              notifyTestCacheCleared();
            }
          }
          window.dispatchEvent(new CustomEvent("lis_cache_invalidated", { detail: { prefix: pfx } }));
        } catch {}
      }
    });
  } catch {}
}

export function markApiCacheStale(prefix?: string) {
  const staleTimestamp = Date.now() - 65000;
  if (!prefix) {
    apiMemoryCache.forEach((entry) => {
      entry.isStale = true;
      entry.timestamp = staleTimestamp;
    });
  } else {
    const cleanPrefix = prefix.startsWith("/") ? prefix : `/${prefix}`;
    apiMemoryCache.forEach((entry, key) => {
      if (key.startsWith(cleanPrefix) || key.includes(cleanPrefix)) {
        entry.isStale = true;
        entry.timestamp = staleTimestamp;
      }
    });
  }
}

/**
 * Optimistically prepends newly created or updated items into memory cache and localStorage
 * so that navigation back to directory lists is 100% instant (0ms) with zero loading spinners.
 */
export function prependToApiCache(prefix: string, item: any, localStorageKey?: string) {
  if (!item) return;
  const cleanPrefix = prefix.startsWith("/") ? prefix : `/${prefix}`;
  apiMemoryCache.forEach((entry, key) => {
    if (key.startsWith(cleanPrefix) || key.includes(cleanPrefix)) {
      const id = item.id || item.customId || item.custom_id;
      if (Array.isArray(entry.data)) {
        const filtered = entry.data.filter((x: any) => (x?.id || x?.customId || x?.custom_id) !== id);
        entry.data = [item, ...filtered];
        entry.timestamp = Date.now();
        entry.isStale = false;
      } else if (entry.data && Array.isArray(entry.data.data)) {
        const filtered = entry.data.data.filter((x: any) => (x?.id || x?.customId || x?.custom_id) !== id);
        entry.data.data = [item, ...filtered];
        entry.timestamp = Date.now();
        entry.isStale = false;
      }
    }
  });

  if (localStorageKey && typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(localStorageKey);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const id = item.id || item.customId || item.custom_id;
          const filtered = list.filter((x: any) => (x?.id || x?.customId || x?.custom_id) !== id);
          localStorage.setItem(localStorageKey, JSON.stringify([item, ...filtered]));
        }
      }
    } catch {}
  }
}

/**
 * Smart cache invalidation: marks caches as stale so SWR can serve existing data in 0ms
 * while refreshing in the background, avoiding UI freezing or full-page blank states.
 */
function autoInvalidateCache(endpoint: string) {
  const ep = endpoint.toLowerCase();
  if (ep.includes("booking")) {
    markApiCacheStale("/patients");
    markApiCacheStale("/reports");
    markApiCacheStale("/bills");
    markApiCacheStale("/analytics");
    markApiCacheStale("/today-sales");
    markApiCacheStale("/outsource-cases");
  } else if (ep.includes("outsource")) {
    markApiCacheStale("/outsource-cases");
    markApiCacheStale("/patients");
    markApiCacheStale("/bills");
  } else if (ep.includes("patient")) {
    markApiCacheStale("/patients");
    markApiCacheStale("/analytics");
    markApiCacheStale("/outsource-cases");
  } else if (ep.includes("report")) {
    markApiCacheStale("/reports");
    markApiCacheStale("/analytics");
    markApiCacheStale("/bills");
    markApiCacheStale("/today-sales");
  } else if (ep.includes("bill")) {
    markApiCacheStale("/bills");
    markApiCacheStale("/analytics");
    markApiCacheStale("/today-sales");
    markApiCacheStale("/outsource-cases");
  } else if (ep.includes("test")) {
    clearApiCache("/tests");
    if (typeof window !== "undefined") {
      try { localStorage.removeItem("lis_cached_tests"); } catch {}
    }
  } else if (ep.includes("instrument")) {
    markApiCacheStale("/instruments");
  } else if (ep.includes("collection-center")) {
    markApiCacheStale("/collection-centers");
  } else if (ep.includes("lab")) {
    clearApiCache("/lab");
    clearApiCache("/reports");
  }
}

function cloneData(data: any): any {
  if (data === null || typeof data !== "object") return data;
  try {
    return structuredClone(data);
  } catch {
    return Array.isArray(data) ? [...data] : { ...data };
  }
}

export async function fetchFromLaravel<T = any>(endpoint: string, options: FetchFromLaravelOptions = {}): Promise<T> {
  const token = getStoredToken();
  let cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  if (cleanEndpoint.startsWith("/lis/")) {
    cleanEndpoint = cleanEndpoint.replace(/^\/lis/, "");
  }

  // Allow ABHA & public endpoints to proceed even if token isn't in localStorage yet
  if (!token && !cleanEndpoint.includes("/abha/") && !cleanEndpoint.includes("/public/")) {
    throw new Error("Unauthorized");
  }

  const method = (options.method || "GET").toUpperCase();
  const isGet = method === "GET";
  const defaultTtl = options.cacheTtlMs ?? 60000; // 60s fresh cache TTL
  const maxStaleTtl = 5 * 60 * 1000; // 5m stale window for instant 0ms page transitions
  const cacheScope = getAuthCacheScope(token);
  ensureScopedCacheFresh(cacheScope);
  const scopedCacheKey = `${cacheScope}::${cleanEndpoint}`;
  const isInstrumentEndpoint = cleanEndpoint === "/instruments" || cleanEndpoint.startsWith("/instruments/") || cleanEndpoint.startsWith("/instruments?");
  const bypassClientCache = Boolean(options.skipCache || isInstrumentEndpoint);

  // 1. Fast path: Serve from scoped memory cache if GET (Stale-While-Revalidate pattern)
  if (isGet && !bypassClientCache) {
    const cached = apiMemoryCache.get(scopedCacheKey);
    if (cached) {
      const age = Date.now() - cached.timestamp;
      const isExplicitlyStale = Boolean(cached.isStale || cached.timestamp === 0);
      if (!isExplicitlyStale && age < defaultTtl) {
        // Cache is fresh, return immediately without network call
        return cloneData(cached.data);
      } else if (isExplicitlyStale || age < maxStaleTtl) {
        // Cache is stale: return immediately for 0ms transition, revalidate in background
        if (!inFlightRequests.has(scopedCacheKey)) {
          setTimeout(() => {
            fetchFromLaravel(cleanEndpoint, { ...options, skipCache: true }).catch(() => {});
          }, 30);
        }
        return cloneData(cached.data);
      }
    }
    // 2. Request coalescing: reuse in-flight promise to prevent duplicate network calls
    if (inFlightRequests.has(scopedCacheKey)) {
      const ongoing = inFlightRequests.get(scopedCacheKey)!;
      const res = await ongoing;
      return cloneData(res);
    }
  }

  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

  const headers: Record<string, string> = {
    "Accept": "application/json",
    "X-Timezone": "Asia/Kolkata",
    ...(token ? { "Authorization": `Bearer ${token}` } : {}),
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> || {}),
  };

  const apiBase = getApiBaseUrl();

  const fetchPromise = (async () => {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 30000; // 30s timeout cushion
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    if (options.signal) {
      options.signal.addEventListener("abort", () => controller.abort());
    }

    try {
      const response = await fetch(`${apiBase}${cleanEndpoint}`, {
        ...options,
        ...(bypassClientCache ? { cache: "no-store" as RequestCache } : {}),
        headers,
        signal: controller.signal,
      });

      if (response.status === 401) {
        if (cleanEndpoint.includes("/abha/")) {
          // For ABHA endpoints, retry without Authorization header
          const retryHeaders = { ...headers };
          delete retryHeaders["Authorization"];
          const retryRes = await fetch(`${apiBase}${cleanEndpoint}`, {
            ...options,
            headers: retryHeaders,
            signal: controller.signal,
          });
          if (retryRes.ok) {
            const retryText = await retryRes.text();
            return retryText ? JSON.parse(retryText) : {};
          }
        }
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("lis_auth_unauthorized", { detail: { endpoint: cleanEndpoint } }));
          if (!cleanEndpoint.includes("/login") && !cleanEndpoint.includes("/forgot-password") && !cleanEndpoint.includes("/public/")) {
            logout("normal");
          }
        }
        throw new Error("Authentication failed or session expired. Please verify your login.");
      }

      if (response.status === 402) {
        let errData: any = {};
        try {
          const text = await response.text();
          errData = text ? JSON.parse(text) : {};
        } catch (_) {}

        if (!cleanEndpoint.includes("/b2b/")) {
          window.dispatchEvent(new CustomEvent("subscription-expired"));
          throw new Error(errData.message || errData.error || "Subscription expired.");
        }

        const b2bErr: any = new Error(errData.message || errData.error || "Insufficient wallet balance.");
        b2bErr.status = 402;
        b2bErr.error_code = errData.error_code || "INSUFFICIENT_BALANCE";
        b2bErr.deficit = errData.deficit;
        b2bErr.current_balance = errData.current_balance;
        b2bErr.report_cost = errData.report_cost;
        throw b2bErr;
      }

      if (response.status === 304) {
        const cached = !bypassClientCache ? apiMemoryCache.get(scopedCacheKey) : undefined;
        if (cached?.data) {
          return cloneData(cached.data);
        }
        return {} as any;
      }

      const text = await response.text();
      let data: any = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch (err) {
        if (!response.ok) {
          throw new Error(`Server returned error (${response.status}). Please try again.`);
        }
      }

      if (response.status === 403) {
        const msg = (data.message || data.error || "").toLowerCase();
        if (data.is_suspended || msg.includes("suspended")) {
          logout("suspended");
          throw new Error("Your account has been suspended. Please contact support@onepathlab.com.");
        }
      }

      if (!response.ok) {
        throw new Error(data.message || data.error || "API request failed");
      }

      // Cache GET results (strictly scoped per lab/user, never caching instrument live streams or skipCache calls)
      if (isGet && !bypassClientCache) {
        apiMemoryCache.set(scopedCacheKey, {
          data,
          timestamp: Date.now(),
          isStale: false,
        });
      } else if (!isGet) {
        // Auto-invalidate matching caches on mutations
        autoInvalidateCache(cleanEndpoint);
      }

      return data;
    } catch (err: any) {
      const isAbort = err?.name === "AbortError" || controller.signal.aborted;
      const isOffline = typeof navigator !== "undefined" && !navigator.onLine;

      // ONLY dispatch offline event when genuinely offline (internet completely lost)
      if (typeof window !== "undefined" && isOffline) {
        window.dispatchEvent(
          new CustomEvent("lis_network_error", {
            detail: {
              endpoint: cleanEndpoint,
              isTimeout: false,
              message: "Internet connection lost. LIS is in offline mode.",
            },
          })
        );
      }

      if (isAbort) {
        throw new Error(`Request timed out (${timeoutMs / 1000}s) while calling ${cleanEndpoint}. Please try again.`);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (isGet) {
        inFlightRequests.delete(scopedCacheKey);
      }
    }
  })();

  if (isGet && !bypassClientCache) {
    inFlightRequests.set(scopedCacheKey, fetchPromise);
  }

  const result = await fetchPromise;
  return cloneData(result);
}

export function getCleanLetterheadUrl(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  let trimmed = url.trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined" || trimmed === "none") {
    return null;
  }
  if (trimmed.startsWith("blob:")) {
    return null;
  }
  if (trimmed.startsWith("data:image/")) {
    return trimmed;
  }

  const authBase = getAuthBaseUrl();
  const origin = authBase.replace(/\/api\/auth.*$/, "");

  if (trimmed.startsWith("/storage/")) {
    return `${origin}${trimmed}`;
  }
  if (trimmed.startsWith("storage/")) {
    return `${origin}/${trimmed}`;
  }
  if (trimmed.includes("/storage/")) {
    const storagePath = trimmed.substring(trimmed.indexOf("/storage/"));
    return `${origin}${storagePath}`;
  }

  // Ensure remote LAN clients (e.g. mobile testing on 192.168.x.x) rewrite localhost URLs
  if (typeof window !== "undefined" && window.location?.hostname && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    trimmed = trimmed.replace(/\/\/(localhost|127\.0\.0\.1)(:\d+)?/, `//${window.location.hostname}$2`);
  }

  return trimmed;
}