"use client";

import React, { useState, useEffect } from "react";
import DownloadLinear from "@icons-d2/react/icons/download-linear";
import CloseLinear from "@icons-d2/react/icons/close-linear";

const STORAGE_KEY = "onepath_lims_pwa_dismissed";

export function LimsInstallPill() {
  const [isVisible, setIsVisible] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    // 1. Check if user permanently closed/dismissed the install button or is on mobile/tablet
    try {
      const isMobileOrTablet =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Tablet/i.test(navigator.userAgent) ||
        (typeof window !== "undefined" && window.innerWidth < 1024);
      if (isMobileOrTablet) {
        setIsVisible(false);
        return;
      }

      const dismissed = localStorage.getItem(STORAGE_KEY);
      if (dismissed === "true") {
        return;
      }
    } catch (_) {}

    // 2. Check if already installed (standalone mode)
    const checkIsStandalone = () => {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as any).standalone === true ||
        document.referrer.includes("android-app://");

      if (isStandalone) {
        setIsInstalled(true);
        return true;
      }
      return false;
    };

    if (checkIsStandalone()) {
      return;
    }

    // 3. Register service worker for PWA installability criteria (production only; clean up on localhost to prevent ERR_FAILED)
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      const isLocalhost =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";
      if (isLocalhost) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) reg.unregister();
        }).catch(() => {});
      } else {
        navigator.serviceWorker
          .register("/sw.js")
          .catch((err) => console.debug("Service worker registration:", err));
      }
    }

    // 4. Capture native beforeinstallprompt event
    // Check if globally pre-captured
    if ((window as any).__pwaInstallPrompt) {
      setDeferredPrompt((window as any).__pwaInstallPrompt);
      setIsVisible(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__pwaInstallPrompt = e;
      setDeferredPrompt(e);
      setIsVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    // 5. When app is installed, auto-hide and save dismissed
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsVisible(false);
      try {
        localStorage.setItem(STORAGE_KEY, "true");
      } catch (_) {}
    };

    window.addEventListener("appinstalled", handleAppInstalled);

    // 6. If first-time user hasn't dismissed and not installed, show pill
    const timer = setTimeout(() => {
      if (!checkIsStandalone()) {
        try {
          const dismissed = localStorage.getItem(STORAGE_KEY);
          if (dismissed !== "true") {
            setIsVisible(true);
          }
        } catch (_) {}
      }
    }, 1200);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Close / Dismiss permanently (never show again)
  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch (_) {}
  };

  // Trigger the native browser install popup directly
  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || (typeof window !== "undefined" ? (window as any).__pwaInstallPrompt : null);

    if (promptEvent && typeof promptEvent.prompt === "function") {
      try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === "accepted") {
          setIsVisible(false);
          try {
            localStorage.setItem(STORAGE_KEY, "true");
          } catch (_) {}
        }
        setDeferredPrompt(null);
        (window as any).__pwaInstallPrompt = null;
      } catch (err) {
        console.error("Native install prompt error:", err);
      }
    }
  };

  if (!isVisible || isInstalled) {
    return null;
  }

  return (
    <div className="hidden lg:flex fixed bottom-4 right-4 z-40 pointer-events-auto">
      <div className="inline-flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-md bg-card hover:bg-accent/60 border border-border shadow-elevated text-xs sm:text-sm font-medium text-foreground transition-colors duration-150">
        
        {/* Native Browser Install Action */}
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-2 text-foreground hover:text-primary transition-colors cursor-pointer select-none"
          title="Install OnePath Lab LIMS on Desktop"
        >
          <DownloadLinear strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-primary shrink-0" />
          <span className="whitespace-nowrap font-medium text-xs sm:text-[13px]">
            Install OnePath Lab
          </span>
        </button>

        {/* Divider */}
        <span className="h-4 w-px bg-border mx-0.5" />

        {/* Close (x) Button - Permanently Dismisses */}
        <button
          type="button"
          onClick={handleDismiss}
          className="h-6 w-6 rounded-sm inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
          title="Don't show again"
          aria-label="Close"
        >
          <CloseLinear strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
        </button>

      </div>
    </div>
  );
}
