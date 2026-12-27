"use client";

import { useEffect, useRef } from "react";
import { getStoredToken, getStoredUser, handleLogout, fetchFromLaravel } from "@/lib/api-client";
import { tryRecoverFromChunkError } from "@/lib/chunk-recovery";

export function DashboardAuthGuard() {
  const lastCheckTimeRef = useRef<number>(Date.now());
  const isCheckingRef = useRef<boolean>(false);

  useEffect(() => {
    // 1. Immediate mount check
    if (!getStoredToken()) {
      handleLogout("normal");
      return;
    }

    // 2. Realtime token validity check against backend Sanctum store
    const verifyActiveSession = async () => {
      if (isCheckingRef.current) return;
      if (!getStoredToken()) {
        handleLogout("normal");
        return;
      }

      isCheckingRef.current = true;
      lastCheckTimeRef.current = Date.now();
      try {
        const sessionStatus = await fetchFromLaravel("/profile/sessions/status", { skipCache: true });

        // Live-sync fresh role/permissions directly from lightweight session heartbeat (~150 bytes)
        // without downloading heavy lab settings/letterhead on every tick
        if (sessionStatus && typeof sessionStatus === "object" && sessionStatus.role !== undefined) {
          const prevUser = getStoredUser();
          const prevPerms = JSON.stringify(prevUser?.permissions ?? null);
          const nextPerms = JSON.stringify(sessionStatus?.permissions ?? null);
          const prevRole = String(prevUser?.role ?? "");
          const nextRole = String(sessionStatus?.role ?? "");
          if (prevPerms !== nextPerms || prevRole !== nextRole) {
            const merged = {
              ...(prevUser || {}),
              role: sessionStatus.role,
              permissions: sessionStatus.permissions ?? null,
            };
            localStorage.setItem("lis_user", JSON.stringify(merged));
            window.dispatchEvent(new Event("user-updated"));
          }
        }
      } catch (err: any) {
        // If token has been revoked remotely or session ended, immediately redirect to login
        if (err?.message?.includes("Authentication") || err?.message?.includes("Unauthorized") || err?.status === 401) {
          handleLogout("normal");
        }
      } finally {
        isCheckingRef.current = false;
      }
    };

    // Verify immediately on mount
    verifyActiveSession();

    // 3. Heartbeat check (120s interval, skipped while tab is hidden; visibility/focus re-checks immediately)
    const heartbeatInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      verifyActiveSession();
    }, 120000);

    // 4. On window focus / tab visibility change (throttle to max once every 30s)
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        if (Date.now() - lastCheckTimeRef.current > 30000) {
          verifyActiveSession();
        }
      }
    };

    // 5. Listen for 401 unauthorized event from api-client
    const handleUnauthorizedEvent = () => {
      handleLogout("normal");
    };

    // 6. Instant cross-tab real-time session termination via BroadcastChannel
    let authChannel: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        authChannel = new BroadcastChannel("onepath_auth_channel");
        authChannel.onmessage = (event) => {
          if (event.data?.type === "SESSION_REVOKED" || event.data?.type === "LOGOUT") {
            handleLogout("normal");
          }
        };
      }
    } catch {}

    // 8. Cross-tab storage event listener for instant 0ms session invalidation
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === "lis_auth_revoked_at" || event.key === "lis_logged_out" || (event.key === "lis_token" && !event.newValue)) {
        handleLogout("normal");
      }
    };

    // 9. Prevent bfcache from serving protected pages after logout
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || !getStoredToken()) {
        if (!getStoredToken()) {
          handleLogout("normal");
        } else {
          verifyActiveSession();
        }
      }
    };

    // 10. Prevent browser back navigation from exiting authenticated session
    const handlePopState = () => {
      if (!getStoredToken()) {
        handleLogout("normal");
      } else if (window.location.pathname === "/dashboard") {
        window.history.pushState(null, "", window.location.href);
      }
    };

    try {
      if (window.location.pathname === "/dashboard") {
        window.history.pushState(null, "", window.location.href);
      }
    } catch {}

    // 11. Recover automatically from stale dynamic chunks after deployments
    const handleChunkWindowError = (event: ErrorEvent) => {
      tryRecoverFromChunkError(event?.error || event?.message);
    };
    const handleChunkUnhandledRejection = (event: PromiseRejectionEvent) => {
      tryRecoverFromChunkError(event?.reason);
    };

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("lis_auth_unauthorized", handleUnauthorizedEvent);
    window.addEventListener("storage", handleStorageEvent);
    window.addEventListener("error", handleChunkWindowError);
    window.addEventListener("unhandledrejection", handleChunkUnhandledRejection);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      clearInterval(heartbeatInterval);
      if (authChannel) {
        try {
          authChannel.close();
        } catch {}
      }
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("lis_auth_unauthorized", handleUnauthorizedEvent);
      window.removeEventListener("storage", handleStorageEvent);
      window.removeEventListener("error", handleChunkWindowError);
      window.removeEventListener("unhandledrejection", handleChunkUnhandledRejection);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, []);

  return null;
}
