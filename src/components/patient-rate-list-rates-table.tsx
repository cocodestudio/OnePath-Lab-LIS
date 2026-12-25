"use client";

import React, { useMemo, useRef, useState } from "react";
import Boxes from "@icons-d2/react/vadivam/icons/boxes";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import Download from "@icons-d2/react/icons/download-linear";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Percent from "@icons-d2/react/vadivam/icons/percent";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import Save from "@icons-d2/react/vadivam/icons/save";
import Search from "@icons-d2/react/icons/magnifier-linear";
import Upload from "@icons-d2/react/icons/upload-linear";
import X from "@icons-d2/react/icons/close-linear";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { PatientRateItemRow } from "@/types/patient-rate-list";

interface PatientRateListRatesTableProps {
  rateListId: number | null;
  rateListName: string;
  tests: PatientRateItemRow[];
  packages: PatientRateItemRow[];
  editedRates: Record<string, string>;
  onChangeEditedRates: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  isLoading: boolean;
  isSaving: boolean;
  isReadOnly: boolean;
  onSaveRates: () => Promise<void>;
  onDownloadExcel: () => Promise<void>;
  onUploadExcel: (file: File) => Promise<void>;
}

export function PatientRateListRatesTable({
  rateListId,
  rateListName,
  tests,
  packages,
  editedRates,
  onChangeEditedRates,
  isLoading,
  isSaving,
  isReadOnly,
  onSaveRates,
  onDownloadExcel,
  onUploadExcel,
}: PatientRateListRatesTableProps) {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [subTab, setSubTab] = useState<"TESTS" | "PACKAGES">("TESTS");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const [isDownloading, setIsDownloading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountPct, setDiscountPct] = useState("10");

  const categories = useMemo(() => {
    const set = new Set<string>(["ALL"]);
    tests.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [tests]);

  const activeItems = useMemo(() => {
    const source = subTab === "TESTS" ? tests : packages;
    const q = search.trim().toLowerCase();
    return source.filter((item) => {
      if (subTab === "TESTS" && selectedCategory !== "ALL" && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.test_code && item.test_code.toLowerCase().includes(q)) ||
        (item.default_test_code && item.default_test_code.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q))
      );
    });
  }, [subTab, tests, packages, search, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(activeItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(
    () => activeItems.slice((safePage - 1) * pageSize, safePage * pageSize),
    [activeItems, safePage]
  );

  const editedCount = Object.keys(editedRates).length;

  const handleTriggerDownload = async () => {
    if (!rateListId) return;
    try {
      setIsDownloading(true);
      await onDownloadExcel();
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !rateListId) return;
    try {
      setIsUploading(true);
      await onUploadExcel(file);
    } finally {
      setIsUploading(false);
    }
  };

  const handleApplyDiscount = () => {
    const pct = parseFloat(discountPct);
    if (isNaN(pct) || pct < -200 || pct > 100) {
      toast.error("Invalid Percentage", "Enter a discount between 0 and 100 (or negative for markup).");
      return;
    }
    const next = { ...editedRates };
    activeItems.forEach((item) => {
      const mrp = Number(item.mrp || 0);
      if (mrp >= 0) {
        next[item.id] = String(Math.max(0, Math.round(mrp * (1 - pct / 100))));
      }
    });
    onChangeEditedRates(next);
    setDiscountModalOpen(false);
    toast.success("Rates Previewed", `Updated ${activeItems.length} item(s). Click 'Save Changes' to apply.`);
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.csv"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Sub-tabs + Excel & Save Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card p-3.5 shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => {
              setSubTab("TESTS");
              setPage(1);
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${subTab === "TESTS"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Tests ({tests.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab("PACKAGES");
              setPage(1);
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${subTab === "PACKAGES"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            <span>Health Packages ({packages.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!rateListId || isDownloading}
            onClick={handleTriggerDownload}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            {isDownloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            <span>Download Excel</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isReadOnly || !rateListId || isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            {isUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            <span>Upload Excel</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isReadOnly || !rateListId}
            onClick={() => setDiscountModalOpen(true)}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            <Percent className="h-3.5 w-3.5" />
            <span>Preset</span>
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={isReadOnly || editedCount === 0 || isSaving}
            onClick={onSaveRates}
            className="h-8 gap-1.5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save Changes {editedCount > 0 ? `(${editedCount})` : ""}</span>
          </Button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={subTab === "TESTS" ? "Search test name or code..." : "Search health package..."}
            className="pl-9 pr-8 h-9 text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {subTab === "TESTS" && categories.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none max-w-full">
            {categories.slice(0, 8).map((cat) => (
              <Button
                key={cat}
                type="button"
                variant={selectedCategory === cat ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setSelectedCategory(cat);
                  setPage(1);
                }}
                className="h-8 px-2.5 text-xs shrink-0"
              >
                {cat}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/80 bg-card overflow-hidden shadow-xs">
        <div className="table-responsive-container">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border/70 bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">{subTab === "TESTS" ? "Test Name & Code" : "Package Name"}</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Base Catalog MRP</th>
                <th className="py-3 px-4 text-right w-44">Assigned Rate (INR)</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
                    Loading prices for {rateListName}...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    No matching items found.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item, idx) => {
                  const hasPendingEdit = Object.prototype.hasOwnProperty.call(editedRates, item.id);
                  const displayVal = hasPendingEdit ? editedRates[item.id] : String(item.effective_price);
                  const numVal = parseFloat(displayVal);
                  const mrp = Number(item.mrp || 0);
                  const diffPct = mrp > 0 && !isNaN(numVal) ? Math.round(((numVal - mrp) / mrp) * 100) : 0;

                  return (
                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-muted-foreground">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-foreground">{item.name}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          {item.test_code && (
                            <span
                              className={`font-mono text-[11px] px-1.5 py-0.5 rounded border inline-block ${
                                item.is_code_overridden
                                  ? "text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30 font-semibold"
                                  : "text-muted-foreground bg-muted border-border/60"
                              }`}
                            >
                              {item.test_code}
                            </span>
                          )}
                          {item.is_code_overridden && item.default_test_code && item.default_test_code !== item.test_code && (
                            <span className="text-[11px] text-muted-foreground font-mono">
                              (Default: {item.default_test_code})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="text-[11px] font-semibold text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                          {item.category || "General"}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-muted-foreground">
                        ₹{mrp.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Input
                            type="number"
                            min={0}
                            step="1"
                            disabled={isReadOnly}
                            value={displayVal}
                            onChange={(e) =>
                              onChangeEditedRates((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className={`h-8 w-28 text-right font-mono font-bold text-xs ${hasPendingEdit
                                ? "border-amber-500 ring-1 ring-amber-500/30"
                                : item.is_overridden
                                  ? "border-emerald-500/50 bg-emerald-500/5"
                                  : ""
                              }`}
                          />
                          {!isReadOnly && (hasPendingEdit || item.is_overridden) && (
                            <button
                              type="button"
                              title="Reset to Base MRP"
                              onClick={() =>
                                onChangeEditedRates((prev) => ({
                                  ...prev,
                                  [item.id]: "",
                                }))
                              }
                              className="p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        {hasPendingEdit ? (
                          <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                            Unsaved
                          </span>
                        ) : item.is_overridden ? (
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                            {diffPct === 0 ? "Custom" : diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`}
                          </span>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Base MRP</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {activeItems.length > pageSize && (
          <div className="p-3.5 border-t border-border/70 flex items-center justify-between text-xs text-muted-foreground bg-muted/20">
            <span>
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, activeItems.length)} of{" "}
              {activeItems.length}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-2.5 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Prev
              </Button>
              <span className="px-2 font-mono font-bold text-foreground">
                {safePage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-2.5 text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 1-Click % Preset Modal */}
      <Dialog open={discountModalOpen} onOpenChange={setDiscountModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Rate Adjustment</DialogTitle>
            <DialogDescription>
              Apply a uniform percentage discount (e.g. 15) or markup (e.g. -10) against Base MRP for the{" "}
              <strong>{activeItems.length}</strong> filtered item(s).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="text-xs font-semibold text-foreground block">
              Discount % from Base MRP (negative number = price increase)
            </label>
            <Input
              type="number"
              value={discountPct}
              onChange={(e) => setDiscountPct(e.target.value)}
              placeholder="e.g. 10"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDiscountModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleApplyDiscount}>
              Preview Rates
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
