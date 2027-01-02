"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useReactToPrint } from "react-to-print";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ReportSheet, type ReportSheetData, type PrintSettings } from "@/components/report-sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import MagnifierLinear from "@icons-d2/react/icons/magnifier-linear";
import PrinterLinear from "@icons-d2/react/icons/printer-linear";
import AltArrowLeftLinear from "@icons-d2/react/icons/alt-arrow-left-linear";
import AltArrowRightLinear from "@icons-d2/react/icons/alt-arrow-right-linear";
import PenNewSquareLinear from "@icons-d2/react/icons/pen-new-square-linear";
import DangerTriangleLinear from "@icons-d2/react/icons/danger-triangle-linear";
import DangerCircleLinear from "@icons-d2/react/icons/danger-circle-linear";
import FilterLinear from "@icons-d2/react/icons/filter-linear";
import CloseLinear from "@icons-d2/react/icons/close-linear";
import ClockCircleLinear from "@icons-d2/react/icons/clock-circle-linear";
import WalletLinear from "@icons-d2/react/icons/wallet-linear";
import CheckCircleLinear from "@icons-d2/react/icons/check-circle-linear";
import RefreshLinear from "@icons-d2/react/icons/refresh-linear";
import RestartLinear from "@icons-d2/react/icons/restart-linear";
import ForbiddenCircleLinear from "@icons-d2/react/icons/forbidden-circle-linear";
import ShieldCheckLinear from "@icons-d2/react/icons/shield-check-linear";
import ChatRoundLineLinear from "@icons-d2/react/icons/chat-round-line-linear";
import Tuning2Linear from "@icons-d2/react/icons/tuning-2-linear";
import { Skeleton } from "@/components/ui/skeleton";
import { FullscreenPrintReportModal, resolvePatientPhone } from "@/components/fullscreen-print-report-modal";
import { Checkbox } from "@/components/ui/checkbox";
import { DateFilterRibbon } from "@/components/date-filter-ribbon";
import { ReportsTestStatusPill } from "@/components/reports-test-status-pill";
import { summarizeReportTestProgress, flattenReportsToTestRows } from "@/lib/report-test-status";
import { filterReportableResults, resolveExcludedReportDepartments } from "@/lib/report-visibility";
import { fetchFromLaravel, getStoredUser, getCleanLetterheadUrl } from "@/lib/api-client";
import { isReadOnlyUser } from "@/lib/rbac-modules";
import { hasPermission } from "@/lib/permissions";
import { getNativePdfBase64 } from "@/lib/pdf-report-downloader";
import { getTodayStr, getYesterdayStr, getRecordLocalDate, shiftDate as calcShiftDate, getDaysAgoStr } from "@/lib/date-utils";
import { formatPatientListDisplayName } from "@/lib/patient-title-helper";

interface Test {
  name: string;
  category: string;
  fieldType?: string;
  parentId?: string | null;
  parent?: Test | null;
}
interface ReportTest { id: string; resultValue: string | null; isAbnormal: boolean; test: Test; }
interface Report {
  id: string; customId: string; status: string; createdAt: string;
  patient: { name: string; customId: string; phone: string; age: number; gender: string; abha_number?: string; abha_address?: string };
  bill?: { id?: string; customId?: string; custom_id?: string; total?: number; paid_amount?: number; paidAmount?: number; status?: string } | null;
  bill_id?: string;
  results: ReportTest[];
  is_b2b_paid?: boolean;
  isB2bPaid?: boolean;
  b2b_price?: number;
  b2bPrice?: number;
  abdm_status?: string;
  abdmStatus?: string;
  abdm_care_context_id?: string;
  abdmCareContextId?: string;
}

function getReportTestName(r: any): string {
  const testObj = r?.test || {};
  let curr = testObj;
  while (curr?.parent) {
    curr = curr.parent;
  }
  return curr?.name || testObj.name || "Test";
}

interface DistinctReportTest {
  id: string;
  name: string;
  category: string;
  hasAbnormal: boolean;
}

function getDistinctReportTests(rep: any): DistinctReportTest[] {
  const rawResults = Array.isArray(rep?.results) ? rep.results : [];
  const excludedDepts = resolveExcludedReportDepartments(rep);
  const results = filterReportableResults(rawResults, excludedDepts);
  if (rawResults.length > 0 && results.length === 0) {
    return [];
  }
  if (results.length === 0) {
    if (rep?.package_name) {
      return [{ id: "pkg", name: rep.package_name, category: "Package", hasAbnormal: false }];
    }
    return [];
  }

  const map = new Map<string, DistinctReportTest>();

  for (const r of results) {
    const testObj = r?.test;
    let curr = testObj;
    while (curr?.parent) {
      curr = curr.parent;
    }
    const name = curr?.name || testObj?.name || getReportTestName(r);
    const id = curr?.id || testObj?.id || name;
    const category = curr?.category || testObj?.category || "General";
    const isAbn = !!(r.isAbnormal || r.is_abnormal);

    const existing = map.get(id);
    if (!existing) {
      map.set(id, {
        id,
        name,
        category,
        hasAbnormal: isAbn,
      });
    } else if (isAbn) {
      existing.hasAbnormal = true;
    }
  }

  return Array.from(map.values());
}

const DEFAULT_LAB = { name: "OnePath Lab Main", email: "info@onepathlab.com", address: "123 Healthcare Blvd, Medical District, Delhi", logoUrl: "/onepath-logo.png" };
const reportDetailCache = new Map<string, any>();
const dateReportsCache = new Map<string, any[]>();

function getCachedReportsForDate(dateKey: string): any[] | null {
  if (typeof window !== "undefined") {
    try {
      if (sessionStorage.getItem("lis_reports_dirty_at")) {
        dateReportsCache.clear();
        reportDetailCache.clear();
        return null;
      }
    } catch { }
  }
  const cleanKey = (dateKey && dateKey !== "null" && dateKey !== "undefined") ? dateKey : "all";
  if (dateReportsCache.has(cleanKey)) {
    const mem = dateReportsCache.get(cleanKey);
    if (Array.isArray(mem) && mem.length > 0) return mem;
  }
  if (typeof window !== "undefined") {
    try {
      const storageKey = `lis_cached_reports_${cleanKey}`;
      const raw = sessionStorage.getItem(storageKey) || (cleanKey === getTodayStr() || cleanKey === "all" ? localStorage.getItem("lis_cached_reports") : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          dateReportsCache.set(cleanKey, parsed);
          return parsed;
        }
      }
    } catch { }
  }
  return null;
}

function setCachedReportsForDate(dateKey: string, list: any[]) {
  if (!Array.isArray(list) || list.length === 0) return;
  const cleanKey = (dateKey && dateKey !== "null" && dateKey !== "undefined") ? dateKey : "all";
  dateReportsCache.set(cleanKey, list);
  if (typeof window !== "undefined") {
    try {
      const storageKey = `lis_cached_reports_${cleanKey}`;
      sessionStorage.setItem(storageKey, JSON.stringify(list));
      if (cleanKey === getTodayStr() || cleanKey === "all") {
        localStorage.setItem("lis_cached_reports", JSON.stringify(list));
      }
    } catch { }
  }
}

