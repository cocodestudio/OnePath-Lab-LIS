"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import Search from "@icons-d2/react/icons/magnifier-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export default function B2bSampleExceptionsPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [tab, setTab] = useState<"ADD_TEST" | "CANCELLED" | "EXTRA" | "SLIDES">("ADD_TEST");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    active_bookings: any[];
    cancelled_tests: any[];
    extra_samples: any[];
    slide_requests: any[];
  }>({ active_bookings: [], cancelled_tests: [], extra_samples: [], slide_requests: [] });
  const [catalogTests, setCatalogTests] = useState<any[]>([]);
  const [search, setSearch] = useState("");

  // Add-test state
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const [testSearch, setTestSearch] = useState("");
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Resend state
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [newBarcodeMap, setNewBarcodeMap] = useState<Record<string, string>>({});

  const loadExceptions = async () => {
    try {
      setLoading(true);
      const [excRes, rateRes] = await Promise.allSettled([
        fetchFromLaravel("/b2b/sample-exceptions", { skipCache: true }),
        fetchFromLaravel("/rate-lists/my-rate-list", { skipCache: true }),
      ]);
      if (excRes.status === "fulfilled" && excRes.value?.data) {
        setData(excRes.value.data);
      }
      if (rateRes.status === "fulfilled" && rateRes.value?.data?.tests) {
        setCatalogTests(rateRes.value.data.tests);
      }
    } catch {
      toastError("Failed to load sample exceptions workbench.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExceptions();
  }, []);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list =
      tab === "CANCELLED"
        ? data.cancelled_tests
        : tab === "EXTRA"
          ? data.extra_samples
          : tab === "SLIDES"
            ? data.slide_requests
            : data.active_bookings;
    if (!q) return list;
    return list.filter(
      (b) =>
        String(b.patient_name || "").toLowerCase().includes(q) ||
        String(b.custom_id || "").toLowerCase().includes(q) ||
        String(b.barcode || "").toLowerCase().includes(q)
    );
  }, [data, tab, search]);

  const filteredTests = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    if (!q) return catalogTests.slice(0, 60);
    return catalogTests
      .filter(
        (t) =>
          String(t.name || "").toLowerCase().includes(q) ||
          String(t.test_code || "").toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [catalogTests, testSearch]);

  const estimatedAddTotal = useMemo(() => {
    return selectedTestIds.reduce((sum, tid) => {
      const t = catalogTests.find((c) => String(c.id) === tid);
      return sum + Number(t?.b2b_price || 0);
    }, 0);
  }, [selectedTestIds, catalogTests]);

  const handleAddAdditionalTests = async () => {
    if (!selectedReport || selectedTestIds.length === 0) return;
    try {
      setSubmittingAdd(true);
      const res = await fetchFromLaravel(`/b2b/bookings/${selectedReport.report_id}/additional-tests`, {
        method: "POST",
        body: JSON.stringify({ test_ids: selectedTestIds }),
      });
      toastSuccess(res?.message || "Additional tests added.");
      setSelectedTestIds([]);
      setSelectedReport(null);
      loadExceptions();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("b2b_wallet_updated", { detail: res }));
      }
    } catch (err: any) {
      toastError(err?.message || "Failed to append tests");
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleResendSample = async (reportId: string) => {
    try {
      setResendingId(reportId);
      await fetchFromLaravel(`/b2b/reports/${reportId}/resend-test`, {
        method: "POST",
        body: JSON.stringify({ new_barcode: (newBarcodeMap[reportId] || "").trim() || null }),
      });
      toastSuccess("Sample marked as resent and moved back to collection queue.");
      loadExceptions();
    } catch (err: any) {
      toastError(err?.message || "Failed to resend sample");
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <span>Sample Exceptions &amp; Add-On Tests</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Append tests onto existing barcodes, resend cancelled specimens, and track extra-sample/slide holds.
            </p>
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={loadExceptions} disabled={loading} className="gap-1.5 text-xs font-semibold">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-primary" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { key: "ADD_TEST", label: `Add Additional Tests (${data.active_bookings.length})` },
          { key: "CANCELLED", label: `Cancelled & Resend (${data.cancelled_tests.length})` },
          { key: "EXTRA", label: `Extra Samples (${data.extra_samples.length})` },
          { key: "SLIDES", label: `Slide / Block Requests (${data.slide_requests.length})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTab(item.key as any);
              setSelectedReport(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.key ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border hover:bg-muted"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by patient name, report ID, or barcode..."
          className="w-full h-10 pl-9 pr-3 rounded-lg border border-border bg-card text-xs outline-none focus:border-primary"
        />
      </div>

      <div className={`grid grid-cols-1 ${tab === "ADD_TEST" && selectedReport ? "lg:grid-cols-2" : ""} gap-5`}>
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="Sample exceptions table" tabIndex={0}>
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                  <th className="py-3 px-4">Booking / Report</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Barcode</th>
                  <th className="py-3 px-4">Details / Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-muted-foreground">
                      No records found in this exception queue.
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((b) => (
                    <tr key={b.report_id} className="hover:bg-muted/20">
                      <td className="py-3 px-4 font-mono font-bold text-primary">{b.custom_id}</td>
                      <td className="py-3 px-4 font-semibold text-foreground">{b.patient_name}</td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">{b.barcode || "—"}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-muted border border-border text-[11px] font-semibold">
                          {b.reason || b.extra_sample_note || b.slide_request_note || b.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {tab === "ADD_TEST" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={selectedReport?.report_id === b.report_id ? "default" : "outline"}
                            onClick={() => {
                              setSelectedReport(b);
                              setSelectedTestIds([]);
                            }}
                            className="h-7 px-2.5 text-[11px] font-semibold gap-1"
                          >
                            <PlusCircle className="h-3 w-3" />
                            <span>Add Tests</span>
                          </Button>
                        ) : tab === "CANCELLED" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              value={newBarcodeMap[b.report_id] || ""}
                              onChange={(e) => setNewBarcodeMap((p) => ({ ...p, [b.report_id]: e.target.value }))}
                              placeholder="New barcode (opt)"
                              className="w-28 px-2 py-1 rounded border border-border bg-background text-[11px] font-mono"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={resendingId === b.report_id}
                              onClick={() => handleResendSample(b.report_id)}
                              className="h-7 px-2.5 text-[11px] font-semibold gap-1"
                            >
                              {resendingId === b.report_id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                              <span>Resend</span>
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground font-mono">{b.tests_count} tests</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Drawer: Add Additional Tests to Selected Booking */}
        {tab === "ADD_TEST" && selectedReport && (
          <div className="bg-card border border-primary/35 rounded-xl p-5 space-y-4">
            <div className="border-b border-border pb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <FlaskConical className="h-4 w-4 text-primary" />
                  <span>Append Tests to {selectedReport.custom_id}</span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  Patient: {selectedReport.patient_name} · Barcode: {selectedReport.barcode || "None"}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setSelectedReport(null)} className="h-7 text-xs">
                Close
              </Button>
            </div>

            <input
              type="text"
              value={testSearch}
              onChange={(e) => setTestSearch(e.target.value)}
              placeholder="Search tests by name or code to add..."
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
            />

            <div className="max-h-72 overflow-y-auto divide-y divide-border/60 border border-border rounded-lg">
              {filteredTests.map((t) => {
                const tid = String(t.id);
                const checked = selectedTestIds.includes(tid);
                return (
                  <label key={tid} className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-muted/30 cursor-pointer">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedTestIds((prev) =>
                            prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]
                          )
                        }
                        className="h-4 w-4 accent-primary cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{t.name}</p>
                        <p className="text-[11px] font-mono text-muted-foreground">{t.test_code || t.category}</p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      ₹{Number(t.b2b_price || 0).toFixed(2)}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="pt-2 border-t border-border flex items-center justify-between gap-3">
              <div className="text-xs">
                <span className="text-muted-foreground block">Additional Wallet Charge ({selectedTestIds.length} tests)</span>
                <span className="text-base font-bold font-mono text-foreground tabular-nums">
                  ₹{estimatedAddTotal.toFixed(2)}
                </span>
              </div>
              <Button
                type="button"
                disabled={submittingAdd || selectedTestIds.length === 0}
                onClick={handleAddAdditionalTests}
                className="gap-1.5 text-xs font-bold min-h-[40px]"
              >
                {submittingAdd ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>Confirm &amp; Add Tests</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
