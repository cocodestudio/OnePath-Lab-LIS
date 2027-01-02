"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import Search from "@icons-d2/react/icons/magnifier-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import Copy from "@icons-d2/react/icons/copy-linear";
import Check from "@icons-d2/react/icons/check-linear";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronsLeft from "@icons-d2/react/icons/double-alt-arrow-left-linear";
import ChevronsRight from "@icons-d2/react/icons/double-alt-arrow-right-linear";
import User from "@icons-d2/react/icons/user-linear";
import Barcode from "@icons-d2/react/icons/barcode-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import X from "@icons-d2/react/icons/close-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import SlidersHorizontal from "@icons-d2/react/icons/tuning-2-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import CheckCheck from "@icons-d2/react/icons/check-read-linear";
import Plus from "@icons-d2/react/icons/add-linear";
import TestTube2 from "@icons-d2/react/vadivam/icons/test-tube";
import Send from "@icons-d2/react/icons/send-square-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import Activity from "@icons-d2/react/vadivam/icons/activity";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { isReadOnlyUser } from "@/lib/rbac-modules";
import { getTodayStr, getRecordLocalDate } from "@/lib/date-utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { BarcodeSVG } from "@/components/barcode-svg";
import {
  normalizeReportSettings,
  generateUniqueSequentialBarcode,
  requestAtomicSequentialBarcodes,
  resolveSeriesForVialType,
  generateSequentialBarcodesForTubes,
  type ReportLayoutSettings,
} from "@/lib/report-settings";
import {
  printThermalBarcodeLabels,
  THERMAL_LABEL_PRESETS,
  getSavedThermalLabelPreset,
  saveThermalLabelPreset,
  type ThermalLabelPresetId,
  type PrintableBarcodeLabel,
} from "@/lib/print-barcode";

interface TubeConfigItem {
  tubeType: string;
  capColor: string;
  capName: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  title: string;
  specimenType: string;
  additive: string;
  department: string;
}

const TUBE_CONFIG: Record<string, TubeConfigItem> = {
  EDTA: {
    tubeType: "EDTA",
    capColor: "#8b5cf6",
    capName: "Lavender / Purple Top",
    badgeBg: "bg-purple-500/10",
    badgeBorder: "border-purple-500/30",
    badgeText: "text-purple-600 dark:text-purple-400",
    title: "EDTA Vacutainer",
    specimenType: "Whole Blood (EDTA)",
    additive: "K2/K3 EDTA Anticoagulant",
    department: "Hematology (CBC, ESR, HbA1c, Blood Group)",
  },
  SST: {
    tubeType: "SST",
    capColor: "#f59e0b",
    capName: "Gold / Red Top",
    badgeBg: "bg-amber-500/10",
    badgeBorder: "border-amber-500/30",
    badgeText: "text-amber-600 dark:text-amber-400",
    title: "SST / Plain Serum Vacutainer",
    specimenType: "Serum (Clotted Blood)",
    additive: "Clot Activator & Gel Separator",
    department: "Biochemistry & Serology (LFT, KFT, Lipids)",
  },
  FLUORIDE: {
    tubeType: "FLUORIDE",
    capColor: "#64748b",
    capName: "Grey Top",
    badgeBg: "bg-slate-500/10",
    badgeBorder: "border-slate-500/30",
    badgeText: "text-slate-600 dark:text-slate-400",
    title: "Sodium Fluoride Vacutainer",
    specimenType: "Fluoride Plasma / Blood",
    additive: "Sodium Fluoride + Pot. Oxalate",
    department: "Glucose / Sugar (FBS, PPBS, GTT)",
  },
  CITRATE: {
    tubeType: "CITRATE",
    capColor: "#0284c7",
    capName: "Light Blue Top",
    badgeBg: "bg-sky-500/10",
    badgeBorder: "border-sky-500/30",
    badgeText: "text-sky-600 dark:text-sky-400",
    title: "Sodium Citrate 3.2% Vacutainer",
    specimenType: "Citrated Plasma",
    additive: "Buffered Sodium Citrate 1:9",
    department: "Coagulation Studies (PT/INR, APTT)",
  },
  URINE: {
    tubeType: "URINE",
    capColor: "#eab308",
    capName: "Yellow Container",
    badgeBg: "bg-yellow-500/10",
    badgeBorder: "border-yellow-500/30",
    badgeText: "text-yellow-600 dark:text-yellow-400",
    title: "Sterile Urine Container",
    specimenType: "Clean Catch Spot Urine",
    additive: "Sterile Preservative-Free",
    department: "Clinical Pathology (Routine & Microscopy)",
  },
  STOOL: {
    tubeType: "STOOL",
    capColor: "#92400e",
    capName: "Brown Container",
    badgeBg: "bg-orange-500/10",
    badgeBorder: "border-orange-500/30",
    badgeText: "text-orange-700 dark:text-orange-400",
    title: "Stool Specimen Container",
    specimenType: "Stool Specimen",
    additive: "Sterile Container",
    department: "Parasitology & Occult Blood",
  },
};

function detectTubesForReport(report: any): string[] {
  const detected = new Set<string>();
  const p = report.patient || {};
  let meta = p.meta || {};
  if (typeof meta === "string") {
    try { meta = JSON.parse(meta); } catch { }
  }
  let vb = meta.vial_barcodes || {};
  if (typeof vb === "string") {
    try { vb = JSON.parse(vb); } catch { }
  }
  if (vb && typeof vb === "object") {
    Object.keys(vb).forEach((k) => {
      const up = k.toUpperCase();
      if (TUBE_CONFIG[up]) detected.add(up);
    });
  }

  // Scan tests
  const tests = report.results?.map((r: any) => r.test?.name?.toLowerCase() || "").filter(Boolean) || [];
  tests.forEach((tName: string) => {
    if (tName.includes("cbc") || tName.includes("esr") || tName.includes("hba1c") || tName.includes("hemoglobin") || tName.includes("blood group") || tName.includes("malar")) {
      detected.add("EDTA");
    }
    if (tName.includes("lft") || tName.includes("kft") || tName.includes("rft") || tName.includes("lipid") || tName.includes("bilirubin") || tName.includes("thyroid") || tName.includes("tsh") || tName.includes("vitamin") || tName.includes("crp") || tName.includes("calcium") || tName.includes("uric") || tName.includes("widal") || tName.includes("dengue") || tName.includes("hiv") || tName.includes("hbsag") || tName.includes("electrolyte")) {
      detected.add("SST");
    }
    if (tName.includes("sugar") || tName.includes("glucose") || tName.includes("fbs") || tName.includes("ppbs") || tName.includes("gtt")) {
      detected.add("FLUORIDE");
    }
    if (tName.includes("pt") || tName.includes("inr") || tName.includes("aptt") || tName.includes("coag") || tName.includes("dimer")) {
      detected.add("CITRATE");
    }
    if (tName.includes("urine") || tName.includes("upt") || tName.includes("microalbumin")) {
      detected.add("URINE");
    }
    if (tName.includes("stool") || tName.includes("occult")) {
      detected.add("STOOL");
    }
  });

  if (detected.size === 0) {
    detected.add("EDTA");
    detected.add("SST");
  }

  return Array.from(detected);
}

function getReportDistinctTestNames(report: any): string[] {
  if (!report) return [];

  const testNames = new Set<string>();

  // 1. Pre-formatted tests string
  if (typeof report.tests === "string" && report.tests.trim()) {
    report.tests.split(",").forEach((t: string) => {
      const clean = t.trim();
      if (clean) testNames.add(clean);
    });
  }

  // 2. Pre-formatted tests array
  if (Array.isArray(report.tests) && report.tests.length > 0) {
    report.tests.forEach((t: any) => {
      const name = typeof t === "string" ? t.trim() : (t?.name || "").trim();
      if (name) testNames.add(name);
    });
  }

  // 3. Extract top-level root tests from results (never leaf parameters)
  if (Array.isArray(report.results) && report.results.length > 0) {
    report.results.forEach((r: any) => {
      const t = r?.test;
      if (!t) return;
      const rootTest = t.parent?.parent ? t.parent.parent : (t.parent ? t.parent : t);
      const testName = (rootTest?.name || t?.name || "").trim();
      if (testName) {
        testNames.add(testName);
      }
    });
  }

  // 4. Fallback from patient metadata
  const p = report.patient || {};
  let pMeta = p.meta || {};
  if (typeof pMeta === "string") {
    try { pMeta = JSON.parse(pMeta); } catch { }
  }
  if (testNames.size === 0 && typeof pMeta?.tests === "string") {
    pMeta.tests.split(",").forEach((t: string) => {
      const clean = t.trim();
      if (clean) testNames.add(clean);
    });
  }

  return Array.from(testNames);
}

