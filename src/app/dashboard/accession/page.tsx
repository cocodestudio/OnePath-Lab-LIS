"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import TestTube2 from "@icons-d2/react/vadivam/icons/test-tube";
import Search from "@icons-d2/react/icons/magnifier-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import Barcode from "@icons-d2/react/icons/barcode-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import Copy from "@icons-d2/react/icons/copy-linear";
import Check from "@icons-d2/react/icons/check-linear";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import Edit2 from "@icons-d2/react/icons/pen-linear";
import SlidersHorizontal from "@icons-d2/react/icons/tuning-2-linear";
import { fetchFromLaravel } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DateFilterRibbon } from "@/components/date-filter-ribbon";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { getTodayStr } from "@/lib/date-utils";
import {
  printThermalBarcodeLabels,
  getSavedThermalLabelPreset,
} from "@/lib/print-barcode";
import { requestAtomicSequentialBarcodes } from "@/lib/report-settings";
import {
  ACCESSION_VIAL_META,
  buildAccessionPrintLabels,
  detectRequiredVialKeysForPatient,
  getVialMeta,
  resolvePatientVialBarcodes,
  type VialBarcodeEntry,
} from "@/lib/accession-vial-utils";
import { AccessionVialDetailsModal } from "@/components/accession-vial-details-modal";

type AccessionStatus = "PENDING" | "COLLECTED" | "RECEIVED" | "REJECTED";

function parseFlexibleDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed)
    ? trimmed.replace(" ", "T")
    : trimmed;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatShortNablTime(raw?: string | null): string {
  const d = parseFlexibleDate(raw);
  if (!d) return "Pending";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = d.getHours();
  const min = String(d.getMinutes()).padStart(2, "0");
  const ampm = hh >= 12 ? "PM" : "AM";
  const h12 = String(hh % 12 || 12).padStart(2, "0");
  return `${dd}/${mm} ${h12}:${min} ${ampm}`;
}

