"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function DashboardScroller({ children }: { children: React.ReactNode }) {
  const wrapperRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Instant scroll-to-top on route change (native scrolling, no Lenis overhead)
  useEffect(() => {
    if (wrapperRef.current) {
      wrapperRef.current.scrollTop = 0;
    }
  }, [pathname]);

  // Global custom event to scroll to top programmatically (e.g., patient intake invoice generation)
  useEffect(() => {
    const handleScrollToTop = (e: Event) => {
      const customEvent = e as CustomEvent<{ immediate?: boolean }>;
      const immediate = customEvent.detail?.immediate ?? false;
      if (wrapperRef.current) {
        if (immediate) {
          wrapperRef.current.scrollTop = 0;
        } else {
          wrapperRef.current.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
      if (immediate) {
        window.scrollTo({ top: 0, left: 0 });
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
      }
    };

    window.addEventListener("dashboard-scroll-top", handleScrollToTop);
    return () => {
      window.removeEventListener("dashboard-scroll-top", handleScrollToTop);
    };
  }, []);

  const isFullWidth = pathname?.startsWith("/dashboard/doctors/portal");

  return (
    <main
      ref={wrapperRef}
      id="main-content"
      className="flex-1 overflow-y-auto overflow-x-hidden focus:outline-none overscroll-contain"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <div
        ref={contentRef}
        className={
          isFullWidth
            ? "w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-7 min-h-full safe-pb"
            : "mx-auto max-w-[1500px] px-3 sm:px-6 lg:px-8 py-4 sm:py-7 min-h-full safe-pb"
        }
      >
        {children}
      </div>
    </main>
  );
}