export default function TodaySamplesPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<"ALL" | "REGISTERED" | "COLLECTED" | "TRANSIT" | "READY" | "PAID" | "DUE">("ALL");
  const [copiedBarcode, setCopiedBarcode] = useState<string | null>(null);

  // Status & Barcoding Modal State
  const [statusModalReport, setStatusModalReport] = useState<any | null>(null);
  const [modalStage, setModalStage] = useState<"REGISTERED" | "COLLECTED" | "IN_TRANSIT">("REGISTERED");
  const [activeTubeTypes, setActiveTubeTypes] = useState<string[]>([]);
  const [tubeBarcodeInputs, setTubeBarcodeInputs] = useState<Record<string, string>>({});
  const [savingStatusModal, setSavingStatusModal] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [currentUserRole, setCurrentUserRole] = useState<string>("");
  const isReadOnly = useMemo(() => isReadOnlyUser(getStoredUser()), [currentUserRole, statusModalReport]);
  const [currentLabId, setCurrentLabId] = useState<string | number>("default");
  const [labInfo, setLabInfo] = useState<any>(null);
  const [reportSettings, setReportSettings] = useState<ReportLayoutSettings | null>(null);
  const [thermalLabelPreset, setThermalLabelPreset] = useState<ThermalLabelPresetId>(() => getSavedThermalLabelPreset());

  const isDateToday = (dateStr?: string | number | null) => {
    if (!dateStr) return false;
    try {
      const today = getTodayStr();
      const str = String(dateStr).trim();
      if (str.startsWith(today)) return true;
      const recDate = getRecordLocalDate(str);
      return recDate === today;
    } catch {
      return false;
    }
  };

  const isReportFromToday = (r: any) => {
    if (!r) return false;
    const p = r?.patient || {};
    const meta = (p && typeof p.meta === "object" && p.meta !== null) ? p.meta : {};
    const repMeta = (r && typeof r.meta === "object" && r.meta !== null) ? r.meta : {};

    const rawDates = [
      r?.createdAt,
      r?.created_at,
      p?.createdAt,
      p?.created_at,
      meta?.collectedTime,
      meta?.collected_time,
      meta?.registeredAt,
      meta?.registered_at,
      repMeta?.collectedTime,
      repMeta?.collected_time,
    ].filter(Boolean);

    if (rawDates.length === 0) return true;
    return rawDates.some((dateVal) => isDateToday(String(dateVal)));
  };

  const isReportPermittedForRole = (r: any, role: string, user: any) => {
    if (!r) return false;
    const normalizedRole = String(role || user?.role || "").toUpperCase();
    if (!user) return true;

    // For ADMIN / SUPER_ADMIN / OWNER / STAFF: everything is permitted
    if (["ADMIN", "SUPER_ADMIN", "OWNER", "STAFF"].includes(normalizedRole)) return true;

    const p = r?.patient || {};
    const meta = (p && typeof p.meta === "object" && p.meta !== null) ? p.meta : {};
    const repMeta = (r && typeof r.meta === "object" && r.meta !== null) ? r.meta : {};
    const userIdStr = String(user?.id || user?.user_id || "");

    const creatorRole = String(
      repMeta?.created_by_role ||
      repMeta?.createdByRole ||
      meta?.created_by_role ||
      meta?.createdByRole ||
      r?.creator?.role ||
      p?.creator?.role ||
      ""
    ).toUpperCase();

    const isReceptionistEntry = Boolean(
      creatorRole === "RECEPTIONIST" ||
      String(r?.creator?.role || "").toUpperCase() === "RECEPTIONIST" ||
      String(p?.creator?.role || "").toUpperCase() === "RECEPTIONIST"
    );

    const isCCEntry = Boolean(
      creatorRole === "COLLECTION_CENTER" ||
      creatorRole === "COLLECTION_CENTRE" ||
      String(r?.creator?.role || "").toUpperCase() === "COLLECTION_CENTER" ||
      String(r?.creator?.role || "").toUpperCase() === "COLLECTION_CENTRE" ||
      String(p?.creator?.role || "").toUpperCase() === "COLLECTION_CENTER" ||
      String(p?.creator?.role || "").toUpperCase() === "COLLECTION_CENTRE" ||
      meta?.collection_center_id ||
      meta?.collectionCenterId ||
      repMeta?.collection_center_id ||
      repMeta?.collectionCenterId
    );

    const isB2BEntry = Boolean(
      !isReceptionistEntry &&
      !isCCEntry &&
      (
        creatorRole === "B2B" ||
        String(r?.creator?.role || "").toUpperCase() === "B2B" ||
        String(p?.creator?.role || "").toUpperCase() === "B2B" ||
        meta?.b2b_user_id ||
        meta?.b2bUserId ||
        repMeta?.b2b_user_id ||
        repMeta?.b2bUserId
      )
    );

    // 1. B2B role: Must ONLY see their own B2B samples (strictly isolated)
    if (normalizedRole === "B2B") {
      if (isCCEntry || isReceptionistEntry) return false;
      const b2bId = String(meta?.b2b_user_id || meta?.b2bUserId || repMeta?.b2b_user_id || repMeta?.b2bUserId || "");
      const createdBy = String(r?.createdById || r?.created_by_id || p?.createdById || p?.created_by_id || repMeta?.created_by_id || repMeta?.createdById || meta?.created_by_id || meta?.createdById || "");
      return Boolean(userIdStr && (b2bId === userIdStr || createdBy === userIdStr));
    }

    // 2. RECEPTIONIST role: Can see regular lab entries & CC entries, but NEVER B2B
    if (normalizedRole === "RECEPTIONIST") {
      if (isB2BEntry) return false;
      return true;
    }

    // 3. COLLECTION CENTER role: Can see own CC entries + Receptionist entries, but NEVER B2B
    if (normalizedRole === "COLLECTION_CENTER" || normalizedRole === "COLLECTION_CENTRE") {
      if (isB2BEntry) return false;
      if (isReceptionistEntry) return true;

      // Check if belongs to this CC
      const reportCreatedById = String(r?.createdById || r?.created_by_id || repMeta?.createdById || repMeta?.created_by_id || "");
      const patientCreatedById = String(p?.createdById || p?.created_by_id || meta?.createdById || meta?.created_by_id || "");
      if (userIdStr && (reportCreatedById === userIdStr || patientCreatedById === userIdStr)) return true;

      const reportCcId = String(repMeta?.collectionCenterId || repMeta?.collection_center_id || "");
      const patientCcId = String(meta?.collectionCenterId || meta?.collection_center_id || "");
      if (userIdStr && (reportCcId === userIdStr || patientCcId === userIdStr)) return true;

      const centerCode = (user?.center_code || user?.centerCode || "").toLowerCase().trim();
      const repCenterCode = String(repMeta?.centerCode || repMeta?.center_code || "").toLowerCase().trim();
      const patCenterCode = String(meta?.centerCode || meta?.center_code || "").toLowerCase().trim();
      const collectedAt = String(p?.collectedAt || p?.collected_at || meta?.collectedAt || meta?.collected_at || "").toLowerCase();

      if (centerCode && (centerCode === repCenterCode || centerCode === patCenterCode || collectedAt.includes(centerCode))) return true;

      const userName = (user?.name || "").toLowerCase().trim();
      const centerLabName = (user?.lab_name || user?.labName || "").toLowerCase().trim();
      if (userName && collectedAt.includes(userName)) return true;
      if (centerLabName && !["onepath laboratory", "onepath lab", "main lab", "my laboratory"].includes(centerLabName) && collectedAt.includes(centerLabName)) return true;

      return false;
    }

    return true;
  };

  useEffect(() => {
    let parsedUser: any = null;
    try {
      const uStr = localStorage.getItem("lis_user");
      if (uStr) {
        parsedUser = JSON.parse(uStr);
        setCurrentUserRole(parsedUser.role || "");
        if (parsedUser.lab_id || parsedUser.labId) {
          setCurrentLabId(parsedUser.lab_id || parsedUser.labId);
        }
      }
      const cachedSettingsRaw = localStorage.getItem("lis_cached_report_settings");
      if (cachedSettingsRaw) {
        try {
          setReportSettings(normalizeReportSettings(JSON.parse(cachedSettingsRaw)));
        } catch { }
      }
      const cached = localStorage.getItem("lis_cached_today_samples");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const todayOnly = parsed
            .filter(isReportFromToday)
            .filter((r) => isReportPermittedForRole(r, parsedUser?.role || "", parsedUser));
          todayOnly.sort((a: any, b: any) => {
            const timeA = new Date(a.createdAt || a.created_at || 0).getTime();
            const timeB = new Date(b.createdAt || b.created_at || 0).getTime();
            return timeB - timeA;
          });
          if (todayOnly.length > 0) {
            setReports(todayOnly);
            setLoading(false);
          }
        }
      }
    } catch (e) { }

    loadData(false, parsedUser);

    const handleCacheInvalidated = () => {
      loadData(false);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadData(false);
      }
    };
    const handleSettingsUpdated = () => {
      try {
        const cachedSettingsRaw = localStorage.getItem("lis_cached_report_settings");
        if (cachedSettingsRaw) {
          setReportSettings(normalizeReportSettings(JSON.parse(cachedSettingsRaw)));
        }
      } catch { }
      loadData(true);
    };
    window.addEventListener("lis_cache_invalidated", handleCacheInvalidated);
    window.addEventListener("lis_settings_updated", handleSettingsUpdated);
    window.addEventListener("storage", handleCacheInvalidated);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("lis_cache_invalidated", handleCacheInvalidated);
      window.removeEventListener("lis_settings_updated", handleSettingsUpdated);
      window.removeEventListener("storage", handleCacheInvalidated);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const loadData = async (forceRefresh?: boolean | any, userOverride?: any) => {
    const isForce = forceRefresh === true;
    try {
      if (isForce || reports.length === 0) {
        setLoading(true);
      }
      let activeUser = userOverride;
      if (!activeUser && typeof window !== "undefined") {
        try {
          const uStr = localStorage.getItem("lis_user");
          if (uStr) activeUser = JSON.parse(uStr);
        } catch { }
      }

      const [reportsOutcome, labOutcome] = await Promise.allSettled([
        fetchFromLaravel("/reports?today=true&limit=100", { skipCache: isForce }),
        fetchFromLaravel("/lab", isForce ? { skipCache: true } : { cacheTtlMs: 300000 }),
      ]);

      if (labOutcome.status === "fulfilled" && labOutcome.value) {
        const labData = labOutcome.value;
        setLabInfo(labData);
        if (labData.id || activeUser?.lab_id || activeUser?.labId) {
          setCurrentLabId(labData.id || activeUser?.lab_id || activeUser?.labId);
        }
        const rawLabSettings = labData.report_settings || labData.reportSettings;
        if (rawLabSettings) {
          const normalized = normalizeReportSettings(rawLabSettings);
          setReportSettings(normalized);
          try {
            localStorage.setItem("lis_cached_report_settings", JSON.stringify(rawLabSettings));
          } catch { }
        }
      }

      const res = reportsOutcome.status === "fulfilled" ? reportsOutcome.value : [];
      const repList = Array.isArray(res) ? res : (res?.data || []);

      // Strictly show only today's samples on the Today Samples page and filter out admin portal entries for Collection Center
      const finalReports = repList
        .filter(isReportFromToday)
        .filter((r: any) => isReportPermittedForRole(r, activeUser?.role || currentUserRole, activeUser));
      finalReports.sort((a: any, b: any) => {
        const timeA = new Date(a.createdAt || a.created_at || 0).getTime();
        const timeB = new Date(b.createdAt || b.created_at || 0).getTime();
        return timeB - timeA;
      });
      setReports(finalReports);
      try {
        localStorage.setItem("lis_cached_today_samples", JSON.stringify(finalReports));
      } catch { }
    } catch (err) {
      console.error("Error loading today's samples:", err);
    } finally {
      setLoading(false);
    }
  };

  const copyBarcode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedBarcode(code);
    setTimeout(() => setCopiedBarcode(null), 2000);
  };

  // Helper functions for statuses
  const isReportRejected = (r: any) =>
    r.status === "REJECTED" ||
    r.meta?.sample_status === "REJECTED" ||
    r.patient?.meta?.sample_status === "REJECTED";

  const isReportApproved = (r: any) =>
    !isReportRejected(r) &&
    (r.status === "APPROVED" || r.status === "FINAL" || r.status === "COMPLETED" || r.status === "READY");

  const isReportTransit = (r: any) =>
    !isReportRejected(r) &&
    !isReportApproved(r) &&
    (r.status === "IN_TRANSIT" || r.status === "PROCESSING");

  const isReportCollected = (r: any) =>
    !isReportRejected(r) &&
    !isReportApproved(r) &&
    !isReportTransit(r) &&
    (r.status === "COLLECTED" || r.meta?.sample_status === "COLLECTED" || r.patient?.meta?.sample_status === "COLLECTED");

  const isReportRegistered = (r: any) =>
    !isReportRejected(r) &&
    !isReportApproved(r) &&
    !isReportTransit(r) &&
    !isReportCollected(r);

  const resolveCollectionTimeDisplay = (item: any): string => {
    const rawCol =
      item?.collected_at_time ||
      item?.collectedAtTime ||
      item?.meta?.collected_at_time ||
      item?.meta?.collectedAtTime ||
      item?.patient?.meta?.collected_at_time ||
      item?.patient?.meta?.collectedAtTime ||
      item?.meta?.collection_date_time ||
      item?.meta?.collectionDateTime ||
      item?.patient?.meta?.collection_date_time ||
      item?.patient?.meta?.collectionDateTime ||
      item?.created_at ||
      item?.createdAt;
    if (!rawCol) return "Just now";
    const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(String(rawCol).trim())
      ? String(rawCol).trim().replace(" ", "T")
      : String(rawCol).trim();
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return "Just now";
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  };

  // Counts
  const totalCount = reports.length;
  const registeredCount = reports.filter(isReportRegistered).length;
  const collectedCount = reports.filter(isReportCollected).length;
  const transitCount = reports.filter(isReportTransit).length;
  const readyCount = reports.filter(isReportApproved).length;

  const paidCount = reports.filter((r) => {
    const isB2B = currentUserRole === "B2B";
    const b2bPrice = r.b2b_price !== undefined ? Number(r.b2b_price) : (r.b2bPrice !== undefined ? Number(r.b2bPrice) : null);
    if (isB2B && b2bPrice !== null) {
      return r.is_b2b_paid || r.isB2bPaid || (Number(r.bill?.paid_amount || 0) >= b2bPrice && b2bPrice > 0);
    }
    const total = Number(r.bill?.total || r.bill?.totalAmount || 0);
    const paid = Number(r.bill?.paid_amount || r.bill?.paidAmount || 0);
    return total > 0 && paid >= total;
  }).length;
  const dueCount = Math.max(0, totalCount - paidCount);

  // Filtered samples (Optimized for instant multi-field search)
  const filteredSamples = useMemo(() => {
    const query = search.trim().toLowerCase();

    return reports.filter((r) => {
      if (query) {
        const p = r.patient || {};
        const pName = (p.name || "").toLowerCase();
        const phone = (p.phone || "").toLowerCase();
        const id = (r.custom_id || r.customId || "").toLowerCase();
        const pid = (p.custom_id || p.customId || "").toLowerCase();
        const tests = (r.tests || (Array.isArray(r.results) ? r.results.map((res: any) => res.test?.name).join(" ") : "")).toLowerCase();
        const doc = (p.ref_doctor || p.refDoctor || "").toLowerCase();
        const coll = (p.collected_at || p.collectedAt || "").toLowerCase();

        let metaVials = "";
        try {
          const m = typeof p.meta === "string" ? JSON.parse(p.meta) : (p.meta || {});
          const vb = typeof m.vial_barcodes === "string" ? JSON.parse(m.vial_barcodes) : (m.vial_barcodes || {});
          metaVials = Object.values(vb).join(" ").toLowerCase();
        } catch { }

        const matchesSearch =
          pName.includes(query) ||
          phone.includes(query) ||
          id.includes(query) ||
          pid.includes(query) ||
          tests.includes(query) ||
          doc.includes(query) ||
          coll.includes(query) ||
          metaVials.includes(query);

        if (!matchesSearch) return false;
      }

      const isB2B = currentUserRole === "B2B";
      const b2bPrice = r.b2b_price !== undefined ? Number(r.b2b_price) : (r.b2bPrice !== undefined ? Number(r.b2bPrice) : null);
      const isPaid = (isB2B && b2bPrice !== null)
        ? Boolean(r.is_b2b_paid || r.isB2bPaid || (Number(r.bill?.paid_amount || 0) >= b2bPrice && b2bPrice > 0))
        : Boolean(Number(r.bill?.total || 0) > 0 && Number(r.bill?.paid_amount || 0) >= Number(r.bill?.total || 0));

      if (stageFilter === "REGISTERED") return isReportRegistered(r);
      if (stageFilter === "COLLECTED") return isReportCollected(r);
      if (stageFilter === "TRANSIT") return isReportTransit(r);
      if (stageFilter === "READY") return isReportApproved(r);
      if (stageFilter === "PAID") return isPaid;
      if (stageFilter === "DUE") return !isPaid;
      return true;
    });
  }, [reports, search, stageFilter, currentUserRole]);

  // Reset to first page whenever search query or stage filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, stageFilter]);

  // Safe pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredSamples.length / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedSamples = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredSamples.slice(start, start + pageSize);
  }, [filteredSamples, safeCurrentPage, pageSize]);

  // Open the Status & Barcoding Window
  const handleOpenStatusModal = (rep: any) => {
    setStatusModalReport(rep);
    const p = rep.patient || {};
    let meta = p.meta || {};
    if (typeof meta === "string") {
      try { meta = JSON.parse(meta); } catch { }
    }
    let vb = meta.vial_barcodes || {};
    if (typeof vb === "string") {
      try { vb = JSON.parse(vb); } catch { }
    }

    const repStatus = String(rep.status || "").toUpperCase();
    const sampleStatus = String(meta?.sample_status || "").toUpperCase();
    let currentStage: "REGISTERED" | "COLLECTED" | "IN_TRANSIT" = "REGISTERED";
    if (repStatus === "IN_TRANSIT" || repStatus === "PROCESSING") {
      currentStage = "IN_TRANSIT";
    } else if (sampleStatus === "COLLECTED" || repStatus === "COLLECTED") {
      currentStage = "COLLECTED";
    } else {
      currentStage = "REGISTERED";
    }
    setModalStage(currentStage);

    const tubes = detectTubesForReport(rep);
    setActiveTubeTypes(tubes);

    const barcodeMap: Record<string, string> = {};
    tubes.forEach((t) => {
      barcodeMap[t] = String(vb[t] || vb[t.toLowerCase()] || "");
    });

    const singleVial = String(p.vial_barcode || p.vialBarcode || meta.vial_barcode || "").trim();
    if (singleVial && tubes.length > 0 && !Object.values(barcodeMap).some(Boolean)) {
      barcodeMap[tubes[0]] = singleVial.split(",")[0].trim();
    }

    setTubeBarcodeInputs(barcodeMap);
  };

  const resolveEffectiveReportSettings = (): Partial<ReportLayoutSettings> => {
    const directRs = reportSettings || labInfo?.report_settings || labInfo?.reportSettings;
    if (directRs && (directRs.barcodeSeries || directRs.barcode_series || directRs.vialBarcodeSeries || directRs.vial_barcode_series)) {
      return directRs;
    }
    if (typeof window !== "undefined") {
      try {
        const cachedRaw = localStorage.getItem("lis_cached_report_settings");
        if (cachedRaw) return normalizeReportSettings(JSON.parse(cachedRaw));
      } catch { }
    }
    return directRs || {};
  };

  const resolveConfiguredBarcodeSeries = (tubeType?: string): string => {
    return resolveSeriesForVialType(resolveEffectiveReportSettings(), tubeType);
  };

  const collectKnownBarcodes = (extraInputs?: Record<string, string>): string[] => {
    const known: string[] = [];
    reports.forEach((r) => {
      const p = r?.patient || {};
      const single = p.vial_barcode || p.vialBarcode || p.meta?.vial_barcode || r?.meta?.vial_barcode;
      if (single) known.push(String(single));
      let vb = p.meta?.vial_barcodes || r?.meta?.vial_barcodes;
      if (typeof vb === "string") {
        try { vb = JSON.parse(vb); } catch { }
      }
      if (vb && typeof vb === "object") {
        Object.values(vb).forEach((val) => {
          if (val) known.push(String(val));
        });
      }
    });
    const currentInputs = extraInputs || tubeBarcodeInputs;
    Object.values(currentInputs).forEach((val) => {
      if (val && String(val).trim()) known.push(String(val).trim());
    });
    return known;
  };

  const findDuplicateBarcodeMatch = (candidateCode: string, activeTubeKey: string): string | null => {
    const clean = candidateCode.trim().toLowerCase();
    if (!clean) return null;

    for (const [otherKey, val] of Object.entries(tubeBarcodeInputs)) {
      if (otherKey === activeTubeKey) continue;
      if (String(val || "").trim().toLowerCase() === clean) {
        return `Same barcode entered for ${otherKey} tube on this sample`;
      }
    }

    for (const r of reports) {
      if (statusModalReport?.id && r?.id === statusModalReport.id) continue;
      const p = r?.patient || {};
      const tokens: string[] = [];
      const single = p.vial_barcode || p.vialBarcode || p.meta?.vial_barcode || r?.meta?.vial_barcode;
      if (single) {
        String(single).split(",").forEach((t) => tokens.push(t.trim().toLowerCase()));
      }
      let vb = p.meta?.vial_barcodes || r?.meta?.vial_barcodes;
      if (typeof vb === "string") {
        try { vb = JSON.parse(vb); } catch { }
      }
      if (vb && typeof vb === "object") {
        Object.values(vb).forEach((val) => {
          if (val) tokens.push(String(val).trim().toLowerCase());
        });
      }
      if (tokens.includes(clean)) {
        const ownerLabel = p.name || r?.customId || "another patient sample";
        return `Already used on ${ownerLabel} — verify pre-printed sticker before saving`;
      }
    }
    return null;
  };

  const handleAutoGenerateTubeBarcode = async (tubeType: string) => {
    const configuredSeries = resolveConfiguredBarcodeSeries(tubeType);
    const knownBarcodes = collectKnownBarcodes(tubeBarcodeInputs);
    const { barcodes } = await requestAtomicSequentialBarcodes(
      1,
      configuredSeries,
      currentLabId,
      knownBarcodes,
      tubeType
    );
    const generated =
      barcodes[0] || generateUniqueSequentialBarcode(configuredSeries, currentLabId, knownBarcodes, tubeType);
    setTubeBarcodeInputs((prev) => ({ ...prev, [tubeType]: generated }));
  };

  const handleAutoFillAllBarcodes = async () => {
    const effectiveRs = resolveEffectiveReportSettings();
    const updated = { ...tubeBarcodeInputs };
    const knownBarcodes = collectKnownBarcodes(updated);
    const emptyTubes = activeTubeTypes.filter((tubeKey) => !updated[tubeKey] || !updated[tubeKey].trim());

    if (emptyTubes.length === 0) {
      toast.success("Already Filled", "All active vacutainer tubes already have barcodes assigned.");
      return;
    }

    const generatedMap = await generateSequentialBarcodesForTubes(
      emptyTubes,
      effectiveRs,
      currentLabId,
      knownBarcodes
    );

    emptyTubes.forEach((tubeKey) => {
      const fallbackSeries = resolveSeriesForVialType(effectiveRs, tubeKey);
      const nextCode =
        generatedMap[tubeKey] || generateUniqueSequentialBarcode(fallbackSeries, currentLabId, knownBarcodes, tubeKey);
      updated[tubeKey] = nextCode;
      knownBarcodes.push(nextCode);
    });
    setTubeBarcodeInputs(updated);
    toast.success(
      "Barcodes Generated",
      "Generated unique sequential barcodes using each vial's configured lab series."
    );
  };

  const buildPrintableLabel = (tubeKey: string, code: string): PrintableBarcodeLabel => {
    const p = statusModalReport?.patient || {};
    const tube = TUBE_CONFIG[tubeKey];
    return {
      code: code.trim(),
      tubeType: tubeKey,
      specimenType: tube?.specimenType || "Lab Specimen",
      patientName: p.name || "Patient",
      patientAge: p.age,
      patientGender: p.gender,
      patientId: p.custom_id || p.customId || statusModalReport?.custom_id || "",
      labName: labInfo?.name || "OnePath Lab",
    };
  };

  const handleThermalPresetChange = (val: ThermalLabelPresetId) => {
    setThermalLabelPreset(val);
    saveThermalLabelPreset(val);
  };

  const handlePrintSingleTubeBarcode = (tubeKey: string, code: string) => {
    const clean = (code || "").trim();
    if (!clean) {
      toast.error("No Barcode", `Generate or scan a barcode for ${tubeKey} before printing.`);
      return;
    }
    printThermalBarcodeLabels({
      labels: [buildPrintableLabel(tubeKey, clean)],
      thermalPreset: thermalLabelPreset,
      sheetTitle: `${tubeKey}_${clean}_Sticker`,
    });
  };

  const handlePrintAllTubeBarcodes = () => {
    const labels: PrintableBarcodeLabel[] = [];
    activeTubeTypes.forEach((tubeKey) => {
      const code = (tubeBarcodeInputs[tubeKey] || "").trim();
      if (code) {
        labels.push(buildPrintableLabel(tubeKey, code));
      }
    });
    if (labels.length === 0) {
      toast.error("No Barcodes Ready", "Auto-fill or scan at least one tube barcode before printing.");
      return;
    }
    const p = statusModalReport?.patient || {};
    printThermalBarcodeLabels({
      labels,
      thermalPreset: thermalLabelPreset,
      sheetTitle: `Barcodes_${p.custom_id || p.customId || "Patient"}`,
    });
  };

  const handleRemoveTubeType = (tubeKey: string) => {
    setActiveTubeTypes((prev) => prev.filter((t) => t !== tubeKey));
    setTubeBarcodeInputs((prev) => {
      const next = { ...prev };
      delete next[tubeKey];
      return next;
    });
  };

  const handleSaveStatusAndBarcodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalReport?.patient?.id) return;

    if (isReportApproved(statusModalReport)) {
      toast.error(
        "Status Update Locked",
        "This diagnostic report has already been approved and verified by the central laboratory. Status updates are locked."
      );
      return;
    }

    const patId = statusModalReport.patient.id;
    const repId = statusModalReport.id;

    try {
      setSavingStatusModal(true);
      const cleanedBarcodes: Record<string, string> = {};
      Object.entries(tubeBarcodeInputs).forEach(([k, v]) => {
        if (v && v.trim()) cleanedBarcodes[k] = v.trim();
      });
      const joinedBarcodeString = Object.values(cleanedBarcodes).join(",");

      // 1. Update Patient Demographics & Barcodes
      await fetchFromLaravel(`/patients/${patId}`, {
        method: "PUT",
        body: JSON.stringify({
          vial_barcode: joinedBarcodeString || null,
          vial_barcodes: cleanedBarcodes,
          meta: {
            vial_barcodes: cleanedBarcodes,
            vial_barcode: joinedBarcodeString || null,
            sample_status: modalStage,
            collected_at: "Collection Center Station",
            collected_time: new Date().toISOString(),
          },
        }),
      });

      // 2. Update Report Status if moving to COLLECTED or IN_TRANSIT
      if (modalStage !== "REGISTERED") {
        await fetchFromLaravel(`/reports/${repId}`, {
          method: "PUT",
          body: JSON.stringify({
            status: modalStage,
          }),
        }).catch(() => { });
      }

      toast.success(
        "Status & Barcodes Synchronized",
        `Sample stage set to ${modalStage} with ${Object.keys(cleanedBarcodes).length} container barcode(s) attached.`
      );

      // Refresh list
      await loadData(true);
      setStatusModalReport(null);
    } catch (err: any) {
      toast.error("Failed to update status", err.message || "An error occurred");
    } finally {
      setSavingStatusModal(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* ── Header Deck ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card border border-border p-4 sm:p-5 rounded-lg">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-sm text-[11px] font-semibold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0">
              Collection Center Intake
            </span>
            <span className="text-xs text-muted-foreground font-mono whitespace-nowrap shrink-0 tabular-nums">
              Today&apos;s Intake: {totalCount} Samples
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground truncate">
            Sample Intake &amp; Phlebotomy Log
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2 sm:line-clamp-none">
            Receive receptionist-registered patients, tag color vacutainer barcodes, and update sample collection stage.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={loading}
            className="px-3.5 py-2.5 min-h-[40px] rounded-md border border-border bg-card text-muted-foreground hover:text-foreground text-xs font-semibold hover:bg-muted transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 shrink-0 ${loading ? "animate-spin text-primary" : ""}`} />
            <span className="whitespace-nowrap">Refresh</span>
          </button>

          <Link
            href="/dashboard/patients/register"
            className="px-4 sm:px-5 py-2.5 min-h-[40px] rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">New Sample Entry</span>
          </Link>
        </div>
      </div>

      {/* ── Filter Pills & Search Row ── */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        {/* Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full custom-scrollbar no-scrollbar">
          <button
            type="button"
            onClick={() => setStageFilter("ALL")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${stageFilter === "ALL"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
          >
            All ({totalCount})
          </button>

          <button
            type="button"
            onClick={() => setStageFilter("REGISTERED")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${stageFilter === "REGISTERED"
                ? "bg-amber-500 text-white shadow-xs"
                : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
          >
            Registered ({registeredCount})
          </button>

          <button
            type="button"
            onClick={() => setStageFilter("COLLECTED")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${stageFilter === "COLLECTED"
                ? "bg-sky-500 text-white shadow-xs"
                : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
          >
            Collected ({collectedCount})
          </button>

          <button
            type="button"
            onClick={() => setStageFilter("TRANSIT")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${stageFilter === "TRANSIT"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
          >
            Central Hub ({transitCount})
          </button>

          <button
            type="button"
            onClick={() => setStageFilter("READY")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${stageFilter === "READY"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
          >
            Approved ({readyCount})
          </button>

          <button
            type="button"
            onClick={() => setStageFilter("PAID")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${stageFilter === "PAID"
                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
          >
            Paid ({paidCount})
          </button>

          <button
            type="button"
            onClick={() => setStageFilter("DUE")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${stageFilter === "DUE"
                ? "bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
          >
            Due ({dueCount})
          </button>
        </div>

        {/* Search Bar with Instant Clear */}
        <div className="relative w-full md:w-80 shrink-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, barcode, test, phone..."
            className="w-full pl-10 pr-9 py-2 rounded-xl bg-card border border-border text-xs focus:border-primary outline-none shadow-xs transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground rounded-md transition-colors cursor-pointer"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ── Samples List / Table ── */}
      <div className="rounded-2xl bg-card border border-border/80 shadow-xs overflow-hidden">
        {/* Mobile Cards View (Visible on < md) */}
        <div className="block md:hidden divide-y divide-border/60">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="p-4 space-y-3 animate-fade-in">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-32 rounded shimmer-gradient" />
                  <div className="h-5 w-24 rounded-full shimmer-gradient" />
                </div>
                <div className="h-3 w-48 rounded shimmer-gradient" />
                <div className="flex items-center gap-2">
                  <div className="h-6 w-20 rounded-full shimmer-gradient" />
                  <div className="h-6 w-16 rounded-full shimmer-gradient" />
                </div>
                <div className="h-9 w-full rounded-xl shimmer-gradient" />
              </div>
            ))
          ) : filteredSamples.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground p-4">
              <FlaskConical className="h-9 w-9 mx-auto text-muted-foreground/40 mb-2" />
              <p className="font-bold text-foreground text-sm">No samples found</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {search ? `No samples matching "${search}"` : "No intake samples available."}
              </p>
            </div>
          ) : (
            paginatedSamples.map((item: any, idx: number) => {
              const sampleBarcode = item.custom_id || item.customId || `OP-${item.id.slice(0, 8)}`;
              const p = item.patient || {};
              const testsStr = item.tests || (Array.isArray(item.results) ? item.results.map((r: any) => r.test?.name).filter(Boolean).join(", ") : "Diagnostic Test Panel");
              const isRejected = isReportRejected(item);
              const isApproved = isReportApproved(item);
              const isTransit = isReportTransit(item);
              const isCollected = isReportCollected(item);

              const isB2BUser = currentUserRole === "B2B";
              const rawB2bPrice = item.b2b_price !== undefined ? Number(item.b2b_price) : (item.b2bPrice !== undefined ? Number(item.b2bPrice) : null);
              const billTotal = Number(item.bill?.total || item.bill?.totalAmount || 0);
              const billPaid = Number(item.bill?.paid_amount || item.bill?.paidAmount || 0);
              const billDue = Math.max(0, billTotal - billPaid);
              const isPaid = billDue <= 0 && billTotal > 0;
              const isB2bCleared = Boolean(item.is_b2b_paid || item.isB2bPaid || isPaid);
              const displayB2bAmount = rawB2bPrice !== null ? rawB2bPrice : billTotal;

              const colTime = resolveCollectionTimeDisplay(item);

              return (
                <div key={item.id || idx} className="p-4 space-y-3 hover:bg-muted/30 transition-colors">
                  {/* Top: Patient & Barcode */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm text-foreground truncate">{p.name || "Patient"}</p>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                        {p.age ? <span>{p.age}y</span> : null}
                        {p.gender ? <span>· {p.gender}</span> : null}
                        {p.phone ? <span>· {p.phone}</span> : null}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono text-xs font-bold bg-muted/60 px-2 py-0.5 rounded-lg border border-border text-foreground whitespace-nowrap">
                        {sampleBarcode}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyBarcode(sampleBarcode)}
                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title="Copy Barcode"
                      >
                        {copiedBarcode === sampleBarcode ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Middle: Tests & Time */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <p className="font-medium text-foreground truncate flex-1" title={testsStr}>
                      {testsStr || "General Panel"}
                    </p>
                    <span suppressHydrationWarning className="text-muted-foreground text-[11px] whitespace-nowrap shrink-0">
                      {colTime}
                    </span>
                  </div>

                  {/* Badges: Stage & Payment */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Stage Badge */}
                    {isRejected ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap shrink-0">
                        <AlertCircle className="h-3 w-3 shrink-0" /> Sample Rejected
                      </span>
                    ) : isApproved ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="h-3 w-3 shrink-0" /> Approved
                      </span>
                    ) : isTransit ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 whitespace-nowrap shrink-0">
                        <Clock className="h-3 w-3 shrink-0" /> Central Hub
                      </span>
                    ) : isCollected ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 whitespace-nowrap shrink-0">
                        <FlaskConical className="h-3 w-3 shrink-0" /> Collected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap shrink-0">
                        <Clock className="h-3 w-3 shrink-0" /> Registered
                      </span>
                    )}

                    {/* Payment Badge */}
                    {isB2BUser ? (
                      isB2bCleared ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0 tabular-nums">
                          ₹{displayB2bAmount.toFixed(0)} Paid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 whitespace-nowrap shrink-0 tabular-nums">
                          ₹{displayB2bAmount.toFixed(0)} B2B Rate
                        </span>
                      )
                    ) : isPaid ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0 tabular-nums">
                        ₹{billTotal} PAID
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap shrink-0 tabular-nums">
                        ₹{billDue} DUE <Lock className="h-3 w-3 shrink-0" />
                      </span>
                    )}
                  </div>

                  {/* Action Button: Status / Barcodes */}
                  <button
                    type="button"
                    onClick={() => handleOpenStatusModal(item)}
                    className="w-full py-2 px-3 min-h-[40px] rounded-md border border-primary/30 bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground font-semibold text-xs transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">Status / Barcodes</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (Visible on >= md) */}
        <div className="hidden md:block table-responsive-container">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="border-b border-border/70 bg-muted/40 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                <th className="py-3.5 px-5">Vial Barcode / ID</th>
                <th className="py-3.5 px-4">Patient Demographics</th>
                <th className="py-3.5 px-4">Tests Booked</th>
                <th className="py-3.5 px-4">Collection Time</th>
                <th className="py-3.5 px-4">Processing Stage</th>
                <th className="py-3.5 px-4">Payment Clearance</th>
                <th className="py-3.5 px-5 text-right">Status &amp; Barcodes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs font-medium">
              {loading ? (
                Array.from({ length: 7 }).map((_, idx) => (
                  <tr key={idx} className="animate-fade-in">
                    <td className="py-4 px-5">
                      <div className="h-4 w-28 rounded shimmer-gradient mb-1.5" />
                      <div className="h-3 w-16 rounded shimmer-gradient" />
                    </td>
                    <td className="py-4 px-4 space-y-1">
                      <div className="h-4 w-32 rounded shimmer-gradient" />
                      <div className="h-3 w-20 rounded shimmer-gradient" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-4 w-40 rounded shimmer-gradient" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-4 w-24 rounded shimmer-gradient" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-6 w-24 rounded-full shimmer-gradient" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-6 w-16 rounded-full shimmer-gradient" />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-7 w-28 rounded-xl shimmer-gradient ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filteredSamples.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-muted-foreground">
                    <FlaskConical className="h-9 w-9 mx-auto text-muted-foreground/40 mb-2" />
                    <p className="font-bold text-foreground text-sm">No samples found</p>
                    <p className="text-xs text-muted-foreground mt-0.5 max-w-sm mx-auto">
                      {search ? `No samples matching "${search}"` : "No intake samples available."}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedSamples.map((item: any, idx: number) => {
                  const sampleBarcode = item.custom_id || item.customId || `OP-${item.id.slice(0, 8)}`;
                  const p = item.patient || {};
                  const testsStr = item.tests || (Array.isArray(item.results) ? item.results.map((r: any) => r.test?.name).filter(Boolean).join(", ") : "Diagnostic Test Panel");
                  const isRejected = isReportRejected(item);
                  const isApproved = isReportApproved(item);
                  const isTransit = isReportTransit(item);
                  const isCollected = isReportCollected(item);

                  const isB2BUser = currentUserRole === "B2B";
                  const rawB2bPrice = item.b2b_price !== undefined ? Number(item.b2b_price) : (item.b2bPrice !== undefined ? Number(item.b2bPrice) : null);
                  const billTotal = Number(item.bill?.total || item.bill?.totalAmount || 0);
                  const billPaid = Number(item.bill?.paid_amount || item.bill?.paidAmount || 0);
                  const billDue = Math.max(0, billTotal - billPaid);
                  const isPaid = billDue <= 0 && billTotal > 0;
                  const isB2bCleared = Boolean(item.is_b2b_paid || item.isB2bPaid || isPaid);
                  const displayB2bAmount = rawB2bPrice !== null ? rawB2bPrice : billTotal;

                  const colTime = resolveCollectionTimeDisplay(item);

                  return (
                    <tr key={item.id || idx} className="hover:bg-muted/30 transition-colors">
                      {/* Barcode & ID */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold bg-muted/60 px-2.5 py-1 rounded-lg border border-border text-foreground whitespace-nowrap">
                            {sampleBarcode}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyBarcode(sampleBarcode)}
                            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                            title="Copy Barcode"
                          >
                            {copiedBarcode === sampleBarcode ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Patient */}
                      <td className="py-4 px-4">
                        <p className="font-bold text-foreground">{p.name || "Patient"}</p>
                        <p className="text-[11px] text-muted-foreground whitespace-nowrap">
                          {p.age ? `${p.age}y` : ""} {p.gender ? `· ${p.gender}` : ""} {p.phone ? `· ${p.phone}` : ""}
                        </p>
                      </td>

                      {/* Tests */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-medium text-foreground truncate">{testsStr || "General Panel"}</p>
                        <span className="text-[11px] text-muted-foreground">Standard Investigation</span>
                      </td>

                      {/* Collection Time */}
                      <td suppressHydrationWarning className="py-3.5 px-4 text-muted-foreground text-[11px] whitespace-nowrap tabular-nums">
                        {colTime}
                      </td>

                      {/* Sample Stage Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isRejected ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap shrink-0">
                            <AlertCircle className="h-3 w-3 shrink-0" /> Sample Rejected
                          </span>
                        ) : isApproved ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0">
                            <CheckCircle2 className="h-3 w-3 shrink-0" /> Approved
                          </span>
                        ) : isTransit ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 whitespace-nowrap shrink-0">
                            <Clock className="h-3 w-3 shrink-0" /> Central Hub
                          </span>
                        ) : isCollected ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 whitespace-nowrap shrink-0">
                            <FlaskConical className="h-3 w-3 shrink-0" /> Collected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap shrink-0">
                            <Clock className="h-3 w-3 shrink-0" /> Registered
                          </span>
                        )}
                      </td>

                      {/* Payment Clearance / Status Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        {isB2BUser ? (
                          isB2bCleared ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0" title="B2B Assigned Rate Cleared">
                              ₹{displayB2bAmount.toFixed(0)} Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 whitespace-nowrap shrink-0" title="Assigned B2B Rate">
                              ₹{displayB2bAmount.toFixed(0)} B2B Rate
                            </span>
                          )
                        ) : isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0">
                            ₹{billTotal} PAID
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap shrink-0" title="Report Locked for PayU">
                            ₹{billDue} DUE <Lock className="h-3 w-3 shrink-0" />
                          </span>
                        )}
                      </td>

                      {/* Status & Barcode Action Button */}
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenStatusModal(item)}
                          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md border border-primary/30 bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          title="Open Specimen Status & Tube Barcode Window"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5 group-hover:rotate-45 transition-transform shrink-0" />
                          <span className="whitespace-nowrap">{isReadOnly ? "View Barcodes" : "Status / Barcodes"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination Deck ── */}
        {!loading && filteredSamples.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-border/80 bg-muted/20 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 px-2 rounded-lg bg-card border border-border text-foreground font-semibold outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>per page · Total {filteredSamples.length} samples</span>
            </div>

            <div className="flex items-center gap-4">
              <span className="font-medium">
                Page <strong className="text-foreground">{safeCurrentPage}</strong> of <strong className="text-foreground">{totalPages}</strong>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={safeCurrentPage === 1}
                  className="h-8 w-8 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition-colors cursor-pointer"
                  title="First Page"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage === 1}
                  className="h-8 px-2.5 rounded-lg border border-border bg-card text-foreground font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition-colors cursor-pointer flex items-center gap-1"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                    let pageNum = i + 1;
                    if (totalPages > 5 && safeCurrentPage > 3) {
                      pageNum = safeCurrentPage - 2 + i;
                      if (pageNum > totalPages) pageNum = totalPages - 4 + i;
                    }
                    if (pageNum < 1 || pageNum > totalPages) return null;

                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
                        className={`h-8 w-8 rounded-md font-semibold transition-colors text-xs cursor-pointer ${safeCurrentPage === pageNum
                            ? "bg-primary text-primary-foreground"
                            : "border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted"
                          }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage === totalPages}
                  className="h-8 px-2.5 rounded-lg border border-border bg-card text-foreground font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safeCurrentPage === totalPages}
                  className="h-8 w-8 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition-colors cursor-pointer"
                  title="Last Page"
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── State of the Art Status & Specimen Barcoding Window (Horizontal Full-Width Premium UI/UX) ── */}
      <Dialog open={!!statusModalReport} onOpenChange={() => setStatusModalReport(null)}>
        <DialogContent className="w-full max-w-full sm:max-w-6xl sm:w-[96vw] h-[100dvh] sm:h-[92vh] max-h-[100dvh] sm:max-h-[92vh] p-0 m-0 border-0 sm:border border-border/80 rounded-none sm:rounded-3xl overflow-hidden flex flex-col bg-background shadow-2xl [&>button.absolute]:hidden">
          <DialogTitle className="sr-only">Specimen Status &amp; Tube Barcoding Station</DialogTitle>

          {statusModalReport && (() => {
            const isModalApproved = Boolean(isReportApproved(statusModalReport));
            const isModalLocked = isModalApproved || isReadOnly;
            const distinctTests = getReportDistinctTestNames(statusModalReport);

            return (
              <form
                onSubmit={(e) => {
                  if (isReadOnly) {
                    e.preventDefault();
                    return;
                  }
                  handleSaveStatusAndBarcodes(e);
                }}
                className="flex flex-col h-full max-h-[100dvh] sm:max-h-[92vh] overflow-hidden"
              >
                {/* Modal Header */}
                <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-border bg-card flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                      <SlidersHorizontal className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm sm:text-base font-semibold text-foreground truncate">
                          Specimen Status &amp; Vacutainer Barcoding Station
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-sm text-[11px] font-semibold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0">
                          LIS Triage
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 line-clamp-1 sm:line-clamp-none">
                        Tag physical color vacutainers, scan vial barcodes, and advance specimen processing stage.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {/* Header quick patient pill */}
                    <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-muted/60 border border-border/70 text-xs shrink-0 whitespace-nowrap">
                      <User className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="font-bold text-foreground truncate max-w-[120px]">{statusModalReport.patient?.name || "Patient"}</span>
                      <span className="text-muted-foreground">•</span>
                      <span className="font-mono text-muted-foreground text-[11px] font-bold">
                        {statusModalReport.patient?.custom_id || statusModalReport.patient?.customId || "PID"}
                      </span>
                      <span className="text-muted-foreground">•</span>
                      <span className="font-mono text-primary text-[11px] font-bold">
                        {statusModalReport.custom_id || statusModalReport.customId}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStatusModalReport(null)}
                      className="p-1.5 sm:p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
                      title="Close Station"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* Modal Scrollable Body - Horizontal 2-Column Split */}
                <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 bg-background custom-scrollbar">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
                    {/* ── Left Column (5 Cols): Patient Profile & Specimen Stage Controls ── */}
                    <div className="lg:col-span-5 space-y-4">
                      {/* Patient & Clinical Profile Card */}
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-card border border-border/80 shadow-xs space-y-3">
                        <div className="flex items-center justify-between border-b border-border/60 pb-2.5 gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                              <User className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-foreground truncate">{statusModalReport.patient?.name || "Patient"}</p>
                              <p className="text-[10px] text-muted-foreground font-mono truncate">
                                PID: {statusModalReport.patient?.custom_id || statusModalReport.patient?.customId || "PID-—"}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0">
                            #{statusModalReport.custom_id || statusModalReport.customId}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block whitespace-nowrap">Age &amp; Gender</span>
                            <span className="font-bold text-foreground mt-0.5 block whitespace-nowrap truncate">
                              {statusModalReport.patient?.age ? `${statusModalReport.patient.age} Y` : "N/A"} · {statusModalReport.patient?.gender || "N/A"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block whitespace-nowrap">Phone</span>
                            <span className="font-mono font-bold text-foreground mt-0.5 block whitespace-nowrap truncate">
                              {statusModalReport.patient?.phone || "N/A"}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-border/60 text-xs">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block whitespace-nowrap">Ref Doctor</span>
                          <span className="font-bold text-foreground mt-0.5 block truncate">
                            {statusModalReport.patient?.ref_doctor || statusModalReport.patient?.refDoctor || "Self"}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-border/60 space-y-1.5">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block whitespace-nowrap">
                            Assigned Investigations ({distinctTests.length})
                          </span>
                          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar">
                            {distinctTests.length > 0 ? (
                              distinctTests.map((tName: string, idx: number) => (
                                <span
                                  key={idx}
                                  className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-[11px] font-semibold text-primary truncate max-w-[240px] whitespace-nowrap shrink-0 shadow-2xs"
                                  title={tName}
                                >
                                  {tName}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-muted-foreground italic">
                                {statusModalReport.package_name || "Diagnostic Test Panel"}
                              </span>
                            )}
                            {statusModalReport.package_name && (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0 shadow-2xs">
                                Package: {statusModalReport.package_name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Report Approved Lockdown Banner */}
                      {isModalApproved && (
                        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 space-y-1.5 shadow-xs animate-fade-in">
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <h4 className="font-bold text-xs text-foreground whitespace-nowrap">
                              Report Finalized &amp; Authorized
                            </h4>
                            <span className="ml-auto px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-mono font-extrabold uppercase whitespace-nowrap shrink-0">
                              {statusModalReport.status || "APPROVED"}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                            This report has already been verified and signed off by the central pathologist. Further specimen stage changes are locked.
                          </p>
                        </div>
                      )}

                      {/* Specimen Lifecycle Stage Controller */}
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-card border border-border/80 shadow-xs space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-xs text-foreground uppercase tracking-wider flex items-center gap-1.5">
                              <Activity className="h-3.5 w-3.5 text-primary shrink-0" />
                              <span className="whitespace-nowrap">Specimen Collection Stage</span>
                            </h4>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Advance collection stage as samples move through triage.
                            </p>
                          </div>
                          {isModalApproved && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/30 text-[10px] font-bold whitespace-nowrap shrink-0">
                              Locked
                            </span>
                          )}
                        </div>

                        {/* Premium Stage Dropdown (Radix Select) */}
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-foreground/80 flex items-center justify-between">
                            <span className="whitespace-nowrap">Stage Selector</span>
                            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${modalStage === "COLLECTED"
                                ? "bg-sky-500/10 text-sky-600 border-sky-500/30"
                                : modalStage === "IN_TRANSIT"
                                  ? "bg-blue-500/10 text-blue-600 border-blue-500/30"
                                  : "bg-amber-500/10 text-amber-600 border-amber-500/30"
                              }`}>
                              {modalStage}
                            </span>
                          </label>

                          <Select
                            value={modalStage}
                            onValueChange={(val: any) => !isModalLocked && setModalStage(val)}
                            disabled={isModalLocked}
                          >
                            <SelectTrigger className="h-10 sm:h-11 rounded-xl bg-background border-border text-xs font-semibold shadow-2xs hover:border-primary/50 transition-colors cursor-pointer whitespace-nowrap">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
                              <SelectItem value="REGISTERED" className="text-xs py-2.5 cursor-pointer">
                                <div className="flex items-center gap-2.5">
                                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                                  <div>
                                    <p className="font-bold text-foreground whitespace-nowrap sm:whitespace-normal">1. Registered (Reception Intake)</p>
                                    <p className="text-[10px] text-muted-foreground line-clamp-1 sm:line-clamp-none">Default intake logged; phlebotomy tube draw pending</p>
                                  </div>
                                </div>
                              </SelectItem>
                              <SelectItem value="COLLECTED" className="text-xs py-2.5 cursor-pointer">
                                <div className="flex items-center gap-2.5">
                                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0" />
                                  <div>
                                    <p className="font-bold text-foreground whitespace-nowrap sm:whitespace-normal">2. Collected (Phlebotomy Complete)</p>
                                    <p className="text-[10px] text-muted-foreground line-clamp-1 sm:line-clamp-none">Sample drawn &amp; tagged with container barcodes</p>
                                  </div>
                                </div>
                              </SelectItem>
                              <SelectItem value="IN_TRANSIT" className="text-xs py-2.5 cursor-pointer">
                                <div className="flex items-center gap-2.5">
                                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                                  <div>
                                    <p className="font-bold text-foreground whitespace-nowrap sm:whitespace-normal">3. Central Hub / In Transit</p>
                                    <p className="text-[10px] text-muted-foreground line-clamp-1 sm:line-clamp-none">Dispatched in cooler box to Central Pathology Lab</p>
                                  </div>
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Visual Step Progress Cards */}
                        <div className={`grid grid-cols-3 gap-1.5 sm:gap-2 ${isModalLocked ? "opacity-60 pointer-events-none cursor-not-allowed" : ""}`}>
                          {/* Step 1: Registered */}
                          <div
                            onClick={() => setModalStage("REGISTERED")}
                            className={`p-2 sm:p-2.5 rounded-xl border cursor-pointer select-none transition-all flex flex-col justify-between gap-1 text-center ${modalStage === "REGISTERED"
                                ? "bg-amber-500/15 border-amber-500 shadow-2xs ring-1 ring-amber-500/40"
                                : "bg-muted/30 border-border/70 hover:bg-muted/60"
                              }`}
                          >
                            <div className="flex items-center justify-center">
                              <span className={`w-2 h-2 rounded-full ${modalStage === "REGISTERED" ? "bg-amber-500" : "bg-muted-foreground"}`} />
                            </div>
                            <p className="text-[10px] sm:text-[11px] font-bold text-foreground whitespace-nowrap">1. Registered</p>
                            <span className="text-[9px] text-muted-foreground whitespace-nowrap">Intake</span>
                          </div>

                          {/* Step 2: Collected */}
                          <div
                            onClick={() => setModalStage("COLLECTED")}
                            className={`p-2 sm:p-2.5 rounded-xl border cursor-pointer select-none transition-all flex flex-col justify-between gap-1 text-center ${modalStage === "COLLECTED"
                                ? "bg-sky-500/15 border-sky-500 shadow-2xs ring-1 ring-sky-500/40"
                                : "bg-muted/30 border-border/70 hover:bg-muted/60"
                              }`}
                          >
                            <div className="flex items-center justify-center">
                              <span className={`w-2 h-2 rounded-full ${modalStage === "COLLECTED" ? "bg-sky-500" : "bg-muted-foreground"}`} />
                            </div>
                            <p className="text-[10px] sm:text-[11px] font-bold text-foreground whitespace-nowrap">2. Collected</p>
                            <span className="text-[9px] text-muted-foreground whitespace-nowrap">Phlebotomy</span>
                          </div>

                          {/* Step 3: In Transit */}
                          <div
                            onClick={() => setModalStage("IN_TRANSIT")}
                            className={`p-2 sm:p-2.5 rounded-xl border cursor-pointer select-none transition-all flex flex-col justify-between gap-1 text-center ${modalStage === "IN_TRANSIT"
                                ? "bg-blue-500/15 border-blue-500 shadow-2xs ring-1 ring-blue-500/40"
                                : "bg-muted/30 border-border/70 hover:bg-muted/60"
                              }`}
                          >
                            <div className="flex items-center justify-center">
                              <span className={`w-2 h-2 rounded-full ${modalStage === "IN_TRANSIT" ? "bg-blue-500" : "bg-muted-foreground"}`} />
                            </div>
                            <p className="text-[10px] sm:text-[11px] font-bold text-foreground whitespace-nowrap">3. Central Hub</p>
                            <span className="text-[9px] text-muted-foreground whitespace-nowrap">Testing</span>
                          </div>
                        </div>

                        {/* Quick 1-Click Action Buttons */}
                        {!isModalApproved && (
                          <div className="grid grid-cols-2 xs:flex items-center gap-2 pt-1">
                            {modalStage !== "COLLECTED" && (
                              <button
                                type="button"
                                onClick={() => setModalStage("COLLECTED")}
                                className="flex-1 py-2 px-2.5 sm:px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                                <span className="whitespace-nowrap">Mark Collected</span>
                              </button>
                            )}
                            {modalStage !== "IN_TRANSIT" && (
                              <button
                                type="button"
                                onClick={() => setModalStage("IN_TRANSIT")}
                                className="flex-1 py-2 px-2.5 sm:px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <Send className="h-3.5 w-3.5 shrink-0" />
                                <span className="whitespace-nowrap">Dispatch to Hub</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* ── Right Column (7 Cols): Vacutainers & Multi-Vial Barcode Management ── */}
                    <div className="lg:col-span-7 space-y-4">
                      {/* Vacutainers Header & Controls */}
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-card border border-border/80 shadow-xs flex flex-col xs:flex-row xs:items-center justify-between gap-3">
                        <div>
                          <h4 className="font-bold text-xs text-foreground uppercase tracking-wider flex items-center gap-2">
                            <TestTube2 className="h-4 w-4 text-primary shrink-0" />
                            <span className="whitespace-nowrap">Specimen Vacutainers &amp; Barcodes ({activeTubeTypes.length})</span>
                          </h4>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Color vacutainers triage. Scan vial barcodes or auto-generate.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full xs:w-auto justify-end">
                          {/* Add Vacutainer Select Dropdown */}
                          <Select
                            value=""
                            onValueChange={(val) => {
                              if (val && !activeTubeTypes.includes(val)) {
                                setActiveTubeTypes((prev) => [...prev, val]);
                              }
                            }}
                          >
                            <SelectTrigger className="w-auto h-9 px-3 rounded-xl bg-background border border-border text-xs font-bold text-foreground shadow-2xs hover:border-primary/50 cursor-pointer justify-center xs:justify-start whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <Plus className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span className="whitespace-nowrap">Add Tube</span>
                              </div>
                            </SelectTrigger>
                            <SelectContent className="max-h-72 max-w-[calc(100vw-2rem)] sm:max-w-xs">
                              {Object.keys(TUBE_CONFIG).map((k) => {
                                const t = TUBE_CONFIG[k];
                                const isAdded = activeTubeTypes.includes(k);
                                return (
                                  <SelectItem key={k} value={k} disabled={isAdded} className="text-xs py-2 cursor-pointer">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs border border-white/50"
                                        style={{ backgroundColor: t.capColor }}
                                      />
                                      <span className="font-bold whitespace-nowrap">{t.title}</span>
                                      <span className="text-[10px] text-muted-foreground whitespace-nowrap">({t.capName})</span>
                                      {isAdded && (
                                        <span className="text-[10px] font-semibold text-muted-foreground ml-auto pl-2 whitespace-nowrap">Added</span>
                                      )}
                                    </div>
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>

                          {/* Auto Fill All Barcodes Button */}
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={handleAutoFillAllBarcodes}
                              className="px-3 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap shrink-0"
                              title="Auto-fill sequential barcodes using Admin Report Layout vial series"
                            >
                              <Sparkles className="h-3.5 w-3.5 shrink-0" />
                              <span className="whitespace-nowrap">Auto Fill All</span>
                            </button>
                          )}

                          {/* Universal Thermal Label Size Selector + Print All */}
                          <select
                            aria-label="Thermal Label Size"
                            value={thermalLabelPreset}
                            onChange={(e) => handleThermalPresetChange(e.target.value as ThermalLabelPresetId)}
                            className="h-9 px-2.5 rounded-xl bg-background border border-border text-[11px] font-semibold text-foreground cursor-pointer focus:border-primary outline-none"
                            title="Select thermal barcode roll sticker size or A4 sheet"
                          >
                            {THERMAL_LABEL_PRESETS.map((preset) => (
                              <option key={preset.id} value={preset.id}>
                                {preset.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={handlePrintAllTubeBarcodes}
                            disabled={Object.values(tubeBarcodeInputs).filter((v) => v && v.trim()).length === 0}
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                            title="Print adhesive barcode stickers on any thermal printer"
                          >
                            <Printer className="h-3.5 w-3.5 shrink-0" />
                            <span className="whitespace-nowrap">
                              Print Stickers ({Object.values(tubeBarcodeInputs).filter((v) => v && v.trim()).length})
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* 2-Column Grid of Vacutainer Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {activeTubeTypes.map((tubeKey) => {
                          const tube = TUBE_CONFIG[tubeKey] || {
                            tubeType: tubeKey,
                            capColor: "#6366f1",
                            capName: `${tubeKey} Tube`,
                            badgeBg: "bg-indigo-500/10",
                            badgeBorder: "border-indigo-500/30",
                            badgeText: "text-indigo-600 dark:text-indigo-400",
                            title: `${tubeKey} Vacutainer`,
                            specimenType: "Lab Specimen",
                            additive: "Standard Container",
                            department: "Diagnostic Testing",
                          };

                          const currentBarcodeVal = tubeBarcodeInputs[tubeKey] || "";
                          const duplicateBarcodeWarning = findDuplicateBarcodeMatch(currentBarcodeVal, tubeKey);

                          return (
                            <div
                              key={tubeKey}
                              className="bg-card border border-border/80 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-xs hover:border-primary/40 hover:shadow-sm transition-all"
                            >
                              {/* Tube Card Header */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 shadow-sm ring-2 ring-white/80 dark:ring-zinc-800"
                                    style={{
                                      backgroundColor: tube.capColor,
                                      boxShadow: `0 2px 4px ${tube.capColor}40`,
                                    }}
                                  />
                                  <div className="min-w-0">
                                    <h5 className="font-bold text-xs text-foreground leading-tight truncate">
                                      {tube.title}
                                    </h5>
                                    <span className="text-[10px] text-muted-foreground whitespace-nowrap truncate block">
                                      {tube.capName} · {tube.specimenType}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 whitespace-nowrap ${tube.badgeBg} ${tube.badgeBorder} ${tube.badgeText}`}>
                                    {tube.tubeType}
                                  </span>
                                  {activeTubeTypes.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTubeType(tubeKey)}
                                      className="text-muted-foreground hover:text-destructive p-1 rounded-md transition-colors cursor-pointer shrink-0"
                                      title="Remove tube"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Specs Pill */}
                              <div className="p-2 rounded-xl bg-muted/40 border border-border/60 text-[10px] text-muted-foreground flex items-center justify-between gap-2 whitespace-nowrap overflow-hidden">
                                <span className="truncate">Additive: <strong className="text-foreground/80">{tube.additive}</strong></span>
                                <span className="truncate max-w-[120px] text-right font-medium">{tube.department}</span>
                              </div>

                              {/* Barcode Input & Auto Generate */}
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-[11px] font-bold text-foreground whitespace-nowrap">
                                    Barcode Number
                                  </label>
                                  <div className="flex items-center gap-2.5 shrink-0">
                                    {currentBarcodeVal.trim() && (
                                      <button
                                        type="button"
                                        onClick={() => handlePrintSingleTubeBarcode(tubeKey, currentBarcodeVal)}
                                        className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                                        title={`Print thermal sticker for ${tube.tubeType}`}
                                      >
                                        <Printer className="h-2.5 w-2.5 shrink-0" /> <span className="whitespace-nowrap">Print</span>
                                      </button>
                                    )}
                                    {!isReadOnly && (
                                      <button
                                        type="button"
                                        onClick={() => handleAutoGenerateTubeBarcode(tubeKey)}
                                        className="text-[10px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                                      >
                                        <Sparkles className="h-2.5 w-2.5 shrink-0" /> <span className="whitespace-nowrap">Auto Fill</span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="relative">
                                  <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                  <Input
                                    type="text"
                                    value={currentBarcodeVal}
                                    readOnly={isReadOnly}
                                    onChange={(e) => {
                                      if (isReadOnly) return;
                                      const val = e.target.value;
                                      setTubeBarcodeInputs((prev) => ({ ...prev, [tubeKey]: val }));
                                    }}
                                    placeholder={isReadOnly ? "Not yet barcoded" : "Scan with barcode gun or type..."}
                                    className="pl-9 pr-8 h-9 text-xs font-mono font-bold bg-background"
                                  />
                                  {!isReadOnly && currentBarcodeVal && (
                                    <button
                                      type="button"
                                      onClick={() => setTubeBarcodeInputs((prev) => ({ ...prev, [tubeKey]: "" }))}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                                {duplicateBarcodeWarning && (
                                  <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2 py-1 leading-snug">
                                    ⚠ {duplicateBarcodeWarning}
                                  </p>
                                )}
                              </div>

                              {/* Live SVG Barcode Preview */}
                              {currentBarcodeVal ? (
                                <div className="p-2.5 bg-white rounded-xl border border-zinc-200 shadow-2xs flex flex-col items-center justify-center">
                                  <BarcodeSVG value={currentBarcodeVal} width={1.05} height={24} fontSize={8} />
                                </div>
                              ) : (
                                <div className="p-2.5 rounded-xl border border-dashed border-border/80 text-center text-[10px] text-muted-foreground whitespace-nowrap">
                                  Awaiting tube scan for {tube.tubeType}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Footer Controls */}
                <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-border/80 bg-muted/30 backdrop-blur-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3 text-xs w-full sm:w-auto">
                    <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-card border border-border shadow-2xs whitespace-nowrap shrink-0 text-xs">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${modalStage === "COLLECTED" ? "bg-sky-500 animate-pulse" : modalStage === "IN_TRANSIT" ? "bg-blue-500 animate-pulse" : "bg-amber-500 animate-pulse"
                        }`} />
                      <span className="text-muted-foreground font-semibold whitespace-nowrap">Active Stage:</span>
                      <span className="font-bold text-foreground whitespace-nowrap">
                        {modalStage === "COLLECTED" ? "Sample Collected" : modalStage === "IN_TRANSIT" ? "Central Hub Transit" : "Registered"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground font-medium text-[11px] whitespace-nowrap shrink-0">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>{Object.values(tubeBarcodeInputs).filter(Boolean).length} / {activeTubeTypes.length} barcoded</span>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse xs:flex-row items-stretch xs:items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setStatusModalReport(null)}
                      className="h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer w-full xs:w-auto justify-center"
                    >
                      {isReadOnly ? "Close" : "Cancel"}
                    </Button>
                    {!isReadOnly && (
                      <Button
                        type="submit"
                        size="sm"
                        disabled={savingStatusModal || isModalApproved}
                        className={`h-11 xs:h-10 px-5 sm:px-6 rounded-xl font-bold text-xs gap-2 shadow-md ring-inset-top w-full xs:w-auto justify-center ${isModalApproved
                            ? "bg-muted text-muted-foreground border border-border cursor-not-allowed"
                            : "gradient-primary text-primary-foreground cursor-pointer hover:-translate-y-px active:scale-95 transition-all"
                          }`}
                      >
                        {savingStatusModal ? (
                          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                        ) : isModalApproved ? (
                          <Lock className="h-4 w-4 text-amber-500 shrink-0" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        )}
                        <span className="whitespace-nowrap">
                          {isModalApproved ? "Status Locked (Report Approved)" : "Save Barcodes & Update"}
                        </span>
                      </Button>
                    )}
                  </div>
                </div>
              </form>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