function formatTransitTat(colRaw?: string | null, recRaw?: string | null): string | null {
  const col = parseFlexibleDate(colRaw);
  const rec = parseFlexibleDate(recRaw);
  if (!col || !rec) return null;
  const diffMin = Math.round((rec.getTime() - col.getTime()) / 60000);
  if (diffMin < 0) return null;
  if (diffMin < 60) return `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function resolveAccessionStatus(p: any): AccessionStatus {
  const rep = p?.reports?.[0];
  const repStatus = String(rep?.status || "").toUpperCase();
  const metaStatus = String(p?.meta?.sample_status || rep?.meta?.sample_status || "").toUpperCase();

  if (repStatus === "REJECTED" || metaStatus === "REJECTED") return "REJECTED";
  if (
    metaStatus === "RECEIVED" ||
    rep?.received_at_time ||
    rep?.receivedAtTime ||
    ["PROCESSING", "IN_PROGRESS", "IN_TRANSIT", "RECEIVED", "COMPLETED", "APPROVED", "FINAL"].includes(repStatus)
  ) {
    return "RECEIVED";
  }
  if (metaStatus === "COLLECTED" || rep?.collected_at_time || rep?.collectedAtTime || repStatus === "COLLECTED") {
    return "COLLECTED";
  }
  return "PENDING";
}

function toDatetimeLocalValue(iso?: string | null): string {
  const d = parseFlexibleDate(iso);
  if (!d) return "";
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
}

const REJECTION_REASONS = [
  "Hemolyzed / Hemolytic Sample",
  "Clotted Sample in EDTA Vial",
  "Insufficient Quantity (QNS)",
  "Mislabeled / Unlabeled Vial",
  "Wrong Tube / Anticoagulant",
  "Contaminated / Lipemic Specimen",
];

function AccessionTableSkeleton() {
  return (
    <>
      {/* Desktop Shimmer Skeleton Rows */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-muted/40 border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <th className="py-3 px-4">Patient &amp; Order</th>
              <th className="py-3 px-3">Barcode &amp; Print</th>
              <th className="py-3 px-3">Timestamps</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {Array.from({ length: 7 }).map((_, idx) => (
              <tr key={idx}>
                <td className="py-3.5 px-4 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-52" />
                  <Skeleton className="h-3 w-36" />
                </td>
                <td className="py-3.5 px-3">
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-7 w-28 rounded-md" />
                    <Skeleton className="h-7 w-7 rounded-md" />
                    <Skeleton className="h-7 w-7 rounded-md" />
                  </div>
                </td>
                <td className="py-3.5 px-3 space-y-1.5">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-3 w-28" />
                </td>
                <td className="py-3.5 px-3">
                  <Skeleton className="h-6 w-24 rounded-full" />
                </td>
                <td className="py-3.5 px-4 text-right">
                  <Skeleton className="h-8 w-32 rounded-md ml-auto" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile & Tablet Shimmer Skeleton Cards */}
      <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3 p-3 sm:p-4 bg-muted/15">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="bg-card border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-9 w-full rounded-lg" />
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-9 w-full rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        ))}
      </div>
    </>
  );
}

export default function SampleAccessionPage() {
  const toast = useToast();
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AccessionStatus>("ALL");

  // Default strictly to Date Range mode (no Single/Range toggle)
  const [startDate, setStartDate] = useState<string>(() => getTodayStr());
  const [endDate, setEndDate] = useState<string>(() => getTodayStr());

  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);

  // Barcode Modal (Edit & Vial-Wise Details)
  const [editBarcodePatient, setEditBarcodePatient] = useState<any | null>(null);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [vialBarcodeEdits, setVialBarcodeEdits] = useState<Record<string, string>>({});
  const [barcodeDetailPatient, setBarcodeDetailPatient] = useState<any | null>(null);

  // Single Flexible Status + Timestamps Modal (reusable unlimited times)
  const [statusModalPatient, setStatusModalPatient] = useState<any | null>(null);
  const [modalStatus, setModalStatus] = useState<AccessionStatus>("COLLECTED");
  const [modalCollectedTime, setModalCollectedTime] = useState("");
  const [modalReceivedTime, setModalReceivedTime] = useState("");
  const [modalRejectReason, setModalRejectReason] = useState(REJECTION_REASONS[0]);
  const [modalAuditNote, setModalAuditNote] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchAccessionList = useCallback(
    async (silent = false) => {
      if (silent && patients.length > 0) setRefreshing(true);
      else setLoading(true);

      try {
        const params = new URLSearchParams({
          page: String(page),
          per_page: "25",
          accession_status: statusFilter,
        });

        if (debouncedSearch) {
          params.set("search", debouncedSearch);
        }

        if (startDate || endDate) {
          if (startDate) params.set("start_date", startDate);
          if (endDate) params.set("end_date", endDate);
        } else {
          params.set("date", "all");
        }

        const res = await fetchFromLaravel(`/accession?${params.toString()}`, { skipCache: true });
        const list = Array.isArray(res?.data) ? res.data : [];
        setPatients(list);
        setTotalCount(Number(res?.total ?? list.length));
        setLastPage(Math.max(1, Number(res?.last_page ?? 1)));
      } catch (err: any) {
        toast.error("Failed to Load Accession", err?.message || "Could not load sample accession queue.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, statusFilter, debouncedSearch, startDate, endDate]
  );

  useEffect(() => {
    fetchAccessionList(false);
  }, [fetchAccessionList]);

  const openStatusModal = (p: any) => {
    const rep = p.reports?.[0];
    const currentStatus = resolveAccessionStatus(p);
    const rawCol =
      rep?.collected_at_time ||
      rep?.collectedAtTime ||
      p?.meta?.collected_at_time ||
      p?.meta?.collection_date_time ||
      null;
    const rawRec =
      rep?.received_at_time ||
      rep?.receivedAtTime ||
      p?.meta?.received_at_time ||
      p?.meta?.received_date_time ||
      null;

    setStatusModalPatient(p);
    setModalStatus(currentStatus);
    setModalCollectedTime(toDatetimeLocalValue(rawCol));
    setModalReceivedTime(toDatetimeLocalValue(rawRec));
    setModalRejectReason(
      p?.meta?.rejection_reason || rep?.meta?.rejection_reason || REJECTION_REASONS[0]
    );
    setModalAuditNote("");
  };

  const handleSaveStatusAndTimestamps = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalPatient || savingStatus) return;

    const regDt = parseFlexibleDate(statusModalPatient?.created_at || statusModalPatient?.createdAt);
    const colDt = modalCollectedTime ? new Date(modalCollectedTime) : null;
    const recDt = modalReceivedTime ? new Date(modalReceivedTime) : null;
    const maxAllowed = Date.now() + 2 * 60000;

    if (colDt && colDt.getTime() > maxAllowed) {
      toast.error("Invalid Timestamp", "Collected time cannot be in the future.");
      return;
    }
    if (recDt && recDt.getTime() > maxAllowed) {
      toast.error("Invalid Timestamp", "Received time cannot be in the future.");
      return;
    }
    if (colDt && regDt && colDt.getTime() < regDt.getTime() - 60000) {
      toast.error("Invalid Order", "Collected time cannot precede Registered time.");
      return;
    }
    if (recDt && colDt && recDt.getTime() < colDt.getTime() - 60000) {
      toast.error("Invalid Order", "Received time cannot precede Collected time.");
      return;
    }

    setSavingStatus(true);
    try {
      await fetchFromLaravel(`/accession/${statusModalPatient.id}/status`, {
        method: "PUT",
        body: JSON.stringify({
          sample_status: modalStatus,
          collected_at_time: colDt ? colDt.toISOString() : null,
          received_at_time: recDt ? recDt.toISOString() : null,
          rejection_reason: modalStatus === "REJECTED" ? modalRejectReason : null,
          audit_note: modalAuditNote.trim() || null,
        }),
      });
      toast.success(
        "Status & Timestamps Updated",
        `${statusModalPatient.name} updated to ${modalStatus}.`
      );
      setStatusModalPatient(null);
      await fetchAccessionList(true);
    } catch (err: any) {
      toast.error("Update Failed", err?.message || "Could not update sample status and timestamps.");
    } finally {
      setSavingStatus(false);
    }
  };

  const openEditBarcodeModal = (p: any) => {
    const entries = resolvePatientVialBarcodes(p);
    const reqKeys = detectRequiredVialKeysForPatient(p);
    const map: Record<string, string> = {};
    reqKeys.forEach((vk, idx) => {
      const found = entries.find((e) => e.vialKey === vk) || entries[idx];
      map[vk] = found?.barcode || "";
    });
    setVialBarcodeEdits(map);
    const firstNonEmpty = Object.values(map).find(Boolean) || p.vial_barcode || p.vialBarcode || p.custom_id || "";
    setBarcodeInput(String(firstNonEmpty));
    setEditBarcodePatient(p);
  };

  const handleSaveBarcode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBarcodePatient) return;

    const reqKeys = detectRequiredVialKeysForPatient(editBarcodePatient);
    const isMultiVial = reqKeys.length > 1;

    let finalCombined = "";
    let finalMap: Record<string, string> | undefined;

    if (isMultiVial) {
      const cleanedMap: Record<string, string> = {};
      const orderedCodes: string[] = [];
      reqKeys.forEach((vk) => {
        const val = String(vialBarcodeEdits[vk] || "").trim();
        if (val) {
          cleanedMap[vk] = val;
          orderedCodes.push(val);
        }
      });
      if (orderedCodes.length === 0) {
        toast.error("Barcode Required", "Please enter or scan at least one vial barcode.");
        return;
      }
      finalCombined = orderedCodes.join(",");
      finalMap = cleanedMap;
    } else {
      const trimmed = barcodeInput.trim();
      if (!trimmed) {
        toast.error("Barcode Required", "Please enter or scan a barcode.");
        return;
      }
      const primaryKey = reqKeys[0] || "SST";
      finalCombined = trimmed;
      finalMap = { [primaryKey]: trimmed };
    }

    setSavingStatus(true);
    try {
      await fetchFromLaravel(`/accession/${editBarcodePatient.id}/barcode`, {
        method: "POST",
        body: JSON.stringify({
          vial_barcode: finalCombined,
          vial_barcodes: finalMap,
        }),
      });
      toast.success("Barcode Assigned", `Barcode ${finalCombined} linked to ${editBarcodePatient.name}.`);
      setEditBarcodePatient(null);
      await fetchAccessionList(true);
    } catch (err: any) {
      toast.error("Save Failed", err?.message || "Failed to update barcode.");
    } finally {
      setSavingStatus(false);
    }
  };

  const handlePrintSingleVialBarcode = (p: any, entry: VialBarcodeEntry) => {
    const rep = p?.reports?.[0];
    const preset = getSavedThermalLabelPreset();
    printThermalBarcodeLabels({
      labels: [
        {
          code: entry.barcode,
          patientName: p?.name || "Patient",
          patientAge: p?.age,
          patientGender: p?.gender,
          patientId: rep?.custom_id || rep?.customId || p?.custom_id || p?.customId || "",
          refDoctor: p?.ref_doctor || p?.refDoctor || "Self",
          collectionCenter: p?.collected_at || p?.collectedAt || "Main Lab",
          tubeType: entry.printBadge,
          specimenType: entry.specimenType,
        },
      ],
      thermalPreset: preset,
      sheetTitle: `${entry.printBadge}_${entry.barcode}`,
    });
  };

  const handlePrintBarcode = async (p: any) => {
    let targetPatient = p;
    let labels = buildAccessionPrintLabels(p);

    if (labels.length === 0) {
      const reqKeys = detectRequiredVialKeysForPatient(p);
      const firstVialKey = reqKeys[0] || undefined;
      const issuedMap: Record<string, string> = {};
      const issuedCodes: string[] = [];

      for (let i = 0; i < reqKeys.length; i++) {
        const vk = reqKeys[i] || firstVialKey;
        const seqRes = await requestAtomicSequentialBarcodes(
          1,
          undefined,
          p?.lab_id || undefined,
          issuedCodes,
          vk
        );
        const fallbackCode = `${p.reports?.[0]?.custom_id || p.custom_id || "SAMPLE"}${reqKeys.length > 1 ? `-${i + 1}` : ""}`;
        const code = seqRes?.barcodes?.[0] || fallbackCode;
        if (vk) issuedMap[vk] = code;
        issuedCodes.push(code);
      }

      const combinedCode = issuedCodes.join(",");
      try {
        await fetchFromLaravel(`/accession/${p.id}/barcode`, {
          method: "POST",
          body: JSON.stringify({
            vial_barcode: combinedCode,
            vial_barcodes: issuedMap,
          }),
        });
        await fetchAccessionList(true);
      } catch {}

      targetPatient = {
        ...p,
        vial_barcode: combinedCode,
        meta: {
          ...(typeof p.meta === "object" && p.meta ? p.meta : {}),
          vial_barcode: combinedCode,
          vial_barcodes: issuedMap,
        },
      };
      labels = buildAccessionPrintLabels(targetPatient);
    }

    const rep = targetPatient.reports?.[0];
    const preset = getSavedThermalLabelPreset();
    printThermalBarcodeLabels({
      labels,
      thermalPreset: preset,
      sheetTitle: `Barcodes_${rep?.custom_id || targetPatient?.custom_id || "Patient"}`,
    });
  };

  const summaryCounts = useMemo(() => {
    const counts = { total: patients.length, pending: 0, collected: 0, received: 0, rejected: 0 };
    patients.forEach((p) => {
      const st = resolveAccessionStatus(p);
      if (st === "REJECTED") counts.rejected++;
      else if (st === "RECEIVED") counts.received++;
      else if (st === "COLLECTED") counts.collected++;
      else counts.pending++;
    });
    return counts;
  }, [patients]);

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <TestTube2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Sample Accession &amp; Barcoding
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              NABL chain-of-custody tracking: assign barcodes and manage collection, receiving, or rejection status &amp; timestamps.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => fetchAccessionList(true)}
          disabled={refreshing || loading}
          className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filters Bar (Range Mode by Default, No Single/Range Toggle) */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <DateFilterRibbon
            dateMode="range"
            hideModeToggle={true}
            onDateModeChange={() => {}}
            singleDate=""
            onSingleDateChange={() => {}}
            startDate={startDate}
            onStartDateChange={(d) => {
              setStartDate(d);
              setPage(1);
            }}
            endDate={endDate}
            onEndDateChange={(d) => {
              setEndDate(d);
              setPage(1);
            }}
          />

          <div className="relative w-full lg:w-80">
            <Search className="h-4 w-4 text-muted-foreground pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, PID, barcode, phone, OPL ID..."
              className="pl-9 h-9 text-xs"
            />
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {[
            { key: "ALL", label: `All (${totalCount})` },
            { key: "PENDING", label: `Pending Collection (${summaryCounts.pending})` },
            { key: "COLLECTED", label: `Collected (${summaryCounts.collected})` },
            { key: "RECEIVED", label: `Received in Lab (${summaryCounts.received})` },
            { key: "REJECTED", label: `Rejected (${summaryCounts.rejected})` },
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => {
                setStatusFilter(pill.key as any);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                statusFilter === pill.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/50 text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Accession Table / Shimmer Skeleton / Responsive Cards */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {loading ? (
          <AccessionTableSkeleton />
        ) : patients.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <p className="text-sm font-bold text-foreground">No patients found for this date range</p>
            <p className="text-xs text-muted-foreground">
              Select &ldquo;All Dates&rdquo; or adjust the From/To dates above to view previous patients.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-4">Patient &amp; Order</th>
                    <th className="py-3 px-3">Barcode &amp; Print</th>
                    <th className="py-3 px-3">Timestamps</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {patients.map((p) => {
                    const rep = p.reports?.[0];
                    const reportCustomId = rep?.custom_id || rep?.customId || "-";
                    const pid = p.custom_id || p.customId || "-";
                    const barcodeVal = p.vial_barcode || p.vialBarcode || p.meta?.vial_barcode || "";
                    const vialEntries = resolvePatientVialBarcodes(p);
                    const accStatus = resolveAccessionStatus(p);

                    const rawCol =
                      rep?.collected_at_time || rep?.collectedAtTime || p.meta?.collected_at_time || p.meta?.collection_date_time;
                    const rawRec =
                      rep?.received_at_time || rep?.receivedAtTime || p.meta?.received_at_time || p.meta?.received_date_time;
                    const regTime = formatShortNablTime(p.created_at || p.createdAt);
                    const colTime = formatShortNablTime(rawCol);
                    const recTime = formatShortNablTime(rawRec);
                    const repTime = formatShortNablTime(rep?.reported_at_time || rep?.reportedAtTime);
                    const transitTat = formatTransitTat(rawCol, rawRec);

                    return (
                      <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-foreground text-sm">{p.name}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-muted-foreground font-mono">
                            <span>{pid}</span>
                            <span>&bull;</span>
                            <span>{reportCustomId}</span>
                            <span>&bull;</span>
                            <span>{p.age}y / {p.gender}</span>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5 truncate max-w-xs">
                            Ref: {p.ref_doctor || p.refDoctor || "Self"} &bull; {p.collected_at || p.collectedAt || "Main Lab"}
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {vialEntries.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1 max-w-[260px]">
                                {vialEntries.map((ve, vIdx) => (
                                  <button
                                    key={`${ve.vialKey}-${ve.barcode}-${vIdx}`}
                                    type="button"
                                    onClick={() => setBarcodeDetailPatient(p)}
                                    title={`Click to view ${ve.vialLabel} details & tests`}
                                    className="font-mono font-bold px-2 py-1 rounded-md bg-muted/80 hover:bg-primary/10 border border-border hover:border-primary/40 text-foreground inline-flex items-center gap-1.5 text-[11px] transition-colors cursor-pointer"
                                  >
                                    <span
                                      className="h-2 w-2 rounded-full shrink-0"
                                      style={{ backgroundColor: ve.capColor }}
                                    />
                                    <span>{ve.barcode}</span>
                                    <span className="text-[9.5px] font-sans font-semibold text-muted-foreground">
                                      {ve.vialKey}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setBarcodeDetailPatient(p)}
                                className="font-mono font-bold px-2 py-1 rounded bg-muted hover:bg-muted/80 border border-border text-muted-foreground inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Barcode className="h-3.5 w-3.5 text-primary" />
                                <span>Unassigned</span>
                              </button>
                            )}
                            {barcodeVal && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(barcodeVal);
                                  setCopiedId(p.id);
                                  setTimeout(() => setCopiedId(null), 1500);
                                }}
                                title="Copy Barcode"
                                className="h-7 w-7 rounded border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                              >
                                {copiedId === p.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditBarcodeModal(p)}
                              title="Assign / Scan Barcode"
                              className="h-7 w-7 rounded border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintBarcode(p)}
                              title={vialEntries.length > 1 ? `Print ${vialEntries.length} Separate Vial Stickers` : "Print Barcode Sticker"}
                              className="h-7 w-7 rounded border border-border bg-card flex items-center justify-center text-primary hover:bg-primary/10 cursor-pointer shrink-0"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono text-[11px] space-y-0.5">
                          <div><span className="text-muted-foreground">Reg:</span> <strong className="text-foreground">{regTime}</strong></div>
                          <div>
                            <span className="text-muted-foreground">Col:</span>{" "}
                            <strong className={colTime === "Pending" ? "text-amber-600" : "text-foreground"}>{colTime}</strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Rec:</span>{" "}
                            <strong className={recTime === "Pending" ? "text-amber-600" : "text-foreground"}>{recTime}</strong>
                          </div>
                          {repTime !== "Pending" && (
                            <div><span className="text-muted-foreground">Rep:</span> <strong className="text-emerald-700">{repTime}</strong></div>
                          )}
                          {transitTat && (
                            <div className="pt-0.5">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-muted text-[10px] font-semibold text-muted-foreground">
                                Transit TAT: {transitTat}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              accStatus === "REJECTED"
                                ? "bg-red-100 text-red-700"
                                : accStatus === "RECEIVED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : accStatus === "COLLECTED"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {accStatus === "RECEIVED" ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : accStatus === "REJECTED" ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            <span>{accStatus}</span>
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <Button
                            size="sm"
                            onClick={() => openStatusModal(p)}
                            className="h-8 px-3.5 text-xs font-semibold gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            <span>Update Status</span>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Cards */}
            <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3 p-3 sm:p-4 bg-muted/15">
              {patients.map((p) => {
                const rep = p.reports?.[0];
                const mobileVialEntries = resolvePatientVialBarcodes(p);
                const accStatus = resolveAccessionStatus(p);
                const regTime = formatShortNablTime(p.created_at || p.createdAt);
                const colTime = formatShortNablTime(rep?.collected_at_time || p.meta?.collected_at_time || p.meta?.collection_date_time);
                const recTime = formatShortNablTime(rep?.received_at_time || p.meta?.received_at_time || p.meta?.received_date_time);

                return (
                  <div key={p.id} className="bg-card border border-border rounded-xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-foreground">{p.name}</p>
                        <p className="text-[11px] font-mono text-muted-foreground">
                          {p.custom_id || p.customId} &bull; {rep?.custom_id || "-"}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          accStatus === "REJECTED"
                            ? "bg-red-100 text-red-700"
                            : accStatus === "RECEIVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : accStatus === "COLLECTED"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {accStatus}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs bg-muted/40 p-2 rounded-lg border border-border">
                      <div className="flex flex-wrap items-center gap-1 min-w-0 flex-1">
                        {mobileVialEntries.length > 0 ? (
                          mobileVialEntries.map((ve, vIdx) => (
                            <button
                              key={`${ve.vialKey}-${ve.barcode}-${vIdx}`}
                              type="button"
                              onClick={() => setBarcodeDetailPatient(p)}
                              className="font-mono font-bold px-1.5 py-0.5 rounded bg-background hover:bg-primary/10 border border-border hover:border-primary/40 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: ve.capColor }}
                              />
                              <span>{ve.barcode}</span>
                              <span className="text-[9.5px] font-sans text-muted-foreground">{ve.vialKey}</span>
                            </button>
                          ))
                        ) : (
                          <button
                            type="button"
                            onClick={() => setBarcodeDetailPatient(p)}
                            className="font-mono font-bold text-muted-foreground truncate cursor-pointer"
                          >
                            Barcode: Unassigned
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditBarcodeModal(p)}
                          className="h-7 px-2 text-[11px] cursor-pointer"
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePrintBarcode(p)}
                          title={mobileVialEntries.length > 1 ? `Print ${mobileVialEntries.length} Separate Stickers` : "Print Barcode Sticker"}
                          className="h-7 px-2 text-[11px] cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-[10.5px] font-mono bg-muted/20 p-2 rounded-lg">
                      <div><span className="text-muted-foreground block">Reg</span>{regTime}</div>
                      <div><span className="text-muted-foreground block">Col</span>{colTime}</div>
                      <div><span className="text-muted-foreground block">Rec</span>{recTime}</div>
                    </div>

                    <Button
                      size="sm"
                      onClick={() => openStatusModal(p)}
                      className="w-full h-9 text-xs font-semibold gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>Update Status &amp; Time</span>
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Page <strong className="text-foreground">{page}</strong> of <strong className="text-foreground">{lastPage}</strong> ({totalCount} patients)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= lastPage}
                  onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                  className="h-8 px-2.5 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Vial-Wise Barcode Details Dialog */}
      <AccessionVialDetailsModal
        patient={barcodeDetailPatient}
        open={barcodeDetailPatient !== null}
        onClose={() => setBarcodeDetailPatient(null)}
        onPrintSingleVial={handlePrintSingleVialBarcode}
        onPrintAllVials={handlePrintBarcode}
        onEditBarcodes={openEditBarcodeModal}
      />

      {/* Assign / Scan Barcode Modal */}
      <Dialog open={editBarcodePatient !== null} onOpenChange={(o) => !o && setEditBarcodePatient(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign / Scan Sample Barcode</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveBarcode} className="space-y-4">
            <div className="space-y-2.5">
              <p className="text-xs text-muted-foreground">
                Patient: <strong className="text-foreground">{editBarcodePatient?.name}</strong>
              </p>
              {(() => {
                const reqKeys = editBarcodePatient ? detectRequiredVialKeysForPatient(editBarcodePatient) : [];
                if (reqKeys.length > 1) {
                  return (
                    <div className="space-y-2.5">
                      {reqKeys.map((vk, idx) => {
                        const vm = ACCESSION_VIAL_META[vk] || getVialMeta(vk);
                        return (
                          <div key={vk} className="space-y-1">
                            <label className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: vm.capColor }}
                              />
                              <span>{vm.vialLabel}</span>
                              <span className="text-muted-foreground font-normal">({vm.capLabel})</span>
                            </label>
                            <Input
                              value={vialBarcodeEdits[vk] ?? ""}
                              onChange={(e) =>
                                setVialBarcodeEdits((prev) => ({
                                  ...prev,
                                  [vk]: e.target.value,
                                }))
                              }
                              placeholder={`Scan or enter ${vk} barcode...`}
                              autoFocus={idx === 0}
                              className="font-mono"
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                }
                return (
                  <Input
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="Scan or enter unique tube barcode..."
                    autoFocus
                    className="font-mono"
                  />
                );
              })()}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditBarcodePatient(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingStatus}>Save Barcode</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Single Unified Status & Timestamps Modal (Editable Unlimited Times) */}
      <Dialog open={statusModalPatient !== null} onOpenChange={(o) => !o && setStatusModalPatient(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Update Sample Status &amp; NABL Timestamps</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveStatusAndTimestamps} className="space-y-4">
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-xs space-y-0.5">
              <p className="font-bold text-foreground text-sm">{statusModalPatient?.name}</p>
              <p className="font-mono text-muted-foreground">
                PID: {statusModalPatient?.custom_id || statusModalPatient?.customId} &bull; Registered:{" "}
                {formatShortNablTime(statusModalPatient?.created_at || statusModalPatient?.createdAt)}
              </p>
            </div>

            {/* Status Selection Pills */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                Sample Accession Status
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: "PENDING", label: "Pending Collection" },
                    { key: "COLLECTED", label: "Collected" },
                    { key: "RECEIVED", label: "Received in Lab" },
                    { key: "REJECTED", label: "Rejected" },
                  ] as { key: AccessionStatus; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setModalStatus(opt.key);
                      if (opt.key === "PENDING") {
                        setModalCollectedTime("");
                        setModalReceivedTime("");
                      } else if (opt.key === "COLLECTED") {
                        if (!modalCollectedTime) {
                          setModalCollectedTime(toDatetimeLocalValue(new Date().toISOString()));
                        }
                        setModalReceivedTime("");
                      } else if (opt.key === "RECEIVED") {
                        if (!modalCollectedTime) {
                          setModalCollectedTime(
                            toDatetimeLocalValue(statusModalPatient?.created_at || new Date().toISOString())
                          );
                        }
                        if (!modalReceivedTime) {
                          setModalReceivedTime(toDatetimeLocalValue(new Date().toISOString()));
                        }
                      }
                    }}
                    className={`h-9 px-3 rounded-lg border text-xs font-bold text-left transition-colors cursor-pointer ${
                      modalStatus === opt.key
                        ? opt.key === "REJECTED"
                          ? "bg-red-600 text-white border-red-600"
                          : "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border hover:bg-muted/60"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Collected & Received Editable Times */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">Collected Time</label>
                  <button
                    type="button"
                    onClick={() => setModalCollectedTime(toDatetimeLocalValue(new Date().toISOString()))}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Now
                  </button>
                </div>
                <input
                  type="datetime-local"
                  value={modalCollectedTime}
                  onChange={(e) => setModalCollectedTime(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-md border border-border bg-background text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">Received Time</label>
                  <button
                    type="button"
                    onClick={() => setModalReceivedTime(toDatetimeLocalValue(new Date().toISOString()))}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Now
                  </button>
                </div>
                <input
                  type="datetime-local"
                  value={modalReceivedTime}
                  onChange={(e) => setModalReceivedTime(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-md border border-border bg-background text-xs font-mono"
                />
              </div>
            </div>

            {/* Rejection Reason (when Rejected selected) */}
            {modalStatus === "REJECTED" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-red-600 block">NABL Rejection Reason</label>
                <select
                  value={modalRejectReason}
                  onChange={(e) => setModalRejectReason(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-red-300 bg-background text-xs font-medium"
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Optional Audit Note (NABL ISO 15189 chain-of-custody trace) */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground block">
                Audit Note <span className="text-muted-foreground font-normal">(optional reason for adjustment)</span>
              </label>
              <Input
                value={modalAuditNote}
                onChange={(e) => setModalAuditNote(e.target.value)}
                placeholder="e.g. Corrected draw time per phlebotomy log"
                maxLength={300}
                className="h-9 text-xs"
              />
            </div>

            {/* Recent NABL Audit Trail */}
            {Array.isArray(statusModalPatient?.meta?.sample_audit_log) &&
              statusModalPatient.meta.sample_audit_log.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/25 p-2.5 space-y-1.5">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    Recent Chain-of-Custody Audit Log
                  </p>
                  <div className="space-y-1 max-h-24 overflow-y-auto text-[11px]">
                    {statusModalPatient.meta.sample_audit_log.slice(0, 3).map((entry: any, idx: number) => (
                      <div key={idx} className="flex items-start justify-between gap-2 text-muted-foreground">
                        <span className="truncate">
                          <strong className="text-foreground">{entry.changed_by || "Staff"}</strong>:{" "}
                          {entry.from_status} &rarr; <strong className="text-foreground">{entry.to_status}</strong>
                          {entry.note ? ` (${entry.note})` : ""}
                        </span>
                        <span className="font-mono text-[10px] shrink-0">
                          {formatShortNablTime(entry.changed_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStatusModalPatient(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingStatus}>
                {savingStatus ? "Saving..." : "Save Status & Time"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
