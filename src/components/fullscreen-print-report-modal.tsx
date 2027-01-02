"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import X from "@icons-d2/react/icons/close-linear";
import Calendar from "@icons-d2/react/icons/calendar-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import Download from "@icons-d2/react/icons/download-linear";
import ZoomIn from "@icons-d2/react/icons/magnifier-zoom-in-linear";
import ZoomOut from "@icons-d2/react/icons/magnifier-zoom-out-linear";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Phone from "@icons-d2/react/icons/phone-linear";
import Send from "@icons-d2/react/icons/send-square-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import Layers from "@icons-d2/react/icons/layers-linear";
import ExternalLink from "@icons-d2/react/vadivam/icons/external-link";
import { useReactToPrint } from "react-to-print";
import {
  PaginatedReportPreview,
  type PrintSettings,
  type ReportSheetData,
} from "@/components/report-sheet";
import {
  getReportMainTestKey,
  getVisibleMainTestIds,
  filterReportableResults,
  resolveExcludedReportDepartments,
} from "@/lib/report-visibility";
import { WhatsAppQrDialog } from "@/components/whatsapp-qr-dialog";
import { AiReportGenerationModal } from "@/components/ai-report-generation-modal";
import { useToast } from "@/components/ui/toast";
import { fetchFromLaravel, getCleanLetterheadUrl, getStoredUser } from "@/lib/api-client";
import { getReportPackage } from "@/lib/packages";
import {
  downloadNativePdf,
  openNativePdfInNewTab,
  getNativePdfBase64,
  computeReportPdfOptionsHash,
} from "@/lib/pdf-report-downloader";
import { normalizeReportSettings, computeSignaturesHashString } from "@/lib/report-settings";

export function resolvePatientPhone(reportData: any): string {
  const pat = reportData?.patient || {};
  const patMeta = pat?.meta || {};
  const repMeta = reportData?.meta || {};
  const candidates = [
    pat?.phone,
    pat?.phoneNumber,
    pat?.phone_number,
    pat?.mobile,
    pat?.contact,
    patMeta?.phone,
    patMeta?.phoneNumber,
    patMeta?.phone_number,
    patMeta?.mobile,
    reportData?.phone,
    reportData?.patientPhone,
    reportData?.patient_phone,
    repMeta?.phone,
  ];
  for (const c of candidates) {
    if (c !== null && c !== undefined) {
      const str = String(c).trim();
      if (str && str !== "N/A" && str !== "NA" && str !== "-" && str !== "null" && str !== "undefined") {
        const digits = str.replace(/\D/g, "");
        if (digits.length >= 10) return digits;
      }
    }
  }
  return "";
}

/**
 * Realistic clinical A4 Report Shimmer Skeleton.
 * Emulates exact A4 typography, margins and layout while fresh results hydrate,
 * preventing any flash of 'No investigations recorded' or layout jumping.
 */
export function ReportA4ShimmerSkeleton({ scale = 1 }: { scale?: number }) {
  return (
    <div
      style={{
        transform: `scale(${scale})`,
        transformOrigin: "top center",
        marginBottom: `${(scale - 1) * 1123}px`,
      }}
      className="transition-transform duration-150 ease-out select-none"
    >
      <div
        style={{ width: "794px", height: "1123px" }}
        className="bg-white rounded-none shadow-2xl border border-zinc-200 relative overflow-hidden flex flex-col p-8 box-border"
      >
        {/* Subtle moving shimmer highlight */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-zinc-100/60 to-transparent -translate-x-full animate-[shimmer_1.8s_infinite] pointer-events-none z-10" />

        {/* 1. Header Area Shimmer */}
        <div className="flex items-center justify-between pb-6 border-b border-zinc-200">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-zinc-200 animate-pulse" />
            <div className="space-y-2">
              <div className="h-5 w-52 bg-zinc-200 rounded-md animate-pulse" />
              <div className="h-3 w-64 bg-zinc-100 rounded-md animate-pulse" />
              <div className="h-2.5 w-40 bg-zinc-100 rounded-md animate-pulse" />
            </div>
          </div>
          <div className="space-y-2 text-right">
            <div className="h-3 w-28 bg-zinc-200 rounded-md animate-pulse ml-auto" />
            <div className="h-2.5 w-36 bg-zinc-100 rounded-md animate-pulse ml-auto" />
            <div className="h-2.5 w-24 bg-zinc-100 rounded-md animate-pulse ml-auto" />
          </div>
        </div>

        {/* 2. Patient Demographics Card Shimmer */}
        <div className="my-5 p-4 rounded-xl border border-zinc-200 bg-zinc-50/60">
          <div className="grid grid-cols-2 gap-y-3 gap-x-8">
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-zinc-200 rounded animate-pulse" />
              <div className="h-3.5 w-36 bg-zinc-300 rounded font-bold animate-pulse" />
            </div>
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 bg-zinc-200 rounded animate-pulse" />
              <div className="h-3.5 w-28 bg-zinc-200 rounded animate-pulse" />
            </div>
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-zinc-200 rounded animate-pulse" />
              <div className="h-3.5 w-32 bg-zinc-200 rounded animate-pulse" />
            </div>
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 bg-zinc-200 rounded animate-pulse" />
              <div className="h-3.5 w-36 bg-zinc-200 rounded animate-pulse" />
            </div>
          </div>
        </div>

        {/* 3. Department Heading */}
        <div className="my-3 flex items-center justify-center">
          <div className="h-4 w-44 bg-zinc-300 rounded animate-pulse" />
        </div>

        {/* 4. Test Table Shimmer */}
        <div className="border-t border-b border-zinc-300 py-2 mb-3 flex items-center justify-between bg-zinc-100/80 px-2 rounded">
          <div className="h-3 w-24 bg-zinc-300 rounded animate-pulse" />
          <div className="h-3 w-16 bg-zinc-300 rounded animate-pulse" />
          <div className="h-3 w-12 bg-zinc-300 rounded animate-pulse" />
          <div className="h-3 w-24 bg-zinc-300 rounded animate-pulse" />
          <div className="h-3 w-14 bg-zinc-300 rounded animate-pulse" />
        </div>

        <div className="space-y-3 flex-1">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center justify-between px-2 py-1.5 border-b border-zinc-100">
              <div className={`h-3 ${i % 2 === 0 ? "w-48" : "w-36"} bg-zinc-200 rounded animate-pulse`} />
              <div className="h-3 w-14 bg-zinc-300 rounded animate-pulse font-mono" />
              <div className="h-2.5 w-8 bg-zinc-200 rounded animate-pulse" />
              <div className="h-2.5 w-20 bg-zinc-200 rounded animate-pulse" />
              <div className="h-2.5 w-12 bg-zinc-200 rounded animate-pulse" />
            </div>
          ))}

          {/* Clinical Interpretation Table placeholder shimmer */}
          <div className="mt-6 p-3 rounded-lg border border-zinc-200 bg-zinc-50/50 space-y-2">
            <div className="h-3 w-48 bg-zinc-200 rounded animate-pulse" />
            <div className="h-2 w-full bg-zinc-100 rounded animate-pulse" />
            <div className="h-2 w-5/6 bg-zinc-100 rounded animate-pulse" />
          </div>
        </div>

        {/* 5. Footer & Doctor Signatures Shimmer */}
        <div className="pt-6 border-t border-zinc-200 flex items-end justify-between mt-auto">
          <div className="space-y-1.5">
            <div className="h-2.5 w-32 bg-zinc-200 rounded animate-pulse" />
            <div className="h-2 w-48 bg-zinc-100 rounded animate-pulse" />
          </div>
          <div className="text-right space-y-2">
            <div className="h-10 w-24 bg-zinc-200 rounded-md animate-pulse ml-auto" />
            <div className="h-3 w-36 bg-zinc-300 rounded animate-pulse ml-auto" />
            <div className="h-2 w-28 bg-zinc-100 rounded animate-pulse ml-auto" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface FullscreenPrintReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: any;
  isHydrating?: boolean;
  enteredValues?: Record<string, string>;
  abnormalOverrides?: Record<string, boolean>;
  paramRemarks?: Record<string, string>;
  testNotes?: Record<string, { notes?: string; remarks?: string; advices?: string }>;
  printedInterpretations?: string[];
  initialIncludedMainTestIds?: string[] | null;
  initialLetterheadMode?: boolean | null;
}

