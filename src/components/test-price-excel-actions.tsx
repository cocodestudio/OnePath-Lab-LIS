"use client";

import React, { useEffect, useRef, useState } from "react";
import Download from "@icons-d2/react/icons/download-linear";
import Upload from "@icons-d2/react/icons/upload-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import FileSpreadsheet from "@icons-d2/react/icons/file-spreadsheet-linear";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import X from "@icons-d2/react/icons/close-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  clearApiCache,
  getApiBaseUrl,
  getStoredToken,
  getStoredUser,
} from "@/lib/api-client";
import { isReadOnlyUser } from "@/lib/rbac-modules";

interface ImportSummary {
  updated_count: number;
  unchanged_count: number;
  skipped_count: number;
  errors: string[];
}

interface TestPriceExcelActionsProps {
  onPricesUpdated: () => Promise<any>;
}

export function TestPriceExcelActions({ onPricesUpdated }: TestPriceExcelActionsProps) {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [lastSummary, setLastSummary] = useState<ImportSummary | null>(null);
  const [isReadOnly, setIsReadOnly] = useState(false);

  useEffect(() => {
    setIsReadOnly(isReadOnlyUser(getStoredUser()));
  }, []);

  const handleDownloadPriceExcel = async () => {
    const token = getStoredToken();
    if (!token) {
      toast.error("Session Expired", "Please log in again to download the test price sheet.");
      return;
    }

    try {
      setDownloading(true);
      const res = await fetch(`${getApiBaseUrl()}/tests/export-prices`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        let errMsg = `Failed to download price list (HTTP ${res.status})`;
        try {
          const json = await res.json();
          if (json?.message) errMsg = json.message;
        } catch {}
        throw new Error(errMsg);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const today = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `OnePath_Test_Price_List_${today}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast.success(
        "Price Excel Downloaded",
        "Edit only the 'Price (INR)' column in Excel and upload the file back to update prices."
      );
    } catch (err: any) {
      toast.error("Download Failed", err?.message || "Could not export Excel price list.");
    } finally {
      setDownloading(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so the same filename can be re-selected again if needed
    e.target.value = "";
    if (!file) return;

    const token = getStoredToken();
    if (!token) {
      toast.error("Session Expired", "Please log in again before uploading test prices.");
      return;
    }

    try {
      setUploading(true);
      setLastSummary(null);

      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${getApiBaseUrl()}/tests/import-prices`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || data?.status === "error") {
        throw new Error(data?.message || `Upload failed (HTTP ${res.status})`);
      }

      const summary: ImportSummary = {
        updated_count: Number(data?.updated_count ?? 0),
        unchanged_count: Number(data?.unchanged_count ?? 0),
        skipped_count: Number(data?.skipped_count ?? 0),
        errors: Array.isArray(data?.errors) ? data.errors : [],
      };

      try {
        localStorage.removeItem("lis_cached_tests");
      } catch {}
      clearApiCache("/tests");
      await onPricesUpdated();

      if (summary.skipped_count > 0 || summary.errors.length > 0) {
        setLastSummary(summary);
      }

      toast.success(
        "Test Prices Updated",
        data?.message ||
          `${summary.updated_count} price(s) updated, ${summary.unchanged_count} unchanged.`
      );
    } catch (err: any) {
      toast.error("Upload Failed", err?.message || "Could not process uploaded Excel file.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={handleDownloadPriceExcel}
        disabled={downloading || uploading}
        className={`h-9 sm:h-9.5 w-full sm:w-auto justify-center rounded-xl px-3 sm:px-3.5 text-xs font-bold border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-all shadow-2xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
          isReadOnly ? "col-span-2 sm:col-span-1" : ""
        }`}
        title="Download all portal tests pre-filled with current prices as Excel (.xlsx)"
      >
        {downloading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
        ) : (
          <Download className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{downloading ? "Downloading..." : "Download Price Excel"}</span>
      </Button>

      {!isReadOnly && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="hidden"
            onChange={handleFileSelected}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || downloading}
            className="h-9 sm:h-9.5 w-full sm:w-auto justify-center rounded-xl px-3 sm:px-3.5 text-xs font-bold border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition-all shadow-2xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            title="Upload edited Excel (.xlsx / .csv) file to update test prices in bulk"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <Upload className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{uploading ? "Updating Prices..." : "Upload Price Excel"}</span>
          </Button>
        </>
      )}

      {lastSummary && (
        <div className="fixed bottom-4 right-4 z-50 max-w-md w-[calc(100vw-2rem)] rounded-2xl border border-amber-500/40 bg-card shadow-2xl p-4 space-y-2.5 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <FileSpreadsheet className="h-4 w-4 text-amber-600 shrink-0" />
              <span>Bulk Price Import Summary</span>
            </div>
            <button
              type="button"
              onClick={() => setLastSummary(null)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Close summary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Updated: {lastSummary.updated_count}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
              Unchanged: {lastSummary.unchanged_count}
            </span>
            {lastSummary.skipped_count > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-3 w-3" /> Skipped: {lastSummary.skipped_count}
              </span>
            )}
          </div>
          {lastSummary.errors.length > 0 && (
            <ul className="max-h-32 overflow-y-auto space-y-1 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-xl p-2.5">
              {lastSummary.errors.map((err, i) => (
                <li key={i}>• {err}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
