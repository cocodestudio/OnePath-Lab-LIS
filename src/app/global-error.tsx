"use client";

import React, { useEffect } from "react";
import { tryRecoverFromChunkError } from "@/lib/chunk-recovery";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    tryRecoverFromChunkError(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-center space-y-4">
          <h2 className="text-lg font-bold">Page Refresh Required</h2>
          <p className="text-sm text-slate-600">
            A newer version of OnePath Lab LIS was loaded or a temporary browser error occurred. Click reload to continue cleanly.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700 cursor-pointer"
            >
              Reload App
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
