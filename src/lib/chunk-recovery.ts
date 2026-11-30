const CHUNK_RELOAD_KEY = "lis_chunk_reload_at";
const CHUNK_RELOAD_COOLDOWN_MS = 15000;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as { name?: unknown; message?: unknown; reason?: unknown };
  const name = String(errObj?.name || "");
  const message = String(errObj?.message || errObj?.reason || error || "");
  const combined = `${name} ${message}`.toLowerCase();

  return (
    name === "ChunkLoadError" ||
    combined.includes("chunkloaderror") ||
    combined.includes("loading chunk") ||
    combined.includes("loading css chunk") ||
    combined.includes("failed to fetch dynamically imported module") ||
    combined.includes("importing a module script failed") ||
    combined.includes("error loading dynamically imported module")
  );
}

/**
 * Automatically triggers a single clean browser reload when Next.js client navigation
 * encounters stale/evicted route chunks after a deployment, preventing the
 * "Application error: a client-side exception has occurred" screen.
 */
export function tryRecoverFromChunkError(error: unknown): boolean {
  if (typeof window === "undefined" || !isChunkLoadError(error)) {
    return false;
  }

  try {
    const now = Date.now();
    const lastReloadRaw = sessionStorage.getItem(CHUNK_RELOAD_KEY);
    const lastReloadAt = lastReloadRaw ? parseInt(lastReloadRaw, 10) : 0;
    if (!Number.isNaN(lastReloadAt) && now - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}
