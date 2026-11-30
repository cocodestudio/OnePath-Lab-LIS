"use client";

import React, { useEffect } from "react";
import { RefreshCw, ArrowLeft, AlertTriangle } from "lucide-react";
import { isChunkLoadError, tryRecoverFromChunkError } from "@/lib/chunk-recovery";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkIssue = isChunkLoadError(error);

  useEffect(() => {
    tryRecoverFromChunkError(error);
  }, [error]);

  return (
    <div className="flex flex-1 items-center justify-center p-6 min-h-[60vh]">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-6 shadow-sm text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-foreground">
            {chunkIssue ? "Updating Application Assets..." : "Something went wrong loading this view"}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {chunkIssue
              ? "A fresh update was deployed. Reloading to load the latest patient registration and laboratory screens cleanly."
              : "A temporary browser error occurred while opening this page. Reloading will restore everything cleanly."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl gradient-primary text-primary-foreground text-xs font-bold shadow-xs hover:brightness-105 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reload Page</span>
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-background hover:bg-muted text-foreground text-xs font-semibold cursor-pointer"
          >
            <span>Try Again</span>
          </button>
          <a
            href="/dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </a>
        </div>
      </div>
    </div>
  );
}