export default function ReportsListPage() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(null);

  const initialFilterDate = (() => {
    if (typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem("lis_reports_filter_date");
        if (stored && stored !== "null" && stored !== "undefined" && stored !== '""') {
          return stored;
        }
      } catch { }
    }
    return getTodayStr();
  })();

  const [filterDate, setFilterDate] = useState<string>(initialFilterDate);

  const [reports, setReports] = useState<any[]>(() => {
    return getCachedReportsForDate(initialFilterDate) || [];
  });

  const reportsRef = useRef(reports);
  reportsRef.current = reports;

  const activePrintIdRef = useRef<string | null>(null);

  const [outstandingLock, setOutstandingLock] = useState<{
    isLocked: boolean;
    outstandingBalance: number;
    message?: string;
  } | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [showMobileFilters, setShowMobileFilters] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "MAIN_LAB" | "B2B" | "COLLECTION_CENTER">("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dateMode, setDateMode] = useState<"single" | "range">(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem("lis_reports_date_mode");
        if (stored === "single" || stored === "range") return stored;
      } catch { }
    }
    return "single";
  });
  const [startDate, setStartDate] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem("lis_reports_start_date");
        if (stored) return stored;
      } catch { }
    }
    return getDaysAgoStr(6);
  });
  const [endDate, setEndDate] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem("lis_reports_end_date");
        if (stored) return stored;
      } catch { }
    }
    return getTodayStr();
  });
  const [sortOrder, setSortOrder] = useState<"oldest" | "recent">("recent");

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("lis_reports_date_mode", dateMode);
        sessionStorage.setItem("lis_reports_filter_date", filterDate);
        sessionStorage.setItem("lis_reports_start_date", startDate);
        sessionStorage.setItem("lis_reports_end_date", endDate);
      } catch { }
    }
  }, [dateMode, filterDate, startDate, endDate]);

  const isB2B = currentUser?.role === "B2B";
  const isCollectionCenter = currentUser?.role === "COLLECTION_CENTER" || currentUser?.role === "COLLECTION_CENTRE";
  const isReceptionist = currentUser?.role === "RECEPTIONIST";
  const isPartnerOrCC = isCollectionCenter || isB2B || isReceptionist;
  const isReadOnly = isReadOnlyUser(currentUser);
  const canPrintReports = hasPermission(currentUser, "can_print_reports");
  const canEnterOrApproveReports =
    !isB2B &&
    !isReadOnly &&
    ((!isCollectionCenter && !isReceptionist) ||
      hasPermission(currentUser, "can_enter_results") ||
      hasPermission(currentUser, "can_approve_reports"));

  const shiftDate = (days: number) => {
    setCurrentPage(1);
    const nextDate = calcShiftDate(filterDate, days);
    activeDateRef.current = nextDate;
    const cached = getCachedReportsForDate(nextDate);
    if (cached && cached.length > 0) {
      setReports(cached);
      setLoading(false);
      setIsFetching(false);
    } else {
      setReports([]);
      setLoading(true);
      setIsFetching(true);
    }
    setFilterDate(nextDate);
    if (typeof window !== "undefined") {
      try { sessionStorage.setItem("lis_reports_filter_date", nextDate); } catch { }
    }
  };

  const setPreset = (preset: "today" | "yesterday" | "all") => {
    setCurrentPage(1);
    const targetDate = preset === "all" ? "" : (preset === "yesterday" ? getYesterdayStr() : getTodayStr());
    activeDateRef.current = targetDate;
    const cached = getCachedReportsForDate(targetDate);
    if (cached && cached.length > 0) {
      setReports(cached);
      setLoading(false);
      setIsFetching(false);
    } else {
      setReports([]);
      setLoading(true);
      setIsFetching(true);
    }
    setFilterDate(targetDate);
    if (typeof window !== "undefined") {
      try { sessionStorage.setItem("lis_reports_filter_date", targetDate); } catch { }
    }
  };

  const [printReport, setPrintReport] = useState<any | null>(null);
  const [printTargetTestIds, setPrintTargetTestIds] = useState<string[] | null>(null);
  const [printLetterheadOverride, setPrintLetterheadOverride] = useState<boolean | null>(null);
  const [reportLockMessage, setReportLockMessage] = useState<string | null>(null);
  const [isHydratingReport, setIsHydratingReport] = useState<boolean>(false);
  const [showPrintOptions, setShowPrintOptions] = useState(false);
  const [expandedReportIds, setExpandedReportIds] = useState<Set<string>>(() => new Set());
  const [viewMode, setViewMode] = useState<"grouped" | "test_wise">("grouped");
  const toggleExpandReport = (reportId: string) => {
    setExpandedReportIds((prev) => {
      const next = new Set(prev);
      if (next.has(reportId)) next.delete(reportId);
      else next.add(reportId);
      return next;
    });
  };
  const [printingId, setPrintingId] = useState<string | null>(null);
  const [sendingWhatsAppId, setSendingWhatsAppId] = useState<string | null>(null);
  const [whatsAppReportData, setWhatsAppReportData] = useState<ReportSheetData | null>(null);
  const whatsAppOffscreenRef = useRef<HTMLDivElement>(null);
  const [insufficientBalanceModal, setInsufficientBalanceModal] = useState<{
    open: boolean;
    cost?: number;
    balance?: number;
    deficit?: number;
    repCode?: string;
  } | null>(null);
  const [updatingReportBillId, setUpdatingReportBillId] = useState<string | null>(null);

  const [hoveredTestsPopover, setHoveredTestsPopover] = useState<{
    reportId: string;
    repCode: string;
    tests: any[];
    x: number;
    y: number;
  } | null>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleOpenPopover = (e: React.MouseEvent, repCode: string, tests: any[], reportId = "") => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    const targetEl = (e.target as HTMLElement) || (e.currentTarget as HTMLElement);
    const rect = targetEl.getBoundingClientRect();
    const windowW = typeof window !== "undefined" ? window.innerWidth : 1200;
    const windowH = typeof window !== "undefined" ? window.innerHeight : 800;

    // Horizontal wide card dimensions (accommodates tests horizontally without vertical stack)
    const popoverWidth = Math.min(580, windowW - 32);
    const popoverHeight = 170;

    const fitsBelow = rect.bottom + popoverHeight + 12 < windowH;
    const y = fitsBelow
      ? Math.max(10, rect.bottom + 6)
      : Math.max(10, rect.top - popoverHeight - 6);

    let x = rect.left;
    if (x + popoverWidth > windowW - 16) {
      x = Math.max(16, windowW - popoverWidth - 16);
    }
    if (x < 16) x = 16;

    setHoveredTestsPopover({
      reportId,
      repCode,
      tests,
      x,
      y,
    });
  };

  const handleScheduleClosePopover = () => {
    hoverTimerRef.current = setTimeout(() => {
      setHoveredTestsPopover(null);
    }, 180);
  };

  const handleCancelClosePopover = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
  };

  useEffect(() => {
    const handleDismissPopover = () => {
      setHoveredTestsPopover(null);
    };
    window.addEventListener("scroll", handleDismissPopover, { passive: true, capture: true });
    window.addEventListener("resize", handleDismissPopover, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleDismissPopover, { capture: true });
      window.removeEventListener("resize", handleDismissPopover);
    };
  }, []);

  const [loading, setLoading] = useState<boolean>(() => {
    const initialDate = typeof window !== "undefined"
      ? (sessionStorage.getItem("lis_reports_filter_date") ?? getTodayStr())
      : getTodayStr();
    const cleanDate = (initialDate && initialDate !== "null" && initialDate !== "undefined") ? initialDate : getTodayStr();
    const initialCached = getCachedReportsForDate(cleanDate);
    return !initialCached || initialCached.length === 0;
  });
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // High-performance debounced live search (350ms) across database
  useEffect(() => {
    const q = search.trim();
    if (!q || q.length < 2) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    let isStale = false;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        params.append("search", q);
        params.append("limit", "50");
        params.append("sort", sortOrder);
        const res = await fetchFromLaravel(`/reports?${params.toString()}`);
        if (!isStale) {
          let list: any[] = [];
          if (Array.isArray(res)) list = res;
          else if (Array.isArray(res?.data)) list = res.data;
          else if (Array.isArray(res?.reports)) list = res.reports;
          setSearchResults(list);
        }
      } catch (err) {
        console.error("Reports live search error:", err);
      } finally {
        if (!isStale) {
          setIsSearching(false);
        }
      }
    }, 350);

    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  }, [search, sortOrder]);

  const activeDateRef = useRef(filterDate);
  activeDateRef.current = filterDate;

  const fetchReports = useCallback(async (forceRefresh?: boolean | any, targetDate?: string) => {
    const isForce = forceRefresh === true;
    const effectiveDate = targetDate !== undefined ? targetDate : activeDateRef.current;
    setIsFetching(true);
    try {
      if (reportsRef.current.length === 0) {
        setLoading(true);
      }
      const params = new URLSearchParams();
      if (dateMode === "range") {
        if (startDate) params.append("start_date", startDate);
        if (endDate) params.append("end_date", endDate);
        params.append("limit", "100");
      } else if (effectiveDate) {
        params.append("date", effectiveDate);
        params.append("limit", "50");
      } else {
        params.append("limit", "50");
      }
      params.append("sort", sortOrder);

      const data = await fetchFromLaravel(`/reports?${params.toString()}`, {
        skipCache: isForce,
        timeoutMs: 10000,
      });

      // Defensive list extraction from all possible payload shapes
      let list: any[] = [];
      if (Array.isArray(data)) {
        list = data;
      } else if (Array.isArray(data?.data)) {
        list = data.data;
      } else if (Array.isArray(data?.reports)) {
        list = data.reports;
      }

      // Always save to multi-date cache for effectiveDate so future switches are instant 0ms
      try { sessionStorage.removeItem("lis_reports_dirty_at"); } catch { }
      if (list.length > 0) {
        if (dateMode === "single") {
          setCachedReportsForDate(effectiveDate, list);
        } else {
          setCachedReportsForDate(`range_${startDate}_${endDate}`, list);
        }
      }

      // Eagerly populate report details cache for instant 0ms print preview
      list.forEach((item: any) => {
        if (item?.id && !reportDetailCache.has(item.id)) {
          reportDetailCache.set(item.id, item);
        }
      });

      if (data?.is_outstanding_locked) {
        setOutstandingLock({
          isLocked: true,
          outstandingBalance: Number(data.outstanding_balance || 0),
          message: data.message,
        });
      } else {
        setOutstandingLock(null);
      }

      if (data?.is_report_locked) {
        setReportLockMessage(data.report_lock_message || "Report downloads are locked by the central lab.");
      } else {
        setReportLockMessage(null);
      }

      // Only update displayed state if user hasn't switched to another single date while in flight
      if (dateMode !== "single" || effectiveDate === activeDateRef.current) {
        setReports(list);
      }
    } catch (err) {
      console.error("Error fetching reports:", err);
      const fallbackCached = getCachedReportsForDate(effectiveDate);
      if (fallbackCached && fallbackCached.length > 0) {
        setReports(fallbackCached);
      } else if (reportsRef.current.length === 0) {
        setReports([]);
      }
    } finally {
      setIsFetching(false);
      setLoading(false);
    }
  }, [sortOrder, dateMode, startDate, endDate]);

  // Reactive date & sort order fetching: ensures reports for any past date or date range are loaded immediately
  useEffect(() => {
    let isDirty = false;
    try {
      isDirty = Boolean(sessionStorage.getItem("lis_reports_dirty_at"));
    } catch { }
    if (!isDirty && dateMode === "single" && filterDate) {
      const cached = getCachedReportsForDate(filterDate);
      if (cached && cached.length > 0) {
        setReports(cached);
      }
    }
    fetchReports(isDirty, filterDate);
  }, [dateMode, filterDate, startDate, endDate, sortOrder, fetchReports]);

  useEffect(() => {
    setCurrentUser(getStoredUser());

    const handleSync = (e?: Event) => {
      const prefix = (e as CustomEvent)?.detail?.prefix;
      if (!prefix || String(prefix).includes("report")) {
        dateReportsCache.clear();
        reportDetailCache.clear();
        fetchReports(true, activeDateRef.current);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        let isDirty = false;
        try { isDirty = Boolean(sessionStorage.getItem("lis_reports_dirty_at")); } catch { }
        if (isDirty) {
          dateReportsCache.clear();
          reportDetailCache.clear();
        }
        fetchReports(isDirty, activeDateRef.current);
      }
    };
    window.addEventListener("lis_online_sync", handleSync);
    window.addEventListener("lis_cache_invalidated", handleSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("lis_online_sync", handleSync);
      window.removeEventListener("lis_cache_invalidated", handleSync);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchReports]);

  useEffect(() => {
    const handleWalletUpdated = () => {
      fetchReports(false, activeDateRef.current);
    };
    window.addEventListener("b2b_wallet_updated", handleWalletUpdated);
    return () => window.removeEventListener("b2b_wallet_updated", handleWalletUpdated);
  }, [fetchReports]);

  const triggerPrint = async (rep: any, targetTestIds: string[] | null = null, forceLetterhead: boolean | null = null) => {
    const isFinal = rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED";
    const isSingleTargetFinal =
      Array.isArray(targetTestIds) &&
      targetTestIds.length > 0 &&
      targetTestIds.every((tid) => {
        const match = summarizeReportTestProgress(rep).tests.find((t) => t.id === tid);
        return match?.status === "FINAL" || match?.status === "APPROVED";
      });
    if (isPartnerOrCC && !isFinal && !isSingleTargetFinal) {
      toast({
        variant: "info",
        title: "Report Not Finalized",
        description: `Report #${rep.custom_id || rep.customId || "Pending"} has not been finalized by the central lab yet. Printing is locked until final approval.`
      });
      return;
    }

    setPrintTargetTestIds(targetTestIds && targetTestIds.length > 0 ? targetTestIds : null);
    setPrintLetterheadOverride(forceLetterhead);

    try {
      setPrintingId(rep.id);

      // Enforce B2B wallet deduction on report print (only for B2B; Collection Center never requires payment)
      if (isB2B) {
        try {
          const authRes = await fetchFromLaravel(`/b2b/reports/${rep.id}/deduct-and-print`, {
            method: "POST"
          });

          if (authRes) {
            if (authRes.deducted) {
              toast({
                variant: "success",
                title: "Report Unlocked",
                description: `₹${Number(authRes.amount_deducted).toLocaleString("en-IN", { minimumFractionDigits: 2 })} debited from B2B wallet. Report opened for printing.`
              });
              setReports((prev: any[]) =>
                prev.map((r) =>
                  r.id === rep.id ? { ...r, is_b2b_paid: true, isB2bPaid: true } : r
                )
              );
              if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("b2b_wallet_updated", { detail: authRes }));
              }
            }
          }
        } catch (authErr: any) {
          console.error("B2B print authorization failed:", authErr);
          const errorMsg = authErr.message || authErr.error || "Print authorization failed";
          const isInsufficient =
            authErr.error_code === "INSUFFICIENT_BALANCE" ||
            authErr.error_code === "OUTSTANDING_LOCKED" ||
            errorMsg.toLowerCase().includes("insufficient") ||
            errorMsg.toLowerCase().includes("outstanding");

          if (isInsufficient) {
            setInsufficientBalanceModal({
              open: true,
              cost: authErr.report_cost || rep.b2b_price || rep.b2bPrice || 0,
              balance: authErr.current_balance ?? 0,
              deficit: authErr.deficit ?? Math.max(0, (authErr.report_cost || 0) - (authErr.current_balance || 0)),
              repCode: rep.custom_id || rep.customId || rep.id,
            });
            return;
          }

          toast({
            variant: "error",
            title: "Print Authorization Failed",
            description: errorMsg,
          });
          return;
        }
      }

      // Instant modal open (0ms) using in-memory cached report or eager-loaded row metadata
      activePrintIdRef.current = rep.id;
      const cached = reportDetailCache.get(rep.id);
      const hasFullResults = Array.isArray(cached?.results) && cached.results.length > 0;
      const isStatusMatch = cached?.status === rep.status;

      if (hasFullResults && isStatusMatch) {
        setPrintReport(cached);
        setIsHydratingReport(false);
      } else {
        setPrintReport(cached || { ...rep, lab: rep.lab || DEFAULT_LAB });
        setIsHydratingReport(true);
      }
      setShowPrintOptions(true);

      // Asynchronously hydrate fresh detailed clinical results and interpretations in background
      fetchFromLaravel(`/reports/${rep.id}`, { skipCache: true, timeoutMs: 10000 })
        .then((data) => {
          if (!data) return;
          reportDetailCache.set(rep.id, data);
          // Strictly protect against race conditions: only update printReport if this report is still actively displayed
          if (activePrintIdRef.current === rep.id) {
            setPrintReport((prev: any) => {
              if (!prev || prev.id !== rep.id) return prev;
              return {
                ...prev,
                ...data,
                lab: data.lab || prev?.lab || DEFAULT_LAB,
              };
            });
            setIsHydratingReport(false);
          }
        })
        .catch((err) => {
          console.warn("Background report hydration note:", err);
        })
        .finally(() => {
          if (activePrintIdRef.current === rep.id) {
            setIsHydratingReport(false);
          }
        });
    } catch (err: any) {
      toast({
        variant: "error",
        title: "Could not load report",
        description: err.message || "Failed to fetch report data for printing."
      });
    } finally {
      setPrintingId(null);
    }
  };

  const whatsappOffscreenSettings: PrintSettings = useMemo(() => {
    const lab = (whatsAppReportData?.lab || currentUser?.lab || DEFAULT_LAB) as any;
    const rawBg = lab.printBgImage || lab.print_bg_image || null;
    const hasBg = Boolean(rawBg && rawBg !== "null" && rawBg !== "undefined" && rawBg !== "none");
    const bgImage = hasBg ? getCleanLetterheadUrl(rawBg) : null;

    return {
      bgImage,
      headerHeight: lab.printHeaderHeight ?? lab.print_header_height ?? (hasBg ? 185 : 40),
      footerHeight: lab.printFooterHeight ?? lab.print_footer_height ?? (hasBg ? 95 : 40),
      marginLeft: lab.printMarginLeft ?? lab.print_margin_left ?? (hasBg ? 32 : 40),
      marginRight: lab.printMarginRight ?? lab.print_margin_right ?? (hasBg ? 32 : 40),
    };
  }, [whatsAppReportData, currentUser]);

  const triggerWhatsApp = async (rep: any) => {
    if (sendingWhatsAppId === rep.id) return;

    const isFinal = rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED";
    if (isPartnerOrCC && !isFinal) {
      toast({
        variant: "info",
        title: "Report Not Finalized",
        description: `Report #${rep.custom_id || rep.customId || "Pending"} has not been finalized by the central lab yet. Sending is locked until final approval.`
      });
      return;
    }

    const rawPhone = resolvePatientPhone(rep);
    const digitsOnly = rawPhone.replace(/\D/g, "");
    if (!digitsOnly || digitsOnly.length < 10) {
      toast({
        variant: "warning",
        title: "Phone Number Missing",
        description: "Patient has no 10-digit mobile number registered for WhatsApp delivery. Please update patient details with mobile number.",
      });
      return;
    }
    const tenDigits = digitsOnly.slice(-10);

    // Enforce B2B wallet deduction if needed
    if (isB2B) {
      try {
        const authRes = await fetchFromLaravel(`/b2b/reports/${rep.id}/deduct-and-print`, {
          method: "POST"
        });
        if (authRes?.deducted) {
          toast({
            variant: "success",
            title: "Report Unlocked",
            description: `₹${Number(authRes.amount_deducted).toLocaleString("en-IN", { minimumFractionDigits: 2 })} debited from B2B wallet.`
          });
          setReports((prev: any[]) =>
            prev.map((r) =>
              r.id === rep.id ? { ...r, is_b2b_paid: true, isB2bPaid: true } : r
            )
          );
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("b2b_wallet_updated", { detail: authRes }));
          }
        }
      } catch (authErr: any) {
        console.error("B2B authorization failed:", authErr);
        const errorMsg = authErr.message || authErr.error || "Authorization failed";
        const isInsufficient =
          authErr.error_code === "INSUFFICIENT_BALANCE" ||
          authErr.error_code === "OUTSTANDING_LOCKED" ||
          errorMsg.toLowerCase().includes("insufficient") ||
          errorMsg.toLowerCase().includes("outstanding");

        if (isInsufficient) {
          setInsufficientBalanceModal({
            open: true,
            cost: authErr.report_cost || rep.b2b_price || rep.b2bPrice || 0,
            balance: authErr.current_balance ?? 0,
            deficit: authErr.deficit ?? Math.max(0, (authErr.report_cost || 0) - (authErr.current_balance || 0)),
            repCode: rep.custom_id || rep.customId || rep.id,
          });
          return;
        }

        toast({
          variant: "error",
          title: "Authorization Failed",
          description: errorMsg,
        });
        return;
      }
    }

    const toastId = toast.loading(
      "Sending WhatsApp...",
      `Preparing & delivering report PDF to +91 ${tenDigits}...`
    );

    // Run PDF generation & confirmed Meta Cloud API dispatch
    (async () => {
      try {
        const fullReport = await fetchFromLaravel(`/reports/${rep.id}`);
        const currentLab = fullReport.lab || currentUser?.lab || DEFAULT_LAB;

        const rawLabSettings = currentLab?.reportSettings ?? currentLab?.report_settings;
        let labReportSettings: any = {};
        if (typeof rawLabSettings === "string") {
          try { labReportSettings = JSON.parse(rawLabSettings || "{}"); } catch { labReportSettings = {}; }
        } else if (rawLabSettings && typeof rawLabSettings === "object") {
          labReportSettings = { ...rawLabSettings };
        }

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

        let cachedLetterhead: string | null = null;
        try {
          if (typeof window !== "undefined") {
            cachedLetterhead = localStorage.getItem("lis_cached_letterhead");
          }
        } catch { }

        const rawBg = currentLab?.printBgImage || currentLab?.print_bg_image || cachedLetterhead;
        const cleanBg = (rawBg && rawBg !== "null" && rawBg !== "undefined" && rawBg !== "none")
          ? getCleanLetterheadUrl(rawBg)
          : null;

        const formattedReportData: ReportSheetData = {
          ...fullReport,
          lab: {
            ...currentLab,
            reportSettings: labReportSettings,
            report_settings: labReportSettings,
            printBgImage: cleanBg,
          },
        };

        setWhatsAppReportData(formattedReportData);

        // Wait a moment for offscreen DOM container to mount and layout
        await new Promise((r) => setTimeout(r, 220));

        if (!whatsAppOffscreenRef.current) {
          throw new Error("Report print engine was not ready.");
        }

        const pName = (fullReport?.patient?.name || rep.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
        const rCode = (fullReport?.custom_id || fullReport?.customId || rep.custom_id || rep.customId || rep.id).replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `LabReport_${rCode}_${pName}.pdf`;

        const pdfBase64 = await getNativePdfBase64({
          printContainer: whatsAppOffscreenRef.current,
          filename,
        });

        const res = await fetchFromLaravel(`/reports/${rep.id}/send-whatsapp`, {
          method: "POST",
          body: JSON.stringify({
            pdf_base64: pdfBase64,
            phone: tenDigits,
            save_phone: false,
            async: false,
          }),
        });

        toast.dismiss(toastId);
        if (res && (res.status === "error" || res.error)) {
          const errorMsg = res?.message || "Could not deliver WhatsApp message via server gateway.";
          toast({
            variant: "warning",
            title: "Gateway Alert",
            description: `${errorMsg} Opening direct WhatsApp chat...`,
          });
          const text = encodeURIComponent(
            `Dear ${rep.patient?.name || "Patient"}, your diagnostic laboratory report #${rCode} from ${currentLab.name || "OnePath Lab"} is ready.`
          );
          window.open(`https://wa.me/91${tenDigits}?text=${text}`, "_blank");
        } else {
          toast({
            variant: "success",
            title: "Sent on WhatsApp!",
            description: res?.message || `Report delivered to patient's WhatsApp (+91 ${tenDigits}).`,
          });
        }
      } catch (err: any) {
        toast.dismiss(toastId);
        console.error("WhatsApp dispatch error:", err);
        toast({
          variant: "error",
          title: "WhatsApp Dispatch Failed",
          description: err?.message || "An error occurred while preparing and sending the report PDF.",
        });
      } finally {
        setSendingWhatsAppId(null);
        setWhatsAppReportData(null);
      }
    })();
  };

  const safeReports = Array.isArray(reports) ? reports : [];

  const getReportSource = (rep: any): "MAIN_LAB" | "B2B" | "COLLECTION_CENTER" => {
    if (!rep) return "MAIN_LAB";
    const role = (
      rep.meta?.created_by_role ||
      rep.meta?.createdByRole ||
      rep.patient?.meta?.created_by_role ||
      rep.patient?.meta?.createdByRole ||
      rep.patient?.creator?.role ||
      rep.created_by_role ||
      rep.creator?.role ||
      ""
    ).toUpperCase();

    const isB2BEntry = Boolean(
      role === "B2B" ||
      rep.is_b2b ||
      rep.isB2b ||
      rep.patient?.is_b2b ||
      rep.patient?.isB2b ||
      rep.meta?.b2b_user_id ||
      rep.meta?.b2bUserId ||
      rep.patient?.meta?.b2b_user_id ||
      rep.patient?.meta?.b2bUserId ||
      rep.b2b_price ||
      rep.is_b2b_paid
    );
    if (isB2BEntry) return "B2B";

    const isCCEntry = Boolean(
      role === "COLLECTION_CENTER" ||
      role === "COLLECTION_CENTRE" ||
      rep.is_cc ||
      rep.patient?.is_cc ||
      rep.meta?.collection_center_id ||
      rep.meta?.collectionCenterId ||
      rep.patient?.meta?.collection_center_id ||
      rep.patient?.meta?.collectionCenterId
    );
    if (isCCEntry) return "COLLECTION_CENTER";

    return "MAIN_LAB";
  };

  const handleToggleReportPayment = async (rep: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isB2B) {
      toast({
        title: "B2B Partner Report",
        description: "B2B reports are billed and unlocked via the partner wallet balance.",
        variant: "info",
      });
      return;
    }

    const billId = rep.bill?.id || rep.bill_id;
    if (!billId) {
      toast({
        title: "No Invoice Found",
        description: "No linked billing invoice found for this diagnostic report.",
        variant: "warning",
      });
      return;
    }
    if (updatingReportBillId === rep.id) return;

    const bill = rep.bill || {};
    const currentStatus = String(bill.status || "").toUpperCase();
    const billTotal = Number(bill.total || 0);
    const billPaid = Number(bill.paid_amount ?? bill.paidAmount ?? 0);
    const isCurrentlyPaid = currentStatus === "PAID" || (billTotal > 0 && billPaid >= billTotal);

    const targetStatus = isCurrentlyPaid ? "UNPAID" : "PAID";
    const targetPaidAmount = isCurrentlyPaid ? 0 : billTotal;
    const targetPaymentMode = isCurrentlyPaid ? "UNPAID" : "CASH";

    // Instant optimistic UI update
    const prevReports = [...reports];
    setReports((prev: any[]) =>
      prev.map((r) => {
        if (r.id === rep.id) {
          return {
            ...r,
            bill: r.bill
              ? {
                ...r.bill,
                status: targetStatus,
                paid_amount: targetPaidAmount,
                paidAmount: targetPaidAmount,
              }
              : {
                id: billId,
                status: targetStatus,
                total: billTotal,
                paid_amount: targetPaidAmount,
                paidAmount: targetPaidAmount,
              },
          };
        }
        return r;
      })
    );

    try {
      setUpdatingReportBillId(rep.id);
      const res = await fetchFromLaravel(`/bills/${billId}`, {
        method: "PUT",
        body: JSON.stringify({
          status: targetStatus,
          paid_amount: targetPaidAmount,
          payment_mode: targetPaymentMode,
        }),
      });

      if (res && (res.id || res.custom_id)) {
        toast({
          title: targetStatus === "PAID" ? "Payment Marked as PAID" : "Payment Marked as UNPAID",
          description:
            targetStatus === "PAID"
              ? `Report #${rep.custom_id || rep.customId} payment received (₹${billTotal.toFixed(2)}).`
              : `Report #${rep.custom_id || rep.customId} payment marked as pending due.`,
          variant: targetStatus === "PAID" ? "success" : "info",
        });

        try {
          const cached = localStorage.getItem("lis_cached_reports");
          if (cached) {
            const list = JSON.parse(cached);
            const updated = list.map((item: any) =>
              item.id === rep.id
                ? {
                  ...item,
                  bill: item.bill
                    ? { ...item.bill, status: targetStatus, paid_amount: targetPaidAmount, paidAmount: targetPaidAmount }
                    : item.bill,
                }
                : item
            );
            localStorage.setItem("lis_cached_reports", JSON.stringify(updated));
          }
        } catch { }
      } else {
        fetchReports(false, activeDateRef.current);
      }
    } catch (err: any) {
      console.error("Failed to update report payment status:", err);
      setReports(prevReports);
      toast({
        title: "Update Failed",
        description: err?.message || "Could not update payment status. Please try again.",
        variant: "error",
      });
    } finally {
      setUpdatingReportBillId(null);
    }
  };

  // Merge live search results with in-memory reports
  const candidateReports = useMemo(() => {
    if (searchResults && search.trim().length >= 2) {
      const map = new Map<string, any>();
      searchResults.forEach((r: any) => {
        if (r?.id) map.set(String(r.id), r);
      });
      safeReports.forEach((r: any) => {
        if (r?.id && !map.has(String(r.id))) {
          map.set(String(r.id), r);
        }
      });
      return Array.from(map.values());
    }
    return safeReports;
  }, [safeReports, searchResults, search]);

  const filteredReports = candidateReports.filter((r: any) => {
    if (!r) return false;
    const rawResults = Array.isArray(r?.results) ? r.results : [];
    if (rawResults.length > 0) {
      const reportable = filterReportableResults(rawResults, resolveExcludedReportDepartments(r));
      if (reportable.length === 0) {
        return false; // Hide pure Billing-Only bookings (e.g. USG-only) from Reports worklist
      }
    }
    const patName = formatPatientListDisplayName(r.patient?.name, r.patient?.designation);
    const rawPatName = r.patient?.name || "";
    const patPhone = String(r.patient?.phone || "");
    const cleanPhone = patPhone.replace(/\D/g, "");
    const patId = String(r.patient?.custom_id || r.patient?.customId || r.patient?.id || "");
    const repId = String(r.custom_id || r.customId || r.id || "");
    const billId = String(r.bill?.custom_id || r.bill?.customId || "");
    const vialBarcode = String(r.patient?.vial_barcode || r.patient?.vialBarcode || r.vial_barcode || "");
    const repDate = getRecordLocalDate(r.createdAt || r.created_at);

    const q = search.toLowerCase().trim();
    const cleanQ = q.replace(/\D/g, "");

    const matchesSearch = !q ||
      patName.toLowerCase().includes(q) ||
      rawPatName.toLowerCase().includes(q) ||
      patPhone.includes(q) ||
      (cleanQ.length >= 3 && cleanPhone.includes(cleanQ)) ||
      patId.toLowerCase().includes(q) ||
      repId.toLowerCase().includes(q) ||
      billId.toLowerCase().includes(q) ||
      vialBarcode.toLowerCase().includes(q) ||
      String(r.patient?.uhid || "").toLowerCase().includes(q) ||
      String(r.patient?.ref_doctor || r.patient?.refDoctor || "").toLowerCase().includes(q) ||
      String(r.patient?.abha_number || r.patient?.abhaNumber || "").toLowerCase().includes(q) ||
      String(r.patient?.abha_address || r.patient?.abhaAddress || "").toLowerCase().includes(q);

    const isRepRejected = r.status === "REJECTED" || r.meta?.sample_status === "REJECTED" || r.patient?.meta?.sample_status === "REJECTED";
    const repTestProgress = summarizeReportTestProgress(r);
    const isRepPartial =
      !isRepRejected &&
      repTestProgress.totalTests > 1 &&
      repTestProgress.approvedCount > 0 &&
      repTestProgress.approvedCount < repTestProgress.totalTests;

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "REJECTED" && isRepRejected) ||
      (statusFilter === "PARTIAL" && isRepPartial) ||
      (!isRepRejected && (
        statusFilter === "NEW"
          ? r.status === "NEW" || r.status === "PENDING"
          : statusFilter === "IN_PROGRESS"
            ? r.status === "IN_PROGRESS" || r.status === "PROCESSING" || r.status === "COLLECTED"
            : statusFilter === "FINAL"
              ? r.status === "FINAL"
              : statusFilter === "APPROVED"
                ? r.status === "COMPLETED" || r.status === "APPROVED" || r.status === "FINAL"
                : r.status === statusFilter
      ));
    const repSource = getReportSource(r);
    const matchesSource = sourceFilter === "ALL" || repSource === sourceFilter;
    const rawDateStr = String(r.createdAt || r.created_at || "");

    // When searching, bypass date restriction!
    const matchesDate = dateMode === "range"
      ? (q.length > 0 || ((!startDate || repDate >= startDate) && (!endDate || repDate <= endDate)))
      : (q.length > 0 || (filterDate ? (repDate === filterDate || rawDateStr.startsWith(filterDate)) : true));

    return matchesSearch && matchesStatus && matchesSource && matchesDate;
  });

  const sortedReports = useMemo(() => {
    return [...filteredReports].sort((a: any, b: any) => {
      const dateA = a.created_at || a.createdAt || "";
      const dateB = b.created_at || b.createdAt || "";
      const timeA = dateA ? new Date(dateA).getTime() : 0;
      const timeB = dateB ? new Date(dateB).getTime() : 0;

      if (timeA !== timeB && !isNaN(timeA) && !isNaN(timeB)) {
        return sortOrder === "oldest" ? timeA - timeB : timeB - timeA;
      }

      const idA = Number(a.id) || 0;
      const idB = Number(b.id) || 0;
      if (idA !== idB) {
        return sortOrder === "oldest" ? idA - idB : idB - idA;
      }

      return 0;
    });
  }, [filteredReports, sortOrder]);

  const totalRows = sortedReports.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));
  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentRows = sortedReports.slice(indexOfFirstRow, indexOfLastRow);
  const flattenedTestRows = useMemo(() => flattenReportsToTestRows(currentRows), [currentRows]);

  const isAllCurrentPageSelected =
    currentRows.length > 0 &&
    currentRows.every((r: any) => selectedIds.includes(r.id));

  const toggleSelectAllCurrentPage = () => {
    if (isAllCurrentPageSelected) {
      const pageIdSet = new Set(currentRows.map((r: any) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      const newSet = new Set(selectedIds);
      currentRows.forEach((r: any) => newSet.add(r.id));
      setSelectedIds(Array.from(newSet));
    }
  };

  const toggleSelectReport = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenBatchPrint = () => {
    if (selectedIds.length === 0) return;
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("lis_batch_print_ids", JSON.stringify(selectedIds));
        const matched = reports.filter((r) => selectedIds.includes(r.id));
        if (matched.length > 0) {
          sessionStorage.setItem("lis_batch_print_initial_data", JSON.stringify(matched));
        }
      }
    } catch { }
    const url = `/dashboard/reports/batch-print?ids=${selectedIds.join(",")}`;
    window.open(url, "_blank");
  };

  useEffect(() => { setCurrentPage(1); }, [search, statusFilter, sourceFilter, dateMode, filterDate, startDate, endDate, sortOrder]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setSourceFilter("ALL");
    setFilterDate("");
    setStartDate("");
    setEndDate("");
    setSortOrder("oldest");
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("lis_reports_filter_date", "");
      } catch { }
    }
  };
  const hasFilters = search || statusFilter !== "ALL" || sourceFilter !== "ALL" || (dateMode === "range" ? Boolean(startDate || endDate) : Boolean(filterDate)) || sortOrder !== "oldest";
  const activeFilterCount =
    (statusFilter !== "ALL" ? 1 : 0) +
    (sourceFilter !== "ALL" ? 1 : 0) +
    ((dateMode === "range" ? Boolean(startDate || endDate) : Boolean(filterDate)) ? 1 : 0) +
    (sortOrder !== "recent" ? 1 : 0);

  const renderStatusBadges = (rep: any, rawResults: any[]) => {
    const abnormalCount = rawResults.filter((r: any) => r.isAbnormal || r.is_abnormal).length;
    const isRejected = rep.status === "REJECTED" || rep.meta?.sample_status === "REJECTED" || rep.patient?.meta?.sample_status === "REJECTED";
    const rejectionReason = rep.meta?.rejection_reason || rep.patient?.meta?.rejection_reason || "Sample Rejected";

    if (isRejected) {
      return (
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-rose-500/12 text-rose-700 dark:text-rose-400 border border-rose-500/30">
            <ForbiddenCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Sample Rejected</span>
          </span>
          <p className="text-[11px] font-medium text-rose-700 dark:text-rose-400 leading-tight">
            {rejectionReason}
          </p>
          {isB2B && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/25">
              Fresh sample required
            </span>
          )}
        </div>
      );
    }

    const isApproved = rep.status === "APPROVED" || rep.status === "COMPLETED";
    const isFinal = rep.status === "FINAL";
    const isInProgress = rep.status === "IN_PROGRESS";
    const testProgress = summarizeReportTestProgress(rep);
    const hasPartialApproval =
      testProgress.totalTests > 1 &&
      testProgress.approvedCount > 0 &&
      testProgress.approvedCount < testProgress.totalTests;

    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        {isApproved ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
            <CheckCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>APPROVED</span>
          </span>
        ) : isFinal ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-blue-500/12 text-blue-700 dark:text-blue-400 border border-blue-500/25">
            <CheckCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>FINAL</span>
          </span>
        ) : isInProgress ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
            <ClockCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>IN PROGRESS</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25">
            <span>NEW</span>
          </span>
        )}
        {hasPartialApproval && (
          <span
            className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 whitespace-nowrap tabular-nums"
            title={`${testProgress.approvedCount} of ${testProgress.totalTests} tests approved`}
          >
            <span>{testProgress.approvedCount}/{testProgress.totalTests} Approved</span>
          </span>
        )}
        {(isApproved || isFinal) && abnormalCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive border border-destructive/25 whitespace-nowrap tabular-nums">
            <DangerTriangleLinear className="h-3 w-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>{abnormalCount} abnormal</span>
          </span>
        )}
        {(rep.abdm_status === "LINKED" || rep.abdmStatus === "LINKED") && (
          <span
            className="inline-flex items-center gap-1 rounded bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300 border border-teal-500/25 whitespace-nowrap"
            title="ABDM M2 Care Context Linked & FHIR Record Pushed"
          >
            <ShieldCheckLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>ABDM M2</span>
          </span>
        )}
        {isB2B && (
          <span
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-border text-[11px] font-mono font-bold whitespace-nowrap tabular-nums"
            title={
              rep.status === "NEW"
                ? "SNR: Sample Not Received at Central Lab"
                : rep.status === "IN_PROGRESS" || rep.status === "PROCESSING"
                  ? "O: Ongoing Testing in Lab"
                  : isApproved || isFinal
                    ? "R: Report Ready"
                    : "Stage"
            }
          >
            {isApproved || isFinal
              ? "[R]"
              : rep.status === "IN_PROGRESS" || rep.status === "PROCESSING"
                ? "[O]"
                : rep.meta?.is_outsourced
                  ? "[OR]"
                  : "[SNR]"}
            {rep.created_at || rep.createdAt ? (() => {
              const mins = Math.max(1, Math.round((Date.now() - new Date(rep.created_at || rep.createdAt).getTime()) / 60000));
              if (mins < 60) return ` · ${mins}m`;
              const hrs = Math.round(mins / 60);
              return hrs < 48 ? ` · ${hrs}h` : ` · ${Math.round(hrs / 24)}d`;
            })() : ""}
          </span>
        )}
        {isB2B && (isApproved || isFinal) && (
          rep.is_b2b_paid || rep.isB2bPaid ? (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 whitespace-nowrap">
              <CheckCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>Paid & Unlocked</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground border border-border whitespace-nowrap tabular-nums">
              Rate: ₹{Number(rep.b2b_price ?? rep.b2bPrice ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          )
        )}
      </div>
    );
  };

  const renderPaymentBadge = (rep: any) => {
    const isB2BReport = rep.is_b2b_paid || rep.isB2bPaid;
    const bill = rep.bill;
    let isPaid = false;
    let isPartial = false;
    let billTotal = 0;
    let billPaid = 0;

    if (isB2BReport) {
      isPaid = true;
    } else if (bill) {
      billTotal = Number(bill.total || 0);
      billPaid = Number(bill.paid_amount ?? bill.paidAmount ?? 0);
      const bStatus = String(bill.status || "").toUpperCase();
      if (bStatus === "PAID") isPaid = true;
      else if (bStatus === "PARTIAL") isPartial = true;
      else if (billTotal > 0 && billPaid >= billTotal) isPaid = true;
      else if (billPaid > 0) isPartial = true;
    } else if (rep.patient?.meta?.payment_status === "PAID" || rep.meta?.payment_status === "PAID") {
      isPaid = true;
    }

    if (isPaid) {
      return (
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 select-none"
          title="Payment received in full"
        >
          <CheckCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>PAID</span>
        </span>
      );
    }
    if (isPartial) {
      return (
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 select-none"
          title="Partial payment received"
        >
          <ClockCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>PARTIAL</span>
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-rose-500/12 text-rose-700 dark:text-rose-400 border border-rose-500/30 select-none"
        title="Payment pending"
      >
        <DangerCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span>UNPAID</span>
      </span>
    );
  };

  const renderRowActions = (rep: any, isMobileCard = false) => {
    const isRejected = rep.status === "REJECTED" || rep.meta?.sample_status === "REJECTED" || rep.patient?.meta?.sample_status === "REJECTED";
    if (isRejected) {
      return (
        <div className={`flex items-center ${isMobileCard ? "justify-start" : "justify-end"}`}>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-md border border-rose-500/25 whitespace-nowrap">
            <ForbiddenCircleLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Sample Rejected</span>
          </span>
        </div>
      );
    }

    const btnHeight = isMobileCard ? "min-h-[44px] flex-1" : "h-8 px-2";
    const desktopPrimaryW = isMobileCard ? "" : "md:w-[84px] justify-center";
    const desktopPrintW = isMobileCard ? "" : (isB2B || isReadOnly ? "lg:w-[88px]" : "lg:w-[84px]") + " justify-center";
    const desktopWhatsappW = isMobileCard ? "" : "xl:w-[98px] justify-center";

    return (
      <div className={isMobileCard ? "flex items-center justify-between gap-2 w-full" : "flex items-center justify-end gap-1.5 whitespace-nowrap"}>
        {canEnterOrApproveReports && (
          <Link href={`/dashboard/reports/${rep.id}/edit`} className={isMobileCard ? "flex-1" : "shrink-0"}>
            <Button
              size="sm"
              className={`${btnHeight} ${desktopPrimaryW} ${isMobileCard ? "w-full" : ""} gap-1.5 font-semibold text-xs cursor-pointer rounded-md`}
              title="Enter Results"
            >
              <PenNewSquareLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span className={isMobileCard ? "" : "hidden md:inline"}>Results</span>
            </Button>
          </Link>
        )}
        {canPrintReports && (
          <div className={isMobileCard ? "flex items-center gap-1.5 flex-1" : "flex items-center gap-1"}>
            <Button
              type="button"
              variant={isPartnerOrCC || isReadOnly ? "default" : "outline"}
              size="sm"
              onClick={() => triggerPrint(rep, null, null)}
              disabled={printingId === rep.id}
              className={`${btnHeight} ${desktopPrintW} gap-1.5 font-semibold text-xs rounded-md cursor-pointer shrink-0 ${isPartnerOrCC || isReadOnly ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border border-border hover:bg-muted text-foreground"}`}
              title={isPartnerOrCC && !(rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED") ? "Report is awaiting final approval from central lab" : "Print / View report"}
            >
              {printingId === rep.id ? (
                <RestartLinear className="h-3.5 w-3.5 animate-spin shrink-0" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <PrinterLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span className={isMobileCard ? "tabular-nums" : "hidden lg:inline tabular-nums"}>
                {isB2B
                  ? rep.is_b2b_paid || rep.isB2bPaid
                    ? "Print"
                    : (rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED")
                      ? `₹${Number(rep.b2b_price ?? rep.b2bPrice ?? 0).toLocaleString("en-IN")}`
                      : "Awaiting"
                  : isCollectionCenter
                    ? (rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED")
                      ? "Print"
                      : "Awaiting"
                    : isReadOnly
                      ? "View PDF"
                      : "Print"}
              </span>
            </Button>
            {isB2B && (rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED") && (
              <>
                <button
                  type="button"
                  onClick={() => triggerPrint(rep, null, true)}
                  className="hidden sm:inline-flex items-center px-2 h-8 rounded-md border border-border bg-card hover:bg-muted text-[11px] font-semibold text-foreground cursor-pointer"
                  title="Print with Letterhead"
                >
                  LH
                </button>
                <button
                  type="button"
                  onClick={() => triggerPrint(rep, null, false)}
                  className="hidden sm:inline-flex items-center px-2 h-8 rounded-md border border-border bg-card hover:bg-muted text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Print on Plain Paper (No Header)"
                >
                  Plain
                </button>
              </>
            )}
          </div>
        )}
        {!isReadOnly && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => triggerWhatsApp(rep)}
            disabled={sendingWhatsAppId === rep.id}
            className={`${btnHeight} ${desktopWhatsappW} gap-1.5 font-semibold text-xs rounded-md cursor-pointer shrink-0 border-emerald-600/35 bg-emerald-500/8 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15 transition-colors disabled:opacity-60 disabled:cursor-not-allowed`}
            title="Send report directly to patient's WhatsApp"
          >
            <ChatRoundLineLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className={isMobileCard ? "" : "hidden xl:inline"}>WhatsApp</span>
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4" suppressHydrationWarning>
      {/* Calm Workbench Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            {isCollectionCenter ? "Diagnostic Archives" : isReceptionist ? "Patient Reports" : "Reports"}
          </h1>
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-muted text-xs font-medium text-muted-foreground tabular-nums">
            {totalRows} {totalRows === 1 ? "report" : "reports"}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center rounded-md border border-border bg-muted/60 p-0.5"
            role="group"
            aria-label="Reports view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode("grouped")}
              className={`min-h-[34px] md:min-h-0 md:h-7 px-2.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "grouped"
                  ? "bg-background text-foreground border border-border/80 shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Report-Wise
            </button>
            <button
              type="button"
              onClick={() => setViewMode("test_wise")}
              className={`min-h-[34px] md:min-h-0 md:h-7 px-2.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "test_wise"
                  ? "bg-background text-foreground border border-border/80 shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Test-Wise
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchReports(true)}
            disabled={isFetching}
            className="min-h-[44px] md:min-h-0 md:h-9 px-3 gap-2 rounded-md text-xs font-semibold cursor-pointer border-border"
            title="Refresh latest reports from server"
          >
            <RefreshLinear className={`h-4 w-4 ${isFetching ? "animate-spin text-primary" : ""}`} strokeWidth={1.5} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {outstandingLock?.isLocked && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-400">
              <DangerTriangleLinear className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Outstanding Balance Pending</p>
              <p className="text-xs text-muted-foreground leading-snug tabular-nums">
                ₹{outstandingLock.outstandingBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })} due — reports are visible but printing requires wallet recharge.
              </p>
            </div>
          </div>
          <Link href="/dashboard/wallet">
            <Button
              size="sm"
              className="bg-amber-700 hover:bg-amber-800 text-white font-semibold text-xs min-h-[44px] md:min-h-0 md:h-8 px-3 rounded-md shrink-0 gap-1.5 cursor-pointer"
            >
              <WalletLinear className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              Recharge Wallet
            </Button>
          </Link>
        </div>
      )}

      {reportLockMessage && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-300">
          <ForbiddenCircleLinear className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="font-semibold">{reportLockMessage}</span>
        </div>
      )}

      {isB2B && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { key: "ALL", label: "All", count: safeReports.length },
            { key: "APPROVED", label: "Complete", count: safeReports.filter((r: any) => ["APPROVED", "FINAL", "COMPLETED"].includes(String(r.status || "").toUpperCase())).length },
            { key: "PARTIAL", label: "Partially Complete", count: safeReports.filter((r: any) => { const p = summarizeReportTestProgress(r); return p.totalTests > 1 && p.approvedCount > 0 && p.approvedCount < p.totalTests; }).length },
            { key: "IN_PROGRESS", label: "Pending / Lab", count: safeReports.filter((r: any) => ["IN_PROGRESS", "PROCESSING", "COLLECTED"].includes(String(r.status || "").toUpperCase())).length },
            { key: "NEW", label: "Sample Pending", count: safeReports.filter((r: any) => ["NEW", "PENDING"].includes(String(r.status || "").toUpperCase())).length },
            { key: "REJECTED", label: "Rejected", count: safeReports.filter((r: any) => r.status === "REJECTED" || r.meta?.sample_status === "REJECTED").length },
          ].map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setCurrentPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-foreground border-border hover:bg-muted"
                }`}
              >
                <span>{tab.label}</span>
                <span className={`font-mono tabular-nums px-1.5 py-0.2 rounded text-[11px] ${active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <>
        {/* Compact Search & Responsive Filters */}
        <div className="bg-card border border-border rounded-lg p-3 sm:p-4 space-y-3">
          {/* Row 1: Search + Mobile Filters Toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              {isSearching ? (
                <RestartLinear className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-spin" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <MagnifierLinear className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
              )}
              <Input
                placeholder="Search report ID, patient name, phone, PID, barcode, invoice ID…"
                aria-label="Search reports"
                className={`pl-9 ${search ? "pr-10" : "pr-3"} h-11 md:h-9 text-base md:text-xs rounded-md`}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(""); setSearchResults(null); setCurrentPage(1); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-foreground hover:text-foreground rounded cursor-pointer"
                  aria-label="Clear search"
                  title="Clear search"
                >
                  <CloseLinear className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              )}
            </div>

            <Button
              type="button"
              variant={showMobileFilters || activeFilterCount > 0 ? "default" : "outline"}
              onClick={() => setShowMobileFilters((prev) => !prev)}
              aria-expanded={showMobileFilters}
              className="md:hidden min-h-[44px] px-3 rounded-md text-xs font-semibold gap-1.5 shrink-0"
            >
              <Tuning2Linear className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
            </Button>
          </div>

          {/* Row 2: Date, Status, Source, Sort (always visible on md+, collapsible on phones) */}
          <div className={`${showMobileFilters ? "flex" : "hidden md:flex"} flex-col md:flex-row flex-wrap items-stretch md:items-end gap-3 pt-1 md:pt-0`}>
            <DateFilterRibbon
              className="min-w-0 max-w-full overflow-x-auto pb-0.5"
              dateMode={dateMode}
              onDateModeChange={(m) => { setDateMode(m); setCurrentPage(1); }}
              singleDate={filterDate}
              onSingleDateChange={(d) => {
                const cleanD = (d && d !== "null" && d !== "undefined") ? d : "";
                activeDateRef.current = cleanD;
                const cached = getCachedReportsForDate(cleanD);
                if (cached && cached.length > 0) {
                  setReports(cached);
                  setLoading(false);
                  setIsFetching(false);
                } else {
                  setReports([]);
                  setLoading(true);
                  setIsFetching(true);
                }
                setFilterDate(cleanD);
                setCurrentPage(1);
                if (typeof window !== "undefined") {
                  try { sessionStorage.setItem("lis_reports_filter_date", cleanD); } catch { }
                }
              }}
              startDate={startDate}
              onStartDateChange={(d) => { setStartDate(d); setCurrentPage(1); }}
              endDate={endDate}
              onEndDateChange={(d) => { setEndDate(d); setCurrentPage(1); }}
              onShiftSingleDate={shiftDate}
            />

            {/* Status Dropdown */}
            <div className="space-y-1 w-full md:w-[165px]">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground block">
                Status
              </label>
              <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val)}>
                <SelectTrigger className="h-11 md:h-9 w-full rounded-md bg-background border border-border font-medium text-sm md:text-xs cursor-pointer">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent className="rounded-md border border-border bg-popover p-1">
                  <SelectItem value="ALL" className="rounded text-xs font-medium py-2 cursor-pointer">All Statuses</SelectItem>
                  <SelectItem value="NEW" className="rounded text-xs font-medium py-2 cursor-pointer text-sky-700 dark:text-sky-300">New</SelectItem>
                  <SelectItem value="IN_PROGRESS" className="rounded text-xs font-medium py-2 cursor-pointer text-amber-800 dark:text-amber-300">In Progress</SelectItem>
                  <SelectItem value="FINAL" className="rounded text-xs font-medium py-2 cursor-pointer text-blue-700 dark:text-blue-300">Final</SelectItem>
                  <SelectItem value="APPROVED" className="rounded text-xs font-medium py-2 cursor-pointer text-emerald-700 dark:text-emerald-400">Approved</SelectItem>
                  <SelectItem value="REJECTED" className="rounded text-xs font-medium py-2 cursor-pointer text-rose-700 dark:text-rose-400">Sample Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Lab / Source Dropdown */}
            <div className="space-y-1 w-full md:w-[195px]">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground block">
                Lab / Source
              </label>
              <Select value={sourceFilter} onValueChange={(val: any) => setSourceFilter(val)}>
                <SelectTrigger className="h-11 md:h-9 w-full rounded-md bg-background border border-border font-medium text-sm md:text-xs cursor-pointer">
                  <SelectValue placeholder="All Labs / Sources" />
                </SelectTrigger>
                <SelectContent className="rounded-md border border-border bg-popover p-1">
                  <SelectItem value="ALL" className="rounded text-xs font-medium py-2 cursor-pointer">All Labs (All Reports)</SelectItem>
                  <SelectItem value="MAIN_LAB" className="rounded text-xs font-medium py-2 cursor-pointer text-blue-700 dark:text-blue-300">Main Lab (In-House)</SelectItem>
                  <SelectItem value="B2B" className="rounded text-xs font-medium py-2 cursor-pointer">All B2B (Partners)</SelectItem>
                  <SelectItem value="COLLECTION_CENTER" className="rounded text-xs font-medium py-2 cursor-pointer text-teal-700 dark:text-teal-300">All CC (Collection Centres)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Sort By Dropdown */}
            <div className="space-y-1 w-full md:w-[145px]">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground block">
                Sort By
              </label>
              <Select value={sortOrder} onValueChange={(val) => setSortOrder(val as "oldest" | "recent")}>
                <SelectTrigger className="h-11 md:h-9 w-full rounded-md bg-background border border-border font-medium text-sm md:text-xs cursor-pointer">
                  <SelectValue placeholder="Sort order" />
                </SelectTrigger>
                <SelectContent className="rounded-md border border-border bg-popover p-1">
                  <SelectItem value="recent" className="rounded text-xs font-medium py-2 cursor-pointer">Recent First</SelectItem>
                  <SelectItem value="oldest" className="rounded text-xs font-medium py-2 cursor-pointer">Oldest First</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hasFilters && (
              <Button
                type="button"
                onClick={clearFilters}
                variant="outline"
                className="min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-md text-xs font-semibold gap-1.5 border border-border hover:border-destructive/40 hover:text-destructive hover:bg-destructive/5 cursor-pointer w-full md:w-auto flex items-center justify-center"
              >
                <CloseLinear className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Clear Filters</span>
              </Button>
            )}
          </div>
        </div>

        {/* Bulk Selection Action Bar */}
        {selectedIds.length > 0 && (
          <div className="bg-primary/8 border border-primary/25 rounded-lg p-3 sm:px-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center font-semibold text-xs tabular-nums">
                {selectedIds.length}
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground tabular-nums">
                  {selectedIds.length} {selectedIds.length === 1 ? "Report" : "Reports"} Selected
                </p>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  Print selected patient reports together in one printer queue
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sortedReports.length > currentRows.length && selectedIds.length < sortedReports.length && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds(sortedReports.map((r: any) => r.id))}
                  className="min-h-[44px] md:min-h-0 md:h-9 text-xs text-primary hover:text-primary font-semibold cursor-pointer tabular-nums"
                >
                  Select all {sortedReports.length} reports
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds([])}
                className="min-h-[44px] md:min-h-0 md:h-9 text-xs text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
              >
                <CloseLinear className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Clear
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenBatchPrint}
                className="min-h-[44px] md:min-h-0 md:h-9 px-3.5 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-2 cursor-pointer tabular-nums"
              >
                <PrinterLinear className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Print Selected ({selectedIds.length})</span>
              </Button>
            </div>
          </div>
        )}

        {/* Worklist Container */}
        <div className="w-full max-w-full bg-card border border-border rounded-lg overflow-hidden relative">
          {isFetching && (
            <div className="w-full h-1 bg-muted/60 overflow-hidden relative shrink-0">
              <div className="h-full bg-primary w-2/3 transition-transform duration-300" />
            </div>
          )}
          {isFetching && safeReports.length > 0 && (
            <div className="absolute top-2.5 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-background border border-primary/30 text-[11px] font-semibold text-primary pointer-events-none">
              <RestartLinear className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} aria-hidden="true" />
              <span className="tabular-nums">Refreshing {dateMode === "range" ? `${startDate} to ${endDate}` : (filterDate || "all records")}…</span>
            </div>
          )}

          {loading && safeReports.length === 0 ? (
            <>
              {/* Mobile Skeleton Cards */}
              <div className="md:hidden divide-y divide-border">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-4 w-24 rounded shimmer-gradient" />
                      <div className="h-5 w-20 rounded shimmer-gradient" />
                    </div>
                    <div className="h-4 w-40 rounded shimmer-gradient" />
                    <div className="h-9 w-full rounded shimmer-gradient" />
                  </div>
                ))}
              </div>
              {/* Desktop Skeleton Table */}
              <div className="hidden md:block w-full max-w-full overflow-x-auto table-responsive-container">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border">
                      <th className="w-10 px-2 py-2.5 text-center">
                        <div className="h-4 w-4 rounded bg-muted/60 mx-auto" />
                      </th>
                      {["Report ID", "Patient", "Tests", "Status", "Payment", "Received", "Actions"].map((h, i) => (
                        <th key={h + i} className={`px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap ${h === "Tests" ? "hidden md:table-cell" : h === "Received" ? "hidden lg:table-cell" : ""} ${h === "Actions" ? "text-right" : ""}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <tr key={idx}>
                        <td className="w-10 px-2 py-2.5 text-center"><div className="h-4 w-4 rounded shimmer-gradient mx-auto" /></td>
                        <td className="px-3.5 py-2.5"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                        <td className="px-3.5 py-2.5"><div className="h-4 w-28 rounded shimmer-gradient" /></td>
                        <td className="px-3.5 py-2.5 hidden md:table-cell"><div className="h-4 w-24 rounded shimmer-gradient" /></td>
                        <td className="px-3.5 py-2.5"><div className="h-5 w-20 rounded shimmer-gradient" /></td>
                        <td className="px-3.5 py-2.5"><div className="h-5 w-16 rounded shimmer-gradient" /></td>
                        <td className="px-3.5 py-2.5 hidden lg:table-cell"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                        <td className="px-3.5 py-2.5 text-right"><div className="h-7 w-24 rounded shimmer-gradient ml-auto" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : sortedReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2 px-4 text-center">
              <FilterLinear className="h-9 w-9 opacity-30 mb-1" strokeWidth={1.5} aria-hidden="true" />
              {filterDate ? (
                <>
                  <p className="text-sm font-semibold text-foreground">
                    No reports found for {filterDate === getTodayStr() ? "Today" : filterDate}.
                  </p>
                  <p className="text-xs text-muted-foreground max-w-sm">
                    No diagnostic investigations were booked on this date. Switch to all dates to inspect earlier reports.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFilterDate("")}
                    className="mt-2 min-h-[44px] md:min-h-0 md:h-9 text-xs font-semibold rounded-md"
                  >
                    View All Reports
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-foreground">No reports match your criteria.</p>
                  <p className="text-xs text-muted-foreground">Try clearing filters or searching by patient name, PID, or phone.</p>
                  {hasFilters && (
                    <Button variant="outline" size="sm" onClick={clearFilters} className="mt-2 min-h-[44px] md:min-h-0 md:h-9 text-xs rounded-md">
                      Clear All Filters
                    </Button>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              {viewMode === "grouped" ? (
                <>
                  {/* Phone Card Worklist (<768px) — zero horizontal clipping */}
                  <div className={`md:hidden divide-y divide-border ${isFetching && safeReports.length > 0 ? "opacity-60 pointer-events-none" : ""}`}>
                    {currentRows.map((rep: any) => {
                      const isSelected = selectedIds.includes(rep.id);
                      const resultsList = getDistinctReportTests(rep);
                      const testProgress = summarizeReportTestProgress(rep);
                      const isExpanded = expandedReportIds.has(rep.id);
                      const rawResults = Array.isArray(rep.results) ? rep.results : [];
                      const patName = formatPatientListDisplayName(rep.patient?.name, rep.patient?.designation);
                      const repId = rep.custom_id || rep.customId || "REP";
                      const repDate = rep.created_at || rep.createdAt;

                      return (
                        <article
                          key={rep.id}
                          className={`p-3.5 space-y-2.5 ${isSelected ? "bg-primary/5" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="min-w-[36px] min-h-[36px] flex items-center justify-center -ml-1">
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={() => toggleSelectReport(rep.id)}
                                  aria-label={`Select report ${repId}`}
                                />
                              </div>
                              <div className="min-w-0">
                                <span className="font-mono text-xs font-bold text-primary tabular-nums block">{repId}</span>
                                <p className="font-semibold text-sm text-foreground truncate" title={patName}>{patName}</p>
                              </div>
                            </div>
                            <div className="shrink-0">{renderPaymentBadge(rep)}</div>
                          </div>

                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            {renderStatusBadges(rep, rawResults)}
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {repDate ? new Date(repDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "N/A"}
                            </span>
                          </div>

                          {resultsList.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {canEnterOrApproveReports && resultsList[0].id !== "pkg" ? (
                                <Link
                                  href={`/dashboard/reports/${rep.id}/edit?testId=${encodeURIComponent(resultsList[0].id)}`}
                                  className="notranslate inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-muted text-foreground border border-border max-w-[200px] truncate hover:border-primary/50"
                                  translate="no"
                                >
                                  {resultsList[0].name}
                                </Link>
                              ) : (
                                <span
                                  className="notranslate inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-muted text-foreground border border-border max-w-[200px] truncate"
                                  translate="no"
                                >
                                  {resultsList[0].name}
                                </span>
                              )}
                              {testProgress.tests.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => toggleExpandReport(rep.id)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-primary/10 text-primary border border-primary/25 cursor-pointer tabular-nums"
                                >
                                  <AltArrowRightLinear className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-90" : ""}`} strokeWidth={1.75} aria-hidden="true" />
                                  <span>{isExpanded ? "Hide Tests" : `${testProgress.tests.length} Tests`}</span>
                                </button>
                              )}
                            </div>
                          )}

                          {isExpanded && testProgress.tests.length > 1 && (
                            <div className="rounded-md border border-border bg-muted/25 divide-y divide-border/60">
                              {testProgress.tests.map((t) => (
                                <div key={t.id} className="px-2.5 py-2 flex items-center justify-between gap-2">
                                  <div className="min-w-0 space-y-1">
                                    <p className="text-xs font-medium text-foreground truncate notranslate" translate="no" title={t.name}>
                                      {t.name}
                                    </p>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <ReportsTestStatusPill status={t.status} hasAbnormal={t.hasAbnormal} compact />
                                      {t.totalCount > 0 && (
                                        <span className="text-[11px] text-muted-foreground tabular-nums">
                                          {t.filledCount}/{t.totalCount}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {canEnterOrApproveReports && (
                                      <Link href={`/dashboard/reports/${rep.id}/edit?testId=${encodeURIComponent(t.id)}`}>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-8 w-[82px] justify-center px-2 gap-1 text-xs font-semibold cursor-pointer border-primary/35 text-primary hover:bg-primary/10"
                                          title={`Enter or approve only ${t.name}`}
                                        >
                                          <PenNewSquareLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                          <span>Entry</span>
                                        </Button>
                                      </Link>
                                    )}
                                    {canPrintReports && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => triggerPrint(rep, [t.id])}
                                        className="h-8 w-[82px] justify-center px-2 gap-1 text-xs font-semibold cursor-pointer border-border"
                                        title={`Print ${t.name}`}
                                      >
                                        <PrinterLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Print</span>
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {renderRowActions(rep, true)}
                        </article>
                      );
                    })}
                  </div>

                  {/* Tablet & Desktop Table (>=768px) */}
                  <div className={`hidden md:block w-full max-w-full overflow-x-auto table-responsive-container transition-opacity duration-200 ${isFetching && safeReports.length > 0 ? "opacity-60 pointer-events-none" : ""}`}>
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border">
                          <th className="w-9 px-2 py-2.5 text-center">
                            <Checkbox
                              checked={isAllCurrentPageSelected}
                              onCheckedChange={toggleSelectAllCurrentPage}
                              aria-label="Select all reports on this page"
                            />
                          </th>
                          {["Report ID", "Patient", "Tests", "Status", "Payment", "Received", "Actions"].map((h, i) => (
                            <th key={h + i} className={`px-2.5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap ${h === "Tests" ? "hidden md:table-cell" : h === "Received" ? "hidden lg:table-cell" : ""} ${h === "Actions" ? "text-right" : ""}`}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {currentRows.map((rep: any) => {
                          const isSelected = selectedIds.includes(rep.id);
                          const distinctTests = getDistinctReportTests(rep);
                          const testProgress = summarizeReportTestProgress(rep);
                          const isExpanded = expandedReportIds.has(rep.id);
                          const resultsList = distinctTests.map((dt) => {
                            const match = testProgress.tests.find((tp) => tp.id === dt.id);
                            return match ? { ...dt, status: match.status, filledCount: match.filledCount, totalCount: match.totalCount } : dt;
                          });
                          const rawResults = Array.isArray(rep.results) ? rep.results : [];
                          const patName = formatPatientListDisplayName(rep.patient?.name, rep.patient?.designation);
                          const repId = rep.custom_id || rep.customId || "REP";
                          const repDate = rep.created_at || rep.createdAt;
                          const canExpandTests = testProgress.tests.length > 1;

                          return (
                            <React.Fragment key={rep.id}>
                              <tr
                                className={`border-b border-border/60 last:border-0 hover:bg-muted/30 transition-colors ${isSelected ? "bg-primary/5 dark:bg-primary/10" : ""}`}
                              >
                                <td className="w-9 px-2 py-2.5 text-center">
                                  <Checkbox
                                    checked={isSelected}
                                    onCheckedChange={() => toggleSelectReport(rep.id)}
                                    aria-label={`Select report ${repId}`}
                                  />
                                </td>
                                <td className="px-3.5 py-2.5 sm:py-3 font-mono text-xs font-bold text-primary whitespace-nowrap tabular-nums">
                                  <div className="inline-flex items-center gap-1.5">
                                    {canExpandTests ? (
                                      <button
                                        type="button"
                                        onClick={() => toggleExpandReport(rep.id)}
                                        aria-expanded={isExpanded}
                                        aria-label={`${isExpanded ? "Collapse" : "Expand"} ${testProgress.tests.length} individual tests for ${repId}`}
                                        title={`${isExpanded ? "Hide" : "Show"} ${testProgress.tests.length} individual tests`}
                                        className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                      >
                                        <AltArrowRightLinear className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-90 text-primary" : ""}`} strokeWidth={1.75} aria-hidden="true" />
                                      </button>
                                    ) : (
                                      <span className="w-4 inline-block" aria-hidden="true" />
                                    )}
                                    <span>{repId}</span>
                                  </div>
                                </td>
                                <td className="px-2.5 py-2.5">
                                  <p className="font-semibold text-foreground text-xs sm:text-sm tracking-tight truncate max-w-[130px] xl:max-w-[180px]" title={patName}>
                                    {patName}
                                  </p>
                                </td>
                                <td className="px-2.5 py-2.5 hidden md:table-cell whitespace-nowrap">
                                  {resultsList.length === 0 ? (
                                    <span className="text-xs text-muted-foreground italic">No tests</span>
                                  ) : (
                                    <div
                                      className="flex items-center gap-1.5 text-left"
                                      onMouseEnter={(e) => handleOpenPopover(e, repId, resultsList, rep.id)}
                                      onMouseLeave={handleScheduleClosePopover}
                                    >
                                      {canEnterOrApproveReports && resultsList[0].id !== "pkg" ? (
                                        <Link
                                          href={`/dashboard/reports/${rep.id}/edit?testId=${encodeURIComponent(resultsList[0].id)}`}
                                          className="notranslate inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-muted text-foreground border border-border max-w-[130px] truncate hover:border-primary/50 hover:text-primary transition-colors"
                                          title={`Open only ${resultsList[0].name}`}
                                          translate="no"
                                        >
                                          {resultsList[0].name}
                                        </Link>
                                      ) : (
                                        <span
                                          className="notranslate inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-muted text-foreground border border-border max-w-[130px] truncate"
                                          title={resultsList[0].name}
                                          translate="no"
                                        >
                                          {resultsList[0].name}
                                        </span>
                                      )}
                                      {resultsList.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            toggleExpandReport(rep.id);
                                            handleOpenPopover(e, repId, resultsList, rep.id);
                                          }}
                                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/25 hover:bg-primary/20 transition-colors select-none cursor-pointer tabular-nums"
                                          title="Click to expand individual tests"
                                        >
                                          +{resultsList.length - 1} more
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="px-2.5 py-2.5 whitespace-nowrap">
                                  {renderStatusBadges(rep, rawResults)}
                                </td>
                                <td className="px-2.5 py-2.5 whitespace-nowrap">
                                  {renderPaymentBadge(rep)}
                                </td>
                                <td className="px-2.5 py-2.5 text-muted-foreground text-xs hidden lg:table-cell whitespace-nowrap tabular-nums">
                                  {repDate ? new Date(repDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "N/A"}
                                </td>
                                <td className="px-2.5 py-2.5 text-right">
                                  {renderRowActions(rep, false)}
                                </td>
                              </tr>
                              {isExpanded && canExpandTests && testProgress.tests.map((t) => (
                                <tr
                                  key={`${rep.id}-sub-${t.id}`}
                                  className="bg-muted/20 hover:bg-muted/35 border-b border-border/50 text-xs"
                                >
                                  <td className="w-9 px-2 py-2" />
                                  <td className="px-3 py-2 text-muted-foreground font-mono text-[11px] pl-8">↳</td>
                                  <td className="px-2.5 py-2" colSpan={2}>
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-medium text-foreground truncate max-w-[240px] notranslate" translate="no" title={t.name}>
                                        {t.name}
                                      </span>
                                      {t.totalCount > 0 && (
                                        <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                                          ({t.filledCount}/{t.totalCount})
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-2.5 py-2 whitespace-nowrap">
                                    <ReportsTestStatusPill status={t.status} hasAbnormal={t.hasAbnormal} compact />
                                  </td>
                                  <td className="px-2.5 py-2 text-[11px] text-muted-foreground whitespace-nowrap">
                                    {t.category}
                                  </td>
                                  <td className="px-2.5 py-2 hidden lg:table-cell" />
                                  <td className="px-2.5 py-2 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      {canEnterOrApproveReports && (
                                        <Link href={`/dashboard/reports/${rep.id}/edit?testId=${encodeURIComponent(t.id)}`} className="shrink-0">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 w-[84px] justify-center px-2 gap-1.5 text-xs font-semibold rounded cursor-pointer border-primary/35 text-primary hover:bg-primary/10"
                                            title={`Enter or approve only ${t.name}`}
                                          >
                                            <PenNewSquareLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                            <span>Entry</span>
                                          </Button>
                                        </Link>
                                      )}
                                      {canPrintReports && (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          onClick={() => triggerPrint(rep, [t.id])}
                                          disabled={printingId === rep.id}
                                          className="h-7 w-[84px] justify-center px-2 gap-1.5 text-xs font-semibold rounded cursor-pointer border-border shrink-0"
                                          title={`Print only ${t.name}`}
                                        >
                                          <PrinterLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                          <span>Print</span>
                                        </Button>
                                      )}
                                      {!isReadOnly && (
                                        <span className="hidden lg:inline-block w-[32px] xl:w-[98px] shrink-0" aria-hidden="true" />
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <>
                  {/* Phone Test-Wise Worklist (<768px) */}
                  <div className={`md:hidden divide-y divide-border ${isFetching && safeReports.length > 0 ? "opacity-60 pointer-events-none" : ""}`}>
                    {flattenedTestRows.map((tRow) => {
                      const rep = tRow.report;
                      const patName = formatPatientListDisplayName(rep.patient?.name, rep.patient?.designation);
                      const repId = rep.custom_id || rep.customId || "REP";
                      return (
                        <article key={tRow.rowKey} className="p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-primary tabular-nums">{repId}</span>
                                <span className="text-xs font-semibold text-foreground truncate">{patName}</span>
                              </div>
                              <p className="text-sm font-semibold text-foreground mt-0.5 truncate notranslate" translate="no">
                                {tRow.testName}
                              </p>
                            </div>
                            <div className="shrink-0">{renderPaymentBadge(rep)}</div>
                          </div>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <ReportsTestStatusPill status={tRow.status} hasAbnormal={tRow.hasAbnormal} />
                            <span className="text-xs text-muted-foreground">{tRow.category}</span>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            {canEnterOrApproveReports && (
                              <Link href={`/dashboard/reports/${rep.id}/edit?testId=${encodeURIComponent(tRow.testId)}`} className="flex-1">
                                <Button size="sm" className="min-h-[40px] w-full gap-1.5 text-xs font-semibold cursor-pointer rounded-md">
                                  <PenNewSquareLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                  <span>Entry</span>
                                </Button>
                              </Link>
                            )}
                            {canPrintReports && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => triggerPrint(rep, [tRow.testId])}
                                disabled={printingId === rep.id}
                                className="min-h-[40px] flex-1 px-3 gap-1.5 text-xs font-semibold rounded-md cursor-pointer"
                              >
                                <PrinterLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                <span>Print</span>
                              </Button>
                            )}
                            {canEnterOrApproveReports && (
                              <div className="w-[68px] shrink-0">
                                {tRow.reportTotalTests > 1 && (
                                  <Link href={`/dashboard/reports/${rep.id}/edit`} className="block w-full">
                                    <Button size="sm" variant="outline" className="min-h-[40px] w-full px-2 text-xs font-semibold rounded-md cursor-pointer justify-center tabular-nums">
                                      All ({tRow.reportTotalTests})
                                    </Button>
                                  </Link>
                                )}
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Desktop Test-Wise Table (>=768px) */}
                  <div className={`hidden md:block w-full max-w-full overflow-x-auto table-responsive-container transition-opacity duration-200 ${isFetching && safeReports.length > 0 ? "opacity-60 pointer-events-none" : ""}`}>
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border">
                          {["Report ID", "Patient", "Individual Test", "Test Status", "Payment", "Received", "Actions"].map((h) => (
                            <th key={h} className={`px-2.5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap ${h === "Received" ? "hidden lg:table-cell" : ""} ${h === "Actions" ? "text-right" : ""}`}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {flattenedTestRows.map((tRow) => {
                          const rep = tRow.report;
                          const patName = formatPatientListDisplayName(rep.patient?.name, rep.patient?.designation);
                          const repId = rep.custom_id || rep.customId || "REP";
                          const repDate = rep.created_at || rep.createdAt;
                          return (
                            <tr
                              key={tRow.rowKey}
                              className={`border-b border-border/60 last:border-0 hover:bg-muted/30 transition-colors ${tRow.isFirstInReport ? "border-t border-border/80" : ""}`}
                            >
                              <td className="px-3 py-2.5 font-mono text-xs font-bold text-primary whitespace-nowrap tabular-nums">
                                {repId}
                              </td>
                              <td className="px-2.5 py-2.5">
                                <p className="font-semibold text-foreground text-xs sm:text-sm tracking-tight truncate max-w-[140px] xl:max-w-[180px]" title={patName}>
                                  {patName}
                                </p>
                              </td>
                              <td className="px-2.5 py-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-medium text-foreground text-xs sm:text-sm truncate max-w-[210px] notranslate" translate="no" title={tRow.testName}>
                                    {tRow.testName}
                                  </span>
                                  {tRow.totalCount > 0 && (
                                    <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                                      {tRow.filledCount}/{tRow.totalCount}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-2.5 py-2.5 whitespace-nowrap">
                                <ReportsTestStatusPill status={tRow.status} hasAbnormal={tRow.hasAbnormal} />
                              </td>
                              <td className="px-2.5 py-2.5 whitespace-nowrap">
                                {renderPaymentBadge(rep)}
                              </td>
                              <td className="px-2.5 py-2.5 text-muted-foreground text-xs hidden lg:table-cell whitespace-nowrap tabular-nums">
                                {repDate ? new Date(repDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "N/A"}
                              </td>
                              <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {canEnterOrApproveReports && (
                                    <Link href={`/dashboard/reports/${rep.id}/edit?testId=${encodeURIComponent(tRow.testId)}`} className="shrink-0">
                                      <Button
                                        size="sm"
                                        className="h-8 w-[84px] justify-center px-2 gap-1.5 font-semibold text-xs cursor-pointer rounded-md"
                                        title={`Enter or approve only ${tRow.testName}`}
                                      >
                                        <PenNewSquareLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Entry</span>
                                      </Button>
                                    </Link>
                                  )}
                                  {canPrintReports && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => triggerPrint(rep, [tRow.testId])}
                                      disabled={printingId === rep.id}
                                      className="h-8 w-[84px] justify-center px-2 gap-1.5 font-semibold text-xs rounded-md cursor-pointer border-border shrink-0"
                                      title={`Print only ${tRow.testName}`}
                                    >
                                      <PrinterLinear className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                      <span>Print</span>
                                    </Button>
                                  )}
                                  {canEnterOrApproveReports && (
                                    <div className="w-[52px] shrink-0 flex justify-end">
                                      {tRow.reportTotalTests > 1 && (
                                        <Link href={`/dashboard/reports/${rep.id}/edit`} className="w-full">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-8 w-full justify-center px-2 text-xs font-semibold rounded-md cursor-pointer border-border"
                                            title={`Open all ${tRow.reportTotalTests} tests together`}
                                          >
                                            All
                                          </Button>
                                        </Link>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}

          {totalRows > 0 && (
            <div className="bg-muted/25 px-4 py-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground tabular-nums">
                Showing <span className="font-semibold text-foreground">{indexOfFirstRow + 1}</span>–<span className="font-semibold text-foreground">{Math.min(indexOfLastRow, totalRows)}</span> of <span className="font-semibold text-foreground">{totalRows}</span> reports
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Rows per page:</span>
                  <Select value={String(rowsPerPage)} onValueChange={(val) => { setRowsPerPage(Number(val)); setCurrentPage(1); }}>
                    <SelectTrigger className="h-9 md:h-8 w-16 text-xs bg-background rounded-md">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    variant="outline"
                    size="icon"
                    aria-label="Previous page"
                    className="h-10 w-10 md:h-8 md:w-8 rounded-md"
                  >
                    <AltArrowLeftLinear className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                  <span className="text-xs font-semibold text-foreground px-2 tabular-nums">{currentPage} / {totalPages}</span>
                  <Button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    variant="outline"
                    size="icon"
                    aria-label="Next page"
                    className="h-10 w-10 md:h-8 md:w-8 rounded-md"
                  >
                    <AltArrowRightLinear className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </>

      <FullscreenPrintReportModal
        open={showPrintOptions}
        onOpenChange={(open) => {
          setShowPrintOptions(open);
          if (!open) {
            activePrintIdRef.current = null;
            setPrintReport(null);
            setPrintTargetTestIds(null);
            setPrintLetterheadOverride(null);
            setIsHydratingReport(false);
            fetchReports();
          }
        }}
        report={printReport}
        isHydrating={isHydratingReport}
        initialIncludedMainTestIds={printTargetTestIds}
        initialLetterheadMode={printLetterheadOverride}
      />

      {/* Offscreen Target for Instant WhatsApp Vector PDF Rendering */}
      {whatsAppReportData && (
        <div style={{ position: "absolute", left: "-9999px", top: "-9999px", opacity: 0, pointerEvents: "none" }} aria-hidden>
          <div ref={whatsAppOffscreenRef}>
            <ReportSheet
              report={whatsAppReportData}
              settings={whatsappOffscreenSettings}
              hideInterpretation={false}
            />
          </div>
        </div>
      )}

      {/* Insufficient Wallet Balance Modal */}
      {insufficientBalanceModal?.open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 overscroll-contain">
          <div className="bg-card border border-border rounded-t-lg sm:rounded-lg p-5 max-w-md w-full max-h-[92dvh] overflow-y-auto space-y-4">
            <div className="flex items-center gap-3 text-destructive">
              <div className="w-10 h-10 rounded-md bg-destructive/10 flex items-center justify-center shrink-0">
                <DangerTriangleLinear className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {insufficientBalanceModal.repCode === "Clear Outstanding" ? "Outstanding Balance Pending" : "Insufficient Wallet Balance"}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {insufficientBalanceModal.repCode === "Clear Outstanding" ? "Recharge required to clear dues and view reports" : "Recharge required to print patient report"}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-md bg-muted/50 border border-border space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Report ID:</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">{insufficientBalanceModal.repCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Report Fee:</span>
                <span className="font-semibold text-foreground tabular-nums">
                  ₹{Number(insufficientBalanceModal.cost || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Current Balance:</span>
                <span className="font-semibold text-destructive tabular-nums">
                  ₹{Number(insufficientBalanceModal.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <span className="font-semibold text-foreground">Minimum Recharge Needed:</span>
                <span className="font-bold text-primary text-sm tabular-nums">
                  ₹{Number(insufficientBalanceModal.deficit || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              As per laboratory policy, report printing is debited directly from your B2B wallet balance. Please add funds to unlock this report.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-1 sticky bottom-0 bg-card">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setInsufficientBalanceModal(null)}
                className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-md text-xs font-semibold cursor-pointer"
              >
                Close
              </Button>
              <Link href="/dashboard/wallet">
                <Button
                  size="sm"
                  className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-2 cursor-pointer"
                >
                  <WalletLinear className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Recharge Wallet</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Tests Popover */}
      {mounted && hoveredTestsPopover && typeof document !== "undefined" && createPortal(
        <div
          style={{
            position: "fixed",
            top: hoveredTestsPopover.y,
            left: hoveredTestsPopover.x,
            zIndex: 999999,
          }}
          onMouseEnter={handleCancelClosePopover}
          onMouseLeave={handleScheduleClosePopover}
          className="w-auto max-w-[min(92vw,540px)] min-w-[280px] rounded-lg bg-popover border border-border shadow-lg p-3 text-popover-foreground pointer-events-auto"
        >
          <div className="flex items-center justify-between border-b border-border pb-2 mb-2.5 gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-foreground">
                Tests ({hoveredTestsPopover.tests.length})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-semibold text-primary bg-primary/10 border border-primary/25 px-2 py-0.5 rounded tabular-nums">
                {hoveredTestsPopover.repCode}
              </span>
              <button
                type="button"
                onClick={() => setHoveredTestsPopover(null)}
                aria-label="Close tests list"
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <CloseLinear className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-64 overflow-y-auto overscroll-contain">
            {hoveredTestsPopover.tests.map((t: any, idx: number) => {
              const name = t.name || getReportTestName(t);
              const isAbn = t.hasAbnormal || t.isAbnormal || t.is_abnormal;
              const canJumpToTest = Boolean(canEnterOrApproveReports && hoveredTestsPopover.reportId && t.id && t.id !== "pkg");
              return (
                <div
                  key={t.id || idx}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border ${
                    isAbn
                      ? "bg-destructive/10 border-destructive/30 text-destructive font-semibold"
                      : "bg-muted/60 border-border text-foreground"
                  }`}
                >
                  {canJumpToTest ? (
                    <Link
                      href={`/dashboard/reports/${hoveredTestsPopover.reportId}/edit?testId=${encodeURIComponent(t.id)}`}
                      onClick={() => setHoveredTestsPopover(null)}
                      className="notranslate truncate max-w-[220px] hover:text-primary hover:underline"
                      title={`Enter or edit only ${name}`}
                      translate="no"
                    >
                      {name}
                    </Link>
                  ) : (
                    <span className="notranslate truncate max-w-[220px]" title={name} translate="no">
                      {name}
                    </span>
                  )}
                  {t.status && <ReportsTestStatusPill status={t.status} compact />}
                  {t.category && (
                    <span className="text-[11px] font-medium text-muted-foreground px-1 rounded bg-background border border-border/60 shrink-0">
                      {t.category}
                    </span>
                  )}
                  {isAbn && (
                    <span className="text-[11px] font-semibold uppercase px-1 rounded bg-destructive/15 text-destructive shrink-0">
                      Abnormal
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