import { compareClinicalTests } from "@/lib/clinical-order";

export function FullscreenPrintReportModal({
  open,
  onOpenChange,
  report,
  isHydrating = false,
  enteredValues,
  abnormalOverrides,
  paramRemarks,
  testNotes,
  printedInterpretations,
  initialIncludedMainTestIds = null,
  initialLetterheadMode = null,
}: FullscreenPrintReportModalProps) {
  const router = useRouter();
  const toast = useToast();
  const printRef = useRef<HTMLDivElement>(null);
  const whatsappPrintRef = useRef<HTMLDivElement>(null);

  // ── State ─────────────────────────────────────────────
  // Track excluded main tests so initially (when empty) ALL tests are rendered on Frame 0 (0ms)
  const [excludedMainTestIds, setExcludedMainTestIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [registeredDate, setRegisteredDate] = useState<Date | null>(null);
  const [collectedDate, setCollectedDate] = useState<Date | null>(null);
  const [receivedDate, setReceivedDate] = useState<Date | null>(null);
  const [editRegisteredUnlocked, setEditRegisteredUnlocked] = useState(false);
  const [savingTimestamps, setSavingTimestamps] = useState(false);
  const [isManualDate, setIsManualDate] = useState<boolean>(false);
  const [printWithHeaderFooter, setPrintWithHeaderFooter] = useState(false);
  const [separatePagePerTest, setSeparatePagePerTest] = useState<boolean>(false);
  const [autoFitToFooter, setAutoFitToFooter] = useState<boolean>(true);
  const [showClinicalInterpretation, setShowClinicalInterpretation] = useState<boolean>(true);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [zoomScale, setZoomScale] = useState<number>(0.80);
  const [mobileScale, setMobileScale] = useState<number>(0.45);
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [totalPages, setTotalPages] = useState(1);
  const [liveLab, setLiveLab] = useState<any>(() => {
    if (typeof window !== "undefined") {
      try {
        const cachedLab = localStorage.getItem("lis_cached_lab");
        if (cachedLab) return JSON.parse(cachedLab);
      } catch (_) { }
    }
    return null;
  });
  const [mobileTab, setMobileTab] = useState<"preview" | "tests" | "actions">("preview");
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isPhonePromptOpen, setIsPhonePromptOpen] = useState(false);
  const [isGeneratingAiReport, setIsGeneratingAiReport] = useState(false);
  const [customPhone, setCustomPhone] = useState("");
  const [savePhoneToProfile, setSavePhoneToProfile] = useState(true);

  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== "undefined") {
        const w = window.innerWidth;
        const mobile = w < 640;
        setIsMobile(mobile);
        if (mobile) {
          const availableW = Math.max(280, w - 16);
          setMobileScale(Number((availableW / 794).toFixed(3)));
        }
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (open && typeof window !== "undefined") {
      const w = window.innerWidth;
      const mobile = w < 640;
      setIsMobile(mobile);
      if (mobile) {
        const availableW = Math.max(280, w - 16);
        setMobileScale(Number((availableW / 794).toFixed(3)));
      }
    }
  }, [open]);

  // ── Extract distinct Main Tests ───────────────────────
  const mainTests = useMemo(() => {
    if (!report?.results || !Array.isArray(report.results)) return [];
    const excludedDepts = resolveExcludedReportDepartments(liveLab || report);
    const reportable = filterReportableResults(report.results, excludedDepts);
    const map = new Map<string, { id: string; name: string; category?: string }>();
    reportable.forEach((item: any) => {
      const t = item?.test;
      if (!t) return;
      const mt = t.parent?.parent ? t.parent.parent : (t.parent ? t.parent : t);
      if (mt && mt.id && !map.has(mt.id)) {
        map.set(mt.id, { id: mt.id, name: mt.name, category: t.category });
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      return compareClinicalTests(
        { name: a.name, category: a.category },
        { name: b.name, category: b.category }
      );
    });
  }, [report, liveLab]);

  // ── Sync on modal open & Fetch Latest Lab Settings ────
  useEffect(() => {
    if (open) {
      const b2bBranding = (getStoredUser() as any)?.b2b_branding_settings;
      const defaultLh =
        initialLetterheadMode !== null && initialLetterheadMode !== undefined
          ? initialLetterheadMode
          : Boolean(b2bBranding?.show_letterhead);
      setPrintWithHeaderFooter(defaultLh);
      setShowClinicalInterpretation(true);
      const initialSetting = Boolean(
        report?.lab?.report_settings?.separatePagePerTest ??
        (typeof report?.lab?.report_settings === "string" ? JSON.parse(report?.lab?.report_settings || "{}")?.separatePagePerTest : false)
      );
      setSeparatePagePerTest(initialSetting);

      fetchFromLaravel("/lab?include_letterhead=1", { cacheTtlMs: 900000 })
        .then((fresh) => {
          if (fresh) {
            setLiveLab((prev: any) => {
              const prevBg = prev?.printBgImage || prev?.print_bg_image || null;
              const freshBg = fresh?.printBgImage || fresh?.print_bg_image || null;
              const prevH = prev?.printHeaderHeight ?? prev?.print_header_height;
              const freshH = fresh?.printHeaderHeight ?? fresh?.print_header_height;
              const prevF = prev?.printFooterHeight ?? prev?.print_footer_height;
              const freshF = fresh?.printFooterHeight ?? fresh?.print_footer_height;
              const prevML = prev?.printMarginLeft ?? prev?.print_margin_left;
              const freshML = fresh?.printMarginLeft ?? fresh?.print_margin_left;
              const prevMR = prev?.printMarginRight ?? prev?.print_margin_right;
              const freshMR = fresh?.printMarginRight ?? fresh?.print_margin_right;

              if (
                prev &&
                prevH === freshH &&
                prevF === freshF &&
                prevML === freshML &&
                prevMR === freshMR &&
                prevBg === freshBg &&
                JSON.stringify(prev.report_settings || prev.reportSettings || {}) === JSON.stringify(fresh.report_settings || fresh.reportSettings || {})
              ) {
                return prev;
              }
              return fresh;
            });
            const freshBg = fresh.printBgImage || fresh.print_bg_image;
            if (freshBg) {
              try { localStorage.setItem("lis_cached_letterhead", freshBg); } catch (_) { }
            }
            try { localStorage.setItem("lis_cached_lab", JSON.stringify(fresh)); } catch (_) { }
            const freshRaw = fresh.reportSettings ?? fresh.report_settings;
            const raw = typeof freshRaw === 'string' ? JSON.parse(freshRaw || '{}') : freshRaw;
            if (raw && typeof raw.separatePagePerTest === 'boolean') {
              setSeparatePagePerTest(raw.separatePagePerTest);
            }
          }
        })
        .catch(() => { });
    }
  }, [open, report?.id]);

  // Preload letterhead image to ensure instant 0ms rendering when user ticks checkbox
  useEffect(() => {
    const rawBg =
      liveLab?.printBgImage ||
      liveLab?.print_bg_image ||
      report?.lab?.printBgImage ||
      report?.lab?.print_bg_image ||
      (typeof window !== "undefined" ? localStorage.getItem("lis_cached_letterhead") : null);
    if (rawBg && typeof window !== "undefined") {
      const cleanUrl = getCleanLetterheadUrl(rawBg);
      if (cleanUrl) {
        const img = new Image();
        img.src = cleanUrl;
      }
    }
  }, [liveLab, report?.lab]);

  const appliedInitialFilterKeyRef = useRef<string>("");

  useEffect(() => {
    if (!open) {
      appliedInitialFilterKeyRef.current = "";
      return;
    }
    if (!report) return;

    const filterKey = `${report?.id || ""}::${(initialIncludedMainTestIds || []).join(",")}`;
    if (appliedInitialFilterKeyRef.current !== filterKey) {
      if (initialIncludedMainTestIds && initialIncludedMainTestIds.length > 0) {
        if (mainTests.length > 0) {
          const allowedSet = new Set(initialIncludedMainTestIds.map(String));
          setExcludedMainTestIds(
            mainTests.filter((mt) => !allowedSet.has(String(mt.id))).map((mt) => mt.id)
          );
          appliedInitialFilterKeyRef.current = filterKey;
        }
      } else {
        setExcludedMainTestIds([]);
        appliedInitialFilterKeyRef.current = filterKey;
      }
    }
  }, [open, report?.id, mainTests, initialIncludedMainTestIds]);

  useEffect(() => {
    if (open && report) {
      setEditRegisteredUnlocked(false);
      setIsManualDate(false);

      const parseOptDate = (val: any): Date | null => {
        if (!val) return null;
        const d = new Date(val);
        return isNaN(d.getTime()) ? null : d;
      };

      const p: any = report.patient || {};
      const patMeta = p.meta || {};
      const repMeta = report.meta || {};

      const regD =
        parseOptDate(report.registeredAtTime || report.registered_at_time || repMeta.registered_at_time || patMeta.registered_at_time || p.created_at || p.createdAt || report.createdAt || report.created_at) ||
        new Date();
      const colD =
        parseOptDate(report.collectedAtTime || report.collected_at_time || repMeta.collected_at_time || repMeta.collection_date_time || patMeta.collected_at_time || patMeta.collection_date_time || p.collection_date_time || p.collectionDateTime) ||
        regD;
      const recD =
        parseOptDate(report.receivedAtTime || report.received_at_time || repMeta.received_at_time || repMeta.received_date_time || patMeta.received_at_time || patMeta.received_date_time) ||
        colD;
      const repD =
        parseOptDate(report.reportedAtTime || report.reported_at_time || repMeta.reported_at_time || report.reportedAt || report.reported_at) ||
        new Date();

      setRegisteredDate(regD);
      setCollectedDate(colD);
      setReceivedDate(recD);
      setSelectedDate(repD);
    }
  }, [open, report?.id]);


  // ── Print Settings ────────────────────────────────────
  // Margins & heights ALWAYS come from saved lab settings.
  // Only bgImage toggles on/off based on printWithHeaderFooter.
  const printSettings: PrintSettings = useMemo(() => {
    const lab = (liveLab || report?.lab || {}) as any;
    // Robust multi-source letterhead fallback (liveLab -> report.lab -> localStorage)
    const rawBg =
      lab.printBgImage ||
      lab.print_bg_image ||
      report?.lab?.printBgImage ||
      report?.lab?.print_bg_image ||
      (typeof window !== "undefined" ? localStorage.getItem("lis_cached_letterhead") : null) ||
      (() => {
        if (typeof window !== "undefined") {
          try {
            const cached = localStorage.getItem("lis_cached_lab");
            if (cached) {
              const parsed = JSON.parse(cached);
              return parsed?.printBgImage || parsed?.print_bg_image || null;
            }
          } catch { }
        }
        return null;
      })() ||
      null;

    const hasBg = Boolean(rawBg && rawBg !== "null" && rawBg !== "undefined" && rawBg !== "none");
    const bgImage = printWithHeaderFooter && hasBg ? getCleanLetterheadUrl(rawBg) : null;

    const currentAuthUser = getStoredUser() as any;
    const b2bBranding = currentAuthUser?.role === "B2B" && currentAuthUser?.b2b_branding_settings && typeof currentAuthUser.b2b_branding_settings === "object"
      ? currentAuthUser.b2b_branding_settings
      : null;

    return {
      bgImage,
      headerHeight: b2bBranding?.header_height_px ?? lab.printHeaderHeight ?? lab.print_header_height ?? report?.lab?.printHeaderHeight ?? report?.lab?.print_header_height ?? 185,
      footerHeight: b2bBranding?.footer_height_px ?? lab.printFooterHeight ?? lab.print_footer_height ?? report?.lab?.printFooterHeight ?? report?.lab?.print_footer_height ?? 95,
      marginLeft: lab.printMarginLeft ?? lab.print_margin_left ?? report?.lab?.printMarginLeft ?? report?.lab?.print_margin_left ?? 32,
      marginRight: lab.printMarginRight ?? lab.print_margin_right ?? report?.lab?.printMarginRight ?? report?.lab?.print_margin_right ?? 32,
    };
  }, [report, liveLab, printWithHeaderFooter]);

  // ── Dedicated WhatsApp Settings (ALWAYS with full letterhead, header & footer) ──
  const whatsappPrintSettings: PrintSettings = useMemo(() => {
    const lab = (liveLab || report?.lab || {}) as any;
    const rawBg =
      lab.printBgImage ||
      lab.print_bg_image ||
      report?.lab?.printBgImage ||
      report?.lab?.print_bg_image ||
      (typeof window !== "undefined" ? localStorage.getItem("lis_cached_letterhead") : null) ||
      null;
    const hasBg = Boolean(rawBg && rawBg !== "null" && rawBg !== "undefined" && rawBg !== "none");
    const bgImage = hasBg ? getCleanLetterheadUrl(rawBg) : null;

    return {
      bgImage,
      headerHeight: lab.printHeaderHeight ?? lab.print_header_height ?? report?.lab?.printHeaderHeight ?? report?.lab?.print_header_height ?? 185,
      footerHeight: lab.printFooterHeight ?? lab.print_footer_height ?? report?.lab?.printFooterHeight ?? report?.lab?.print_footer_height ?? 95,
      marginLeft: lab.printMarginLeft ?? lab.print_margin_left ?? report?.lab?.printMarginLeft ?? report?.lab?.print_margin_left ?? 32,
      marginRight: lab.printMarginRight ?? lab.print_margin_right ?? report?.lab?.printMarginRight ?? report?.lab?.print_margin_right ?? 32,
    };
  }, [report, liveLab]);

  // ── Active Report Data ────────────────────────────────
  const activeReportData: ReportSheetData | null = useMemo(() => {
    if (!report) return null;
    const currentLab = liveLab || report.lab;
    const excludedDepts = resolveExcludedReportDepartments(currentLab || report);
    const rawResults = filterReportableResults(
      Array.isArray(report.results) ? report.results : [],
      excludedDepts
    );
    const visibleMainTestIds = getVisibleMainTestIds(rawResults);
    const filteredResults = rawResults
      .filter((item: any) => {
        const t = item?.test;
        if (!t) return false;
        const mtKey = getReportMainTestKey(t);
        if (mtKey && visibleMainTestIds.has(mtKey)) {
          if (t.is_hidden || t.isHidden || t.parent?.is_hidden || t.parent?.isHidden || t.parent?.parent?.is_hidden || t.parent?.parent?.isHidden) {
            return false;
          }
        }
        const mt = t.parent?.parent ? t.parent.parent : (t.parent ? t.parent : t);
        return !mt?.id || !excludedMainTestIds.includes(mt.id);
      })
      .map((item: any) => {
        const val = enteredValues?.[item.id] ?? item.resultValue ?? item.result_value ?? null;
        const isAbn = abnormalOverrides?.[item.id] ?? item.isAbnormal ?? item.is_abnormal ?? false;
        const rem = paramRemarks?.[item.id] ?? item.remarks ?? null;
        return {
          ...item,
          resultValue: val,
          result_value: val,
          isAbnormal: isAbn,
          is_abnormal: isAbn,
          remarks: rem,
        };
      });

    const resolvedPackageName =
      report.packageName ||
      report.package_name ||
      report.meta?.packageName ||
      report.meta?.package_name ||
      getReportPackage(report.id) ||
      getReportPackage(report.customId) ||
      getReportPackage(report.patient?.customId);

    const rawLabSettings = currentLab?.reportSettings ?? currentLab?.report_settings;
    let labReportSettings: any = {};
    if (typeof rawLabSettings === 'string') {
      try {
        labReportSettings = JSON.parse(rawLabSettings || '{}');
      } catch {
        labReportSettings = {};
      }
    } else if (rawLabSettings && typeof rawLabSettings === 'object') {
      labReportSettings = { ...rawLabSettings };
    }

    // If live lab settings are missing doctor signatures, check localStorage fallback
    if (!labReportSettings.doctorSignatures && !labReportSettings.doctor_signatures && !labReportSettings.doctorSignature && !labReportSettings.doctor_signature) {
      try {
        if (typeof window !== "undefined") {
          const cached = localStorage.getItem("lis_cached_report_settings");
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && typeof parsed === "object") {
              labReportSettings = { ...parsed, ...labReportSettings };
            }
          }
        }
      } catch { }
    }

    const currentAuthUser = getStoredUser() as any;
    const b2bBranding =
      currentAuthUser?.role === "B2B" &&
      currentAuthUser?.b2b_branding_settings &&
      typeof currentAuthUser.b2b_branding_settings === "object"
        ? currentAuthUser.b2b_branding_settings
        : null;

    const mergedLabSettings = {
      ...labReportSettings,
      separatePagePerTest,
      ...(b2bBranding?.doctor_name
        ? {
            doctorName: b2bBranding.doctor_name,
            doctorQualification: b2bBranding.doctor_qualification || "",
            doctorSignature: b2bBranding.signature_url || labReportSettings.doctorSignature,
          }
        : {}),
      ...(b2bBranding?.footer_text ? { footerText: b2bBranding.footer_text } : {}),
    };

    const updatedLab = currentLab ? {
      ...currentLab,
      ...(b2bBranding?.header_name ? { name: b2bBranding.header_name, centreName: b2bBranding.header_name } : {}),
      ...(b2bBranding?.address ? { address: b2bBranding.address } : {}),
      ...(b2bBranding?.phone ? { phone: b2bBranding.phone } : {}),
      ...(b2bBranding?.logo_url ? { logoUrl: b2bBranding.logo_url, logo_url: b2bBranding.logo_url } : {}),
      report_settings: mergedLabSettings,
      reportSettings: mergedLabSettings,
    } : currentLab;

    const regIso = registeredDate ? registeredDate.toISOString() : undefined;
    const colIso = collectedDate ? collectedDate.toISOString() : regIso;
    const recIso = receivedDate ? receivedDate.toISOString() : colIso;
    const repIso = selectedDate.toISOString();

    return {
      ...report,
      packageName: resolvedPackageName,
      package_name: resolvedPackageName,
      lab: updatedLab,
      reportDate: repIso,
      reportedAtTime: repIso,
      reported_at_time: repIso,
      registeredAtTime: regIso,
      registered_at_time: regIso,
      collectedAtTime: colIso,
      collected_at_time: colIso,
      receivedAtTime: recIso,
      received_at_time: recIso,
      results: filteredResults,
      printedInterpretations: JSON.stringify(printedInterpretations ?? (typeof report.printedInterpretations === 'string' ? JSON.parse(report.printedInterpretations || '[]') : (report.printedInterpretations ?? report.printed_interpretations ?? []))),
      testNotes: testNotes || report.testNotes || report.test_notes,
      test_notes: testNotes || report.test_notes || report.testNotes,
    };
  }, [report, liveLab, excludedMainTestIds, enteredValues, abnormalOverrides, paramRemarks, testNotes, printedInterpretations, selectedDate, registeredDate, collectedDate, receivedDate, separatePagePerTest]);

  // ── Date & Time Helpers ───────────────────────────────
  const toLocalDateStr = (d: Date | null): string => {
    if (!d || isNaN(d.getTime())) return "";
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tz).toISOString().slice(0, 10);
  };

  const toLocalTimeStr = (d: Date | null): string => {
    if (!d || isNaN(d.getTime())) return "";
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tz).toISOString().slice(11, 16);
  };

  const mergeDateAndTime = (base: Date | null, newDate?: string, newTime?: string): Date => {
    const d = base && !isNaN(base.getTime()) ? new Date(base) : new Date();
    if (newDate) {
      const [y, m, day] = newDate.split("-").map(Number);
      if (y && m && day) d.setFullYear(y, m - 1, day);
    }
    if (newTime) {
      const [hh, mm] = newTime.split(":").map(Number);
      if (!isNaN(hh) && !isNaN(mm)) d.setHours(hh, mm, 0, 0);
    }
    return d;
  };

  const formatCompactDisplay = (d: Date | null): string => {
    if (!d || isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const handleSaveNablTimestamps = async (silent = false) => {
    if (!report?.id) return;
    const maxAllowed = Date.now() + 2 * 60000;
    if (collectedDate && collectedDate.getTime() > maxAllowed) {
      toast.error("Invalid Timestamp", "Collected time cannot be in the future.");
      return;
    }
    if (receivedDate && receivedDate.getTime() > maxAllowed) {
      toast.error("Invalid Timestamp", "Received time cannot be in the future.");
      return;
    }
    if (selectedDate && selectedDate.getTime() > maxAllowed) {
      toast.error("Invalid Timestamp", "Reported time cannot be in the future.");
      return;
    }
    if (collectedDate && registeredDate && collectedDate.getTime() < registeredDate.getTime() - 60000) {
      toast.error("Invalid Time Order", "Collected time cannot be before Registered time.");
      return;
    }
    if (receivedDate && collectedDate && receivedDate.getTime() < collectedDate.getTime() - 60000) {
      toast.error("Invalid Time Order", "Received time cannot be before Collected time.");
      return;
    }
    if (selectedDate && receivedDate && selectedDate.getTime() < receivedDate.getTime() - 60000) {
      toast.error("Invalid Time Order", "Reported time cannot be before Received time.");
      return;
    }

    setSavingTimestamps(true);
    try {
      await fetchFromLaravel(`/reports/${report.id}/timestamps`, {
        method: "PUT",
        body: JSON.stringify({
          registered_at: registeredDate?.toISOString(),
          collected_at_time: collectedDate?.toISOString(),
          received_at_time: receivedDate?.toISOString(),
          reported_at_time: selectedDate.toISOString(),
        }),
      });
      if (!silent) {
        toast.success("Timestamps Saved", "NABL report timestamps updated & saved.");
      }
    } catch (err: any) {
      if (!silent) {
        toast.error("Save Failed", err?.message || "Could not persist NABL timestamps.");
      }
    } finally {
      setSavingTimestamps(false);
    }
  };

  // ── Native Browser Print ──────────────────────────────
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Report_${report?.customId || "Patient"}_${report?.patient?.name || ""}`,
    onAfterPrint: async () => {
      toast.success("Printed", "Print job sent to printer. Status updated to APPROVED.");
      if (report?.id) {
        try {
          await fetchFromLaravel(`/reports/${report.id}`, {
            method: "PUT",
            body: JSON.stringify({ status: "APPROVED" }),
          });
        } catch (e) {
          console.error("Failed to update report status to APPROVED on print:", e);
        }
      }
    },
  });

  // ── Intercept Ctrl+P / Cmd+P to trigger Clean Report Print ──
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "p" || e.key === "P")) {
        e.preventDefault();
        e.stopPropagation();
        handlePrint();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open, handlePrint]);

  const [cachedCdnPdf, setCachedCdnPdf] = useState<{ url: string; hash: string } | null>(null);

  useEffect(() => {
    const existingUrl = (report as any)?.pdfUrl || (report as any)?.pdf_url || null;
    const existingHash = (report as any)?.pdfHash || (report as any)?.pdf_hash || "";
    if (existingUrl) {
      setCachedCdnPdf({ url: existingUrl, hash: existingHash });
    } else {
      setCachedCdnPdf(null);
    }
  }, [report?.id, (report as any)?.pdfUrl, (report as any)?.pdf_url, (report as any)?.pdfHash, (report as any)?.pdf_hash]);

  const pdfOptionsHash = useMemo(() => {
    const labRs = activeReportData?.lab?.report_settings || activeReportData?.lab?.reportSettings;
    const settingsSignature = labRs ? computeSignaturesHashString(normalizeReportSettings(labRs)) : "";
    return computeReportPdfOptionsHash({
      reportId: report?.id,
      updatedAt: (report as any)?.updatedAt || (report as any)?.updated_at || "",
      status: activeReportData?.status || report?.status,
      printWithHeaderFooter,
      separatePagePerTest,
      hideInterpretation: !showClinicalInterpretation,
      reportDateStr: isManualDate ? selectedDate.toISOString() : "",
      settingsSignature,
    });
  }, [
    report?.id,
    (report as any)?.updatedAt,
    (report as any)?.updated_at,
    activeReportData?.status,
    activeReportData?.lab?.report_settings,
    activeReportData?.lab?.reportSettings,
    report?.status,
    printWithHeaderFooter,
    separatePagePerTest,
    showClinicalInterpretation,
    isManualDate,
    selectedDate,
  ]);

  // ── Direct Pixel-Perfect High-Resolution Native Vector PDF Download (CloudFront S3 Cached) ──────
  const handleDirectDownloadPdf = async () => {
    if (!printRef.current || !activeReportData) {
      toast.error("Not Ready", "Report preview is still rendering. Please wait a moment.");
      return;
    }

    if (!isManualDate) {
      setSelectedDate(new Date());
    }

    setIsDownloadingPdf(true);
    const hasCdnHit = Boolean(cachedCdnPdf?.url && cachedCdnPdf.hash === pdfOptionsHash);
    const toastId = hasCdnHit
      ? null
      : (toast as any).loading?.("Generating PDF...", "Rendering crisp high-resolution vector PDF...")
        || toast.show({ title: "Generating PDF...", description: "Rendering crisp high-resolution vector PDF...", type: "loading" as any });

    try {
      const pName = (report?.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
      const rCode = (report?.customId || report?.id || "Report").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `LabReport_${rCode}_${pName}.pdf`;

      await downloadNativePdf({
        printContainer: printRef.current,
        filename,
        reportId: report?.id,
        optionsHash: pdfOptionsHash,
        cachedPdfUrl: cachedCdnPdf?.url,
        cachedPdfHash: cachedCdnPdf?.hash,
        onPdfCached: (url, hash) => setCachedCdnPdf({ url, hash }),
      });

      if (toastId) toast.dismiss(toastId);
      toast.success("Downloaded", `${filename} downloaded successfully!`);
    } catch (err: any) {
      if (toastId) toast.dismiss(toastId);
      console.error("Direct PDF download error:", err);
      toast.error("Download Error", err?.message || "Failed to generate report PDF.");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // ── Open Native Vector PDF in New Tab (Labsmart / CloudFront Instant PDF Viewer) ──────
  const handleOpenPdfInNewTab = async () => {
    if (!printRef.current || !activeReportData) {
      toast.error("Not Ready", "Report preview is still rendering. Please wait a moment.");
      return;
    }

    if (!isManualDate) {
      setSelectedDate(new Date());
    }

    setIsDownloadingPdf(true);
    try {
      const pName = (report?.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
      const rCode = (report?.customId || report?.id || "Report").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `LabReport_${rCode}_${pName}.pdf`;

      await openNativePdfInNewTab({
        printContainer: printRef.current,
        filename,
        reportId: report?.id,
        optionsHash: pdfOptionsHash,
        cachedPdfUrl: cachedCdnPdf?.url,
        cachedPdfHash: cachedCdnPdf?.hash,
        onPdfCached: (url, hash) => setCachedCdnPdf({ url, hash }),
      });
    } catch (err: any) {
      console.error("Open PDF tab error:", err);
      toast.error("PDF Error", err?.message || "Failed to open report PDF in new tab.");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // ── Automated WhatsApp Dispatch via Meta Cloud API ──────────────────
  const handleWhatsApp = (overridePhone?: string) => {
    const candidatePhone = overridePhone ? overridePhone.trim() : resolvePatientPhone(activeReportData || report);
    const digitsOnly = candidatePhone.replace(/\D/g, "");

    if (!digitsOnly || digitsOnly.length < 10) {
      setCustomPhone(digitsOnly);
      setIsPhonePromptOpen(true);
      return;
    }

    const tenDigits = digitsOnly.slice(-10);

    setIsPhonePromptOpen(false);
    const toastId = toast.loading(
      "Sending WhatsApp...",
      `Delivering report PDF to patient's WhatsApp (+91 ${tenDigits})...`
    );

    // Async PDF Generation & Confirmed Meta Cloud API Delivery (Never fakes success)
    (async () => {
      try {
        let targetRef = whatsappPrintRef.current;
        if (!targetRef) {
          await new Promise((r) => setTimeout(r, 120));
          targetRef = whatsappPrintRef.current;
        }
        if (!targetRef) {
          await new Promise((r) => setTimeout(r, 150));
          targetRef = whatsappPrintRef.current;
        }
        if (!targetRef) {
          targetRef = printRef.current;
        }

        if (!targetRef || !activeReportData) {
          toast.dismiss(toastId);
          toast.error("Not Ready", "Report print preview is not ready yet.");
          return;
        }

        const pName = (report?.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
        const rCode = (report?.customId || report?.id || "Report").replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `LabReport_${rCode}_${pName}.pdf`;

        const pdfBase64 = await getNativePdfBase64({
          printContainer: targetRef,
          filename,
          reportId: report?.id,
          optionsHash: pdfOptionsHash,
          cachedPdfUrl: cachedCdnPdf?.url,
          cachedPdfHash: cachedCdnPdf?.hash,
          onPdfCached: (url, hash) => setCachedCdnPdf({ url, hash }),
        });

        const res = await fetchFromLaravel(`/reports/${report.id}/send-whatsapp`, {
          method: "POST",
          body: JSON.stringify({
            pdf_base64: pdfBase64,
            phone: tenDigits,
            save_phone: Boolean(overridePhone && savePhoneToProfile),
            async: false,
          }),
        });

        toast.dismiss(toastId);
        if (res && (res.status === "error" || res.error)) {
          toast.error("Dispatch Failed", res?.message || "Could not deliver WhatsApp message via Meta Cloud API.");
        } else {
          toast.success(
            "Sent on WhatsApp!",
            res?.message || `Report delivered to patient's WhatsApp (+91 ${tenDigits}).`
          );
        }
      } catch (err: any) {
        toast.dismiss(toastId);
        console.error("WhatsApp dispatch error:", err);
        toast.error("WhatsApp Error", err?.message || "An unexpected error occurred while preparing the report.");
      }
    })();
  };

  if (!report || !activeReportData) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-full sm:max-w-[96vw] sm:w-[96vw] h-[100dvh] sm:h-[92vh] max-h-[100dvh] sm:max-h-[92vh] p-0 m-0 border-0 sm:border border-border/80 rounded-none sm:rounded-3xl overflow-hidden flex flex-col bg-background shadow-2xl [&>button.absolute]:hidden">
        <DialogTitle className="sr-only">Print & Preview Report</DialogTitle>

        {/* Mobile View Switcher Tabs (< lg) */}
        <div className="flex lg:hidden items-center justify-between border-b border-border/80 bg-card p-2 gap-1 shrink-0 print:hidden">
          <div className="flex items-center gap-1 flex-1">
            <button
              type="button"
              onClick={() => setMobileTab("preview")}
              className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${mobileTab === "preview"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground bg-muted/40"
                }`}
            >
              Canvas
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("tests")}
              className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${mobileTab === "tests"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground bg-muted/40"
                }`}
            >
              Tests ({Math.max(0, mainTests.length - excludedMainTestIds.length)})
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("actions")}
              className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${mobileTab === "actions"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground bg-muted/40"
                }`}
            >
              Settings
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer ml-1"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Main 3-Column Layout ─────────────────────────────────────── */}
        <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden">

          {/* ═══════════════════════════════════════════════════════════════
              1. LEFT SIDEBAR: Tests List (~260px)
          ═══════════════════════════════════════════════════════════════ */}
          <div className={`w-full lg:w-[260px] bg-card border-r border-border/80 flex-col shrink-0 overflow-hidden print:hidden ${mobileTab === "tests" ? "flex flex-1" : "hidden lg:flex"}`}>
            <div className="p-4 border-b border-border/80 bg-muted/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <h3 className="font-bold text-sm text-foreground">Tests List</h3>
              </div>
              <span className="text-[10px] font-mono font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                {Math.max(0, mainTests.length - excludedMainTestIds.length)}/{mainTests.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              <div className="pb-2 border-b border-border/60">
                <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-muted/40 transition-colors cursor-pointer select-none">
                  <Checkbox
                    checked={excludedMainTestIds.length === 0 && mainTests.length > 0}
                    onCheckedChange={() =>
                      setExcludedMainTestIds(
                        excludedMainTestIds.length === 0 ? mainTests.map((m) => m.id) : []
                      )
                    }
                  />
                  <span className="text-xs font-bold text-foreground">Select All Tests</span>
                </label>
              </div>

              <div className="space-y-1.5">
                {mainTests.map((mt) => {
                  const isSelected = !excludedMainTestIds.includes(mt.id);
                  return (
                    <label
                      key={mt.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer select-none ${isSelected
                          ? "bg-accent/70 border-primary/40 text-foreground font-semibold shadow-2xs"
                          : "bg-card border-border/70 text-muted-foreground hover:bg-muted/30"
                        }`}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() =>
                          setExcludedMainTestIds((prev) =>
                            prev.includes(mt.id) ? prev.filter((id) => id !== mt.id) : [...prev, mt.id]
                          )
                        }
                      />
                      <span className="text-xs truncate">{mt.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* ✨ Generate AI Smart Report Button (Bottom Left) */}
            <div className="p-3 border-t border-border/80 bg-background/50 shrink-0">
              <Button
                type="button"
                onClick={() => {
                  if (report?.id) {
                    setIsGeneratingAiReport(true);
                  }
                }}
                disabled={isGeneratingAiReport}
                className="w-full h-11 relative overflow-hidden gap-2 font-bold text-xs bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg transition-colors group disabled:opacity-75"
              >
                {isGeneratingAiReport ? (
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                ) : (
                  <Sparkles className="h-4 w-4 text-amber-300" />
                )}
                <span className="tracking-tight">
                  {isGeneratingAiReport ? "Synthesizing AI Smart Report..." : "Generate AI Smart Report"}
                </span>
              </Button>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════
              2. CENTER PANEL: Live Canvas Viewport
          ═══════════════════════════════════════════════════════════════ */}
          <div
            className={`flex-1 flex-col bg-zinc-900/95 dark:bg-zinc-950 overflow-hidden relative print:bg-white print:overflow-visible print:p-0 ${mobileTab === "preview"
                ? "flex z-10"
                : "max-lg:fixed max-lg:inset-0 max-lg:opacity-0 max-lg:pointer-events-none max-lg:-z-50 lg:flex"
              }`}
          >
            {/* Top Toolbar - On mobile only clean info is shown, buttons removed per user requirement */}
            <div className="h-9 sm:h-12 bg-zinc-800/90 border-b border-zinc-700/80 px-3 sm:px-4 flex items-center justify-between text-zinc-200 shrink-0 print:hidden">
              <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono min-w-0">
                <span className="font-bold text-zinc-200 truncate max-w-[140px] sm:max-w-none">
                  {report.patient?.name || "Patient Report"}
                </span>
                <span className="text-zinc-500">·</span>
                <span className="font-mono text-zinc-400 font-bold bg-zinc-700/60 px-1.5 py-0.5 rounded text-[11px] sm:text-xs shrink-0">
                  {report.customId}
                </span>
                <span className="text-zinc-500">|</span>
                <span className="font-bold text-zinc-300 text-[11px] sm:text-xs shrink-0">
                  {totalPages > 1 ? `1 / ${totalPages} Pages` : "1 Page"}
                </span>
              </div>

              {/* Desktop Zoom & Action Controls (Hidden on mobile per user instruction) */}
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomScale((p) => Math.max(0.4, Number((p - 0.08).toFixed(2))))}
                  className="p-1.5 rounded-lg hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono font-bold w-12 text-center text-zinc-300">
                  {Math.round(zoomScale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomScale((p) => Math.min(1.4, Number((p + 0.08).toFixed(2))))}
                  className="p-1.5 rounded-lg hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(0.84)}
                  className="p-1.5 rounded-lg hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer ml-1"
                  title="Reset Zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                {/* Quick Toggle for Letterhead Header & Footer */}
                <button
                  type="button"
                  onClick={() => setPrintWithHeaderFooter((prev) => !prev)}
                  className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ml-1 ${printWithHeaderFooter
                      ? "bg-primary text-primary-foreground shadow-xs ring-1 ring-primary/40"
                      : "bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 border border-zinc-700"
                    }`}
                  title={printWithHeaderFooter ? "Header & Footer Active (Click to Hide)" : "Click to Show Header & Footer"}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Letterhead</span>
                </button>

                <div className="h-4 w-px bg-zinc-700 mx-2" />

                <button
                  type="button"
                  onClick={() => handleOpenPdfInNewTab()}
                  disabled={isDownloadingPdf}
                  className="p-1.5 rounded-lg hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Print PDF (Open in New Tab)"
                >
                  <ExternalLink className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDirectDownloadPdf()}
                  disabled={isDownloadingPdf}
                  className="p-1.5 rounded-lg hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Download PDF"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handlePrint()}
                  className="p-1.5 rounded-lg hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  title="Print Report"
                >
                  <Printer className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Live Center Sheet Viewport: Fixed fit on mobile, no horizontal drag/pan, vertically scrollable */}
            <div className="flex-1 overflow-auto sheet-pan-canvas p-2 sm:p-8 flex justify-center items-start custom-scrollbar">
              <div className="w-full flex flex-col items-center">
                {isHydrating && (!activeReportData?.results || activeReportData.results.length === 0) ? (
                  <ReportA4ShimmerSkeleton scale={isMobile ? mobileScale : zoomScale} />
                ) : !activeReportData?.results || activeReportData.results.length === 0 ? (
                  <div className="bg-card border border-border rounded-xl p-8 max-w-md w-full text-center shadow-sm my-8 space-y-2">
                    <p className="text-sm font-semibold text-foreground">No tests available for preview</p>
                    <p className="text-xs text-muted-foreground">
                      {(report?.results?.length ?? 0) > 0
                        ? "All tests are unchecked in Tests List. Select at least one test to preview or print."
                        : "This report does not have any test parameters attached yet."}
                    </p>
                  </div>
                ) : (
                  <PaginatedReportPreview
                    ref={printRef}
                    report={activeReportData}
                    settings={printSettings}
                    scale={isMobile ? mobileScale : zoomScale}
                    hideInterpretation={!showClinicalInterpretation}
                    autoFitToFooter={autoFitToFooter}
                    onPageCount={setTotalPages}
                  />
                )}
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════
              3. RIGHT SIDEBAR: Settings & Actions (~320px)
          ═══════════════════════════════════════════════════════════════ */}
          <div className={`w-full lg:w-[320px] bg-card border-l border-border/80 flex-col shrink-0 overflow-hidden print:hidden ${mobileTab === "actions" ? "flex flex-1" : "hidden lg:flex"}`}>
            <div className="p-4 border-b border-border/80 bg-muted/20 flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground">Settings</h3>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="hidden lg:flex p-1.5 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar text-xs">
              {/* Compact NABL Timestamps Panel */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    NABL Timestamps
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(new Date());
                        setIsManualDate(false);
                      }}
                      className="text-[10.5px] text-primary hover:underline font-bold cursor-pointer"
                    >
                      Now
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveNablTimestamps(false)}
                      disabled={savingTimestamps}
                      className="px-2 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold hover:bg-primary/90 cursor-pointer disabled:opacity-50"
                    >
                      {savingTimestamps ? "Saving..." : "Save"}
                    </button>
                  </div>
                </div>

                <div className="bg-muted/20 border border-border/80 rounded-xl p-2.5 space-y-2 text-[11px]">
                  {/* Registered on */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-muted-foreground">Registered on:</span>
                      <button
                        type="button"
                        onClick={() => setEditRegisteredUnlocked((p) => !p)}
                        className="text-[10px] font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {editRegisteredUnlocked ? "Done" : "Edit"}
                      </button>
                    </div>
                    {editRegisteredUnlocked ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="date"
                          value={toLocalDateStr(registeredDate)}
                          onChange={(e) => setRegisteredDate((prev) => mergeDateAndTime(prev, e.target.value, undefined))}
                          className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                        />
                        <input
                          type="time"
                          value={toLocalTimeStr(registeredDate)}
                          onChange={(e) => setRegisteredDate((prev) => mergeDateAndTime(prev, undefined, e.target.value))}
                          className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                        />
                      </div>
                    ) : (
                      <div className="font-mono font-semibold text-foreground px-2 py-1 rounded bg-background border border-border/60">
                        {formatCompactDisplay(registeredDate)}
                      </div>
                    )}
                  </div>

                  {/* Collected on */}
                  <div className="space-y-1">
                    <span className="font-semibold text-muted-foreground block">Collected on:</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        value={toLocalDateStr(collectedDate)}
                        onChange={(e) => setCollectedDate((prev) => mergeDateAndTime(prev, e.target.value, undefined))}
                        className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                      />
                      <input
                        type="time"
                        value={toLocalTimeStr(collectedDate)}
                        onChange={(e) => setCollectedDate((prev) => mergeDateAndTime(prev, undefined, e.target.value))}
                        className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  {/* Received on */}
                  <div className="space-y-1">
                    <span className="font-semibold text-muted-foreground block">Received on:</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        value={toLocalDateStr(receivedDate)}
                        onChange={(e) => setReceivedDate((prev) => mergeDateAndTime(prev, e.target.value, undefined))}
                        className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                      />
                      <input
                        type="time"
                        value={toLocalTimeStr(receivedDate)}
                        onChange={(e) => setReceivedDate((prev) => mergeDateAndTime(prev, undefined, e.target.value))}
                        className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  {/* Reported on */}
                  <div className="space-y-1">
                    <span className="font-semibold text-muted-foreground block">Reported on:</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        value={toLocalDateStr(selectedDate)}
                        onChange={(e) => {
                          setIsManualDate(true);
                          setSelectedDate((prev) => mergeDateAndTime(prev, e.target.value, undefined));
                        }}
                        className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                      />
                      <input
                        type="time"
                        value={toLocalTimeStr(selectedDate)}
                        onChange={(e) => {
                          setIsManualDate(true);
                          setSelectedDate((prev) => mergeDateAndTime(prev, undefined, e.target.value));
                        }}
                        className="h-7 px-1.5 rounded border border-border bg-background text-[11px] font-mono outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Header & Footer Toggle */}
              <div className="pt-2 border-t border-border/60">
                <label className="flex items-center justify-between p-3 bg-muted/20 rounded-xl border border-border/80 cursor-pointer hover:bg-muted/40 transition-colors">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-foreground block">Print with Header & Footer</span>
                    <span className="text-[10px] text-muted-foreground block">Uncheck for pre-printed letterhead paper</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={printWithHeaderFooter}
                    onChange={(e) => setPrintWithHeaderFooter(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-border/80 bg-muted/20 hover:bg-muted/30 cursor-pointer transition-colors mt-2">
                  <div className="space-y-0.5 pr-2">
                    <span className="text-xs font-bold text-foreground block">1 Test Per Page (Separate)</span>
                    <span className="text-[10px] text-muted-foreground block">Print each test on a separate fresh page</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={separatePagePerTest}
                    onChange={(e) => setSeparatePagePerTest(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-border/80 bg-muted/20 hover:bg-muted/30 cursor-pointer transition-colors mt-2">
                  <div className="space-y-0.5 pr-2">
                    <span className="text-xs font-bold text-foreground block">Clinical Notes & Interpretation</span>
                    <span className="text-[10px] text-muted-foreground block">Show clinical significance & interpretation tables</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={showClinicalInterpretation}
                    onChange={(e) => setShowClinicalInterpretation(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                  />
                </label>
              </div>
            </div>

            {/* Bottom Actions Footer */}
            <div className="p-4 border-t border-border/80 bg-muted/20 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  onClick={() => handleOpenPdfInNewTab()}
                  disabled={isDownloadingPdf}
                  className="h-11 gap-1.5 font-extrabold text-xs bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-md rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Print PDF</span>
                </Button>

                <Button
                  type="button"
                  onClick={() => handleDirectDownloadPdf()}
                  disabled={isDownloadingPdf}
                  className="h-11 gap-1.5 font-extrabold text-xs bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer shadow-md rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Download className="h-4 w-4" />
                  <span>Download PDF</span>
                </Button>
              </div>

              <Button
                type="button"
                onClick={() => handlePrint()}
                className="w-full h-11 gap-2 font-extrabold text-sm bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-md rounded-xl transition-all"
              >
                <Printer className="h-4 w-4" />
                <span>Print Report</span>
                <span className="text-[10.5px] bg-primary-foreground/20 px-2 py-0.5 rounded-md font-mono font-medium tracking-tight">
                  Ctrl+P
                </span>
              </Button>

              <Button
                type="button"
                onClick={() => handleWhatsApp()}
                disabled={isSendingWhatsApp}
                className="w-full h-11 relative overflow-hidden gap-2 font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-sm rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current shrink-0" xmlns="http://www.w3.org/2000/svg">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
                <span>Send WhatsApp Report</span>
              </Button>
            </div>

          </div>

        </div>

        {/* ── Always-With-Letterhead Print Target for WhatsApp Delivery (rendered on-demand during dispatch) ── */}
        {isSendingWhatsApp && (
          <div style={{ position: "fixed", left: "-99999px", top: "-99999px", opacity: 0, pointerEvents: "none", zIndex: -100 }} aria-hidden>
            <div ref={whatsappPrintRef}>
              <PaginatedReportPreview
                report={activeReportData}
                settings={whatsappPrintSettings}
                scale={1}
                hideInterpretation={!showClinicalInterpretation}
                autoFitToFooter={autoFitToFooter}
              />
            </div>
          </div>
        )}

        {/* WhatsApp Mobile Number Prompt Modal (when phone is missing or needs confirmation) */}
        <Dialog open={isPhonePromptOpen} onOpenChange={setIsPhonePromptOpen}>
          <DialogContent className="sm:max-w-md bg-card border border-border shadow-2xl rounded-2xl p-6 z-[9999]">
            <DialogHeader className="space-y-2">
              <div className="flex items-center gap-2.5 text-emerald-600">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <Phone className="h-5 w-5" />
                </div>
                <DialogTitle className="text-base font-bold text-foreground">
                  Patient WhatsApp Number
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                Enter the 10-digit mobile number for <span className="font-semibold text-foreground">{report?.patient?.name || "Patient"}</span> to deliver this diagnostic report directly on WhatsApp.
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleWhatsApp(customPhone);
              }}
              className="space-y-4 pt-2"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                  <span>Mobile Number</span>
                  <span className="text-[11px] font-normal text-muted-foreground">10 Digits</span>
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-xs font-bold text-muted-foreground select-none pointer-events-none">
                    +91
                  </span>
                  <Input
                    type="tel"
                    value={customPhone}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setCustomPhone(digits);
                    }}
                    placeholder="9876543210"
                    autoFocus
                    className="pl-12 font-mono text-sm tracking-wide h-10 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Checkbox
                  id="savePhoneCheck"
                  checked={savePhoneToProfile}
                  onCheckedChange={(checked) => setSavePhoneToProfile(Boolean(checked))}
                />
                <label
                  htmlFor="savePhoneCheck"
                  className="text-xs text-muted-foreground hover:text-foreground cursor-pointer select-none"
                >
                  Save this number permanently to patient profile
                </label>
              </div>

              <DialogFooter className="gap-2 sm:gap-0 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsPhonePromptOpen(false)}
                  disabled={isSendingWhatsApp}
                  className="rounded-xl h-9 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSendingWhatsApp || customPhone.replace(/\D/g, "").length < 10}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-9 text-xs gap-1.5 shadow-sm"
                >
                  {isSendingWhatsApp ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Send Report</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* WhatsApp QR Pairing Dialog Modal */}
        <WhatsAppQrDialog
          open={isQrModalOpen}
          onOpenChange={setIsQrModalOpen}
          onConnected={() => handleWhatsApp()}
        />
      </DialogContent>

      <AiReportGenerationModal
        isOpen={isGeneratingAiReport}
        patientName={report?.patient?.name}
        customId={report?.customId || report?.custom_id}
        onComplete={() => {
          router.push(`/dashboard/reports/${report.id}/smart-report`);
        }}
      />
    </Dialog>
  );
}
