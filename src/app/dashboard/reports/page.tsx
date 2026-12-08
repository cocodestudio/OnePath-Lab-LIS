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
import {
  Search, Printer, ChevronLeft, ChevronRight, Edit3, AlertTriangle, AlertCircle,
  Filter, X, Eye, Plus, Loader2, Clock, Wallet, CheckCircle2, Sparkles, IndianRupee, RefreshCw, Ban, Shield,
  MessageCircle
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { FullscreenPrintReportModal, resolvePatientPhone } from "@/components/fullscreen-print-report-modal";
import { Checkbox } from "@/components/ui/checkbox";
import { DateFilterRibbon } from "@/components/date-filter-ribbon";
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
  const results = Array.isArray(rep?.results) ? rep.results : [];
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
  const [isHydratingReport, setIsHydratingReport] = useState<boolean>(false);
  const [showPrintOptions, setShowPrintOptions] = useState(false);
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
    repCode: string;
    tests: any[];
    x: number;
    y: number;
  } | null>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleOpenPopover = (e: React.MouseEvent, repCode: string, tests: any[]) => {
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
    if (dateMode === "single" && filterDate) {
      const cached = getCachedReportsForDate(filterDate);
      if (cached && cached.length > 0) {
        setReports(cached);
      }
    }
    fetchReports(false, filterDate);
  }, [dateMode, filterDate, startDate, endDate, sortOrder, fetchReports]);

  useEffect(() => {
    setCurrentUser(getStoredUser());

    const handleSync = () => {
      fetchReports(false, activeDateRef.current);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchReports(false, activeDateRef.current);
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

  const triggerPrint = async (rep: any) => {
    const isFinal = rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED";
    if (isPartnerOrCC && !isFinal) {
      toast({
        variant: "info",
        title: "Report Not Finalized",
        description: `Report #${rep.custom_id || rep.customId || "Pending"} has not been finalized by the central lab yet. Printing is locked until final approval.`
      });
      return;
    }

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

    // Instant Success Popup (Optimistic Instant Response)
    toast({
      variant: "success",
      title: "Sent on WhatsApp!",
      description: `Report is being delivered to patient's WhatsApp (${tenDigits})`,
    });

    // Run background generation & dispatch without blocking the user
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
            async: true,
          }),
        });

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
        }
      } catch (err: any) {
        console.error("WhatsApp background dispatch error:", err);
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

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "REJECTED" && isRepRejected) ||
      (!isRepRejected && (
        statusFilter === "NEW"
          ? r.status === "NEW" || r.status === "PENDING"
          : statusFilter === "IN_PROGRESS"
            ? r.status === "IN_PROGRESS"
            : statusFilter === "FINAL"
              ? r.status === "FINAL"
              : statusFilter === "APPROVED"
                ? r.status === "COMPLETED" || r.status === "APPROVED"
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

  const selectClass = "w-full h-10 bg-background border border-border rounded-lg px-3 text-sm focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none transition-all";

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-6 animate-fade-in" suppressHydrationWarning>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold text-primary uppercase tracking-[0.2em] mb-1.5">
            {isCollectionCenter ? "Diagnostic Archives" : isReceptionist ? "Patient Reports" : "Diagnostics"}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Reports</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {isCollectionCenter || isReceptionist
              ? "View authorized clinical reports and print diagnostic sheets for your patients."
              : "Enter test results, review findings, and issue diagnostic patient reports."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchReports(true)}
            disabled={isFetching}
            className="h-9 px-3 gap-2 rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
            title="Refresh latest reports from server"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-primary" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {outstandingLock?.isLocked && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-700 dark:text-amber-400">Outstanding Balance Pending</p>
              <p className="text-[11px] text-muted-foreground leading-snug">
                ₹{outstandingLock.outstandingBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })} due — reports are visible but printing requires wallet recharge.
              </p>
            </div>
          </div>
          <Link href="/dashboard/wallet">
            <Button
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs h-8 px-3 rounded-lg shrink-0 gap-1.5 cursor-pointer shadow-xs"
            >
              <Wallet className="w-3.5 h-3.5" />
              Recharge Wallet
            </Button>
          </Link>
        </div>
      )}

      <>
        {/* Filters */}
        <div className="bg-card border border-border/70 rounded-xl p-5 shadow-card">
          <div className="flex flex-col sm:flex-row flex-wrap items-start gap-4">
            <div className="space-y-1.5 flex-1 min-w-[200px]">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Search</label>
              <div className="relative">
                {isSearching ? (
                  <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
                ) : (
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
                )}
                <Input
                  placeholder="Search report ID, patient name, phone, PID, barcode, invoice ID…"
                  className={`pl-9 ${search ? "pr-9" : "pr-3"} h-9 text-xs`}
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => { setSearch(""); setSearchResults(null); setCurrentPage(1); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer"
                    title="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <DateFilterRibbon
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
            <div className="space-y-1.5 w-full sm:w-[170px]">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-primary/70" />
                Status
              </label>
              <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val)}>
                <SelectTrigger className="h-10 w-full rounded-xl bg-background border border-border/80 font-medium text-xs hover:border-primary/50 transition-all shadow-xs focus:ring-2 focus:ring-primary/20 cursor-pointer">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border border-border/70 shadow-lg bg-popover/95 backdrop-blur-md p-1">
                  <SelectItem value="ALL" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      All Statuses
                    </span>
                  </SelectItem>
                  <SelectItem value="NEW" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
                      <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
                      New
                    </span>
                  </SelectItem>
                  <SelectItem value="IN_PROGRESS" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      In Progress
                    </span>
                  </SelectItem>
                  <SelectItem value="FINAL" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                      Final
                    </span>
                  </SelectItem>
                  <SelectItem value="APPROVED" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Approved
                    </span>
                  </SelectItem>
                  <SelectItem value="REJECTED" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      Sample Rejected
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Lab / Source Dropdown */}
            <div className="space-y-1.5 w-full sm:w-[210px]">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-primary/70" />
                Lab / Source
              </label>
              <Select value={sourceFilter} onValueChange={(val: any) => setSourceFilter(val)}>
                <SelectTrigger className="h-10 w-full rounded-xl bg-background border border-border/80 font-medium text-xs hover:border-primary/50 transition-all shadow-xs focus:ring-2 focus:ring-primary/20 cursor-pointer">
                  <SelectValue placeholder="All Labs / Sources" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border border-border/70 shadow-lg bg-popover/95 backdrop-blur-md p-1">
                  <SelectItem value="ALL" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      All Labs (All Reports)
                    </span>
                  </SelectItem>
                  <SelectItem value="MAIN_LAB" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                      Main Lab (In-House)
                    </span>
                  </SelectItem>
                  <SelectItem value="B2B" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                      <span className="w-2 h-2 rounded-full bg-purple-500" />
                      All B2B (Partners)
                    </span>
                  </SelectItem>
                  <SelectItem value="COLLECTION_CENTER" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
                      <span className="w-2 h-2 rounded-full bg-teal-500" />
                      All CC (Collection Centres)
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Sort By Dropdown */}
            <div className="space-y-1.5 w-full sm:w-[160px]">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-primary/70" />
                Sort By
              </label>
              <Select value={sortOrder} onValueChange={(val) => setSortOrder(val as "oldest" | "recent")}>
                <SelectTrigger className="h-10 w-full rounded-xl bg-background border border-border/80 font-medium text-xs hover:border-primary/50 transition-all shadow-xs focus:ring-2 focus:ring-primary/20 cursor-pointer">
                  <SelectValue placeholder="Sort order" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border border-border/70 shadow-lg bg-popover/95 backdrop-blur-md p-1">
                  <SelectItem value="recent" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    Recent First
                  </SelectItem>
                  <SelectItem value="oldest" className="rounded-lg text-xs font-semibold py-2 cursor-pointer">
                    Oldest First
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hasFilters && (
              <div className="space-y-1.5 w-full sm:w-auto">
                <label className="text-[11px] font-bold uppercase tracking-wider text-transparent select-none hidden sm:flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
                  Reset
                </label>
                <Button
                  type="button"
                  onClick={clearFilters}
                  variant="outline"
                  className="h-10 px-4 rounded-xl text-xs font-semibold gap-1.5 border border-border/80 hover:border-destructive/40 hover:text-destructive hover:bg-destructive/5 dark:hover:bg-destructive/10 transition-all shadow-xs cursor-pointer w-full sm:w-auto flex items-center justify-center"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Clear Filters</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Bulk Selection Action Bar */}
        {selectedIds.length > 0 && (
          <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-3 animate-fade-in shadow-xs">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shadow-xs">
                {selectedIds.length}
              </div>
              <div>
                <p className="text-xs font-bold text-foreground">
                  {selectedIds.length} {selectedIds.length === 1 ? "Report" : "Reports"} Selected
                </p>
                <p className="text-[11px] text-muted-foreground hidden sm:block">
                  Print all selected patient reports together in one continuous printer queue
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {sortedReports.length > currentRows.length && selectedIds.length < sortedReports.length && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds(sortedReports.map((r: any) => r.id))}
                  className="h-9 text-xs text-primary hover:text-primary font-semibold cursor-pointer"
                >
                  Select all {sortedReports.length} reports
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds([])}
                className="h-9 text-xs text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenBatchPrint}
                className="h-9 px-4 rounded-xl gradient-primary text-primary-foreground font-bold text-xs shadow-md gap-2 cursor-pointer hover:opacity-95"
              >
                <Printer className="h-4 w-4" />
                <span>Print Selected Reports ({selectedIds.length})</span>
              </Button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="w-full max-w-full bg-card border border-border/70 rounded-xl shadow-card overflow-hidden relative">
          {/* Top Micro-Progress Bar for Date Switch / Revalidation Feedback */}
          {isFetching && (
            <div className="w-full h-1 bg-muted/60 overflow-hidden relative shrink-0">
              <div className="h-full bg-primary animate-pulse w-full origin-left" />
            </div>
          )}
          {isFetching && safeReports.length > 0 && (
            <div className="absolute top-3 right-4 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full bg-background/95 border border-primary/30 shadow-md backdrop-blur-md text-[11px] font-semibold text-primary animate-pulse pointer-events-none">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Fetching {dateMode === "range" ? `${startDate} to ${endDate}` : (filterDate ? filterDate : "all records")}…</span>
            </div>
          )}

          <div className={`w-full max-w-full overflow-x-auto table-responsive-container transition-opacity duration-200 ${isFetching && safeReports.length > 0 ? "opacity-60 pointer-events-none" : ""}`}>
            {loading && safeReports.length === 0 ? (
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-muted/30 border-b border-border/60">
                    <th className="w-10 px-2 py-2.5 sm:py-3 text-center">
                      <div className="h-4 w-4 rounded bg-muted/60 mx-auto" />
                    </th>
                    {["Report ID", "Patient", "Tests", "Status", "Payment", "Received", "Actions"].map((h, i) => (
                      <th key={h + i} className={`px-3.5 py-2.5 sm:py-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground whitespace-nowrap ${h === "Tests" ? "hidden lg:table-cell" : h === "Received" ? "hidden xl:table-cell" : ""} ${h === "Actions" ? "text-right" : ""}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <tr key={idx} className="animate-fade-in">
                      <td className="w-10 px-2 py-2.5 sm:py-3 text-center"><div className="h-4 w-4 rounded shimmer-gradient mx-auto" /></td>
                      <td className="px-3.5 py-2.5 sm:py-3"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                      <td className="px-3.5 py-2.5 sm:py-3"><div className="h-4 w-28 rounded shimmer-gradient" /></td>
                      <td className="px-3.5 py-2.5 sm:py-3 hidden lg:table-cell"><div className="h-4 w-24 rounded shimmer-gradient" /></td>
                      <td className="px-3.5 py-2.5 sm:py-3"><div className="h-5 w-18 rounded-full shimmer-gradient" /></td>
                      <td className="px-3.5 py-2.5 sm:py-3"><div className="h-5 w-16 rounded-full shimmer-gradient" /></td>
                      <td className="px-3.5 py-2.5 sm:py-3 hidden xl:table-cell"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                      <td className="px-3.5 py-2.5 sm:py-3 text-right"><div className="h-7 w-24 rounded-lg shimmer-gradient ml-auto" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : sortedReports.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2 px-4 text-center">
                <Filter className="h-10 w-10 opacity-25 mb-1" />
                {filterDate ? (
                  <>
                    <p className="text-sm font-semibold text-foreground">
                      No reports found for {filterDate === getTodayStr() ? "Today" : filterDate}.
                    </p>
                    <p className="text-xs text-muted-foreground max-w-sm">
                      No diagnostic investigations were booked on this date. Click below to view all reports across all dates.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFilterDate("")}
                      className="mt-2 text-xs font-semibold"
                    >
                      View All Reports
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium">No reports match your criteria.</p>
                    <p className="text-xs text-muted-foreground/70">Try clearing filters or starting a new registration.</p>
                    {hasFilters && (
                      <Button variant="outline" size="sm" onClick={clearFilters} className="mt-2 text-xs">
                        Clear All Filters
                      </Button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-muted/30 border-b border-border/60">
                    <th className="w-10 px-2 py-2.5 sm:py-3 text-center">
                      <Checkbox
                        checked={isAllCurrentPageSelected}
                        onCheckedChange={toggleSelectAllCurrentPage}
                        aria-label="Select all reports on this page"
                      />
                    </th>
                    {["Report ID", "Patient", "Tests", "Status", "Payment", "Received", "Actions"].map((h, i) => (
                      <th key={h + i} className={`px-3.5 py-2.5 sm:py-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground whitespace-nowrap ${h === "Tests" ? "hidden lg:table-cell" : h === "Received" ? "hidden xl:table-cell" : ""} ${h === "Actions" ? "text-right" : ""}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {currentRows.map((rep: any) => {
                    const isSelected = selectedIds.includes(rep.id);
                    const distinctTests = getDistinctReportTests(rep);
                    const resultsList = distinctTests;
                    const rawResults = Array.isArray(rep.results) ? rep.results : [];
                    const abnormalCount = rawResults.filter((r: any) => r.isAbnormal || r.is_abnormal).length;
                    const patName = formatPatientListDisplayName(rep.patient?.name, rep.patient?.designation);
                    const repId = rep.custom_id || rep.customId || "REP";
                    const repDate = rep.created_at || rep.createdAt;

                    return (
                      <tr
                        key={rep.id}
                        className={`border-b border-border/30 last:border-0 hover:bg-muted/25 transition-colors ${isSelected ? "bg-primary/5 dark:bg-primary/10" : ""
                          }`}
                      >
                        <td className="w-10 px-2 py-2.5 sm:py-3 text-center">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelectReport(rep.id)}
                            aria-label={`Select report ${repId}`}
                          />
                        </td>
                        <td className="px-3.5 py-2.5 sm:py-3 font-mono text-xs font-bold text-primary whitespace-nowrap">
                          {repId}
                        </td>
                        <td className="px-3 py-2.5 sm:py-3">
                          <p className="font-semibold text-foreground text-xs sm:text-sm tracking-tight truncate max-w-[140px] lg:max-w-[170px] xl:max-w-[200px]" title={patName}>
                            {patName}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 sm:py-3 hidden lg:table-cell whitespace-nowrap">
                          {resultsList.length === 0 ? (
                            <span className="text-[11px] text-muted-foreground/70 italic">No tests</span>
                          ) : (
                            <div
                              className="flex items-center gap-1.5 cursor-pointer"
                              onMouseEnter={(e) => handleOpenPopover(e, repId, resultsList)}
                              onMouseLeave={handleScheduleClosePopover}
                            >
                              <span
                                className="notranslate inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-muted/70 text-foreground border border-border/50 max-w-[130px] truncate hover:border-primary/50 transition-colors"
                                title={resultsList[0].name}
                                translate="no"
                              >
                                {resultsList[0].name}
                              </span>
                              {resultsList.length > 1 && (
                                <span
                                  className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors cursor-pointer select-none"
                                >
                                  +{resultsList.length - 1} more
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 sm:py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(() => {
                              const isRejected = rep.status === "REJECTED" || rep.meta?.sample_status === "REJECTED" || rep.patient?.meta?.sample_status === "REJECTED";
                              const rejectionReason = rep.meta?.rejection_reason || rep.patient?.meta?.rejection_reason || "Sample Rejected";

                              if (isRejected) {
                                return (
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-rose-500/15 text-rose-600 border border-rose-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                                      Sample Rejected
                                    </span>
                                    <p className="text-[10px] font-medium text-rose-600 leading-tight">
                                      {rejectionReason}
                                    </p>
                                    {isB2B && (
                                      <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                                        Fresh sample required
                                      </span>
                                    )}
                                  </div>
                                );
                              }

                              if (rep.status === "APPROVED" || rep.status === "COMPLETED") {
                                return (
                                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    APPROVED
                                  </span>
                                );
                              }

                              if (rep.status === "FINAL") {
                                return (
                                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                    FINAL
                                  </span>
                                );
                              }

                              if (rep.status === "IN_PROGRESS") {
                                return (
                                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                    IN PROGRESS
                                  </span>
                                );
                              }

                              return (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30">
                                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                                  NEW
                                </span>
                              );
                            })()}
                            {rep.status !== "REJECTED" && !rep.meta?.sample_status && (rep.status === "APPROVED" || rep.status === "COMPLETED" || rep.status === "FINAL") && abnormalCount > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-destructive/10 px-2 py-0.5 text-[9px] font-bold text-destructive uppercase tracking-wide whitespace-nowrap">
                                <AlertTriangle className="h-3 w-3" /> {abnormalCount} abnormal
                              </span>
                            )}
                            {(rep.abdm_status === "LINKED" || rep.abdmStatus === "LINKED") && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/10 px-2 py-0.5 text-[9px] font-extrabold text-teal-700 dark:text-teal-400 uppercase tracking-wide border border-teal-500/25 whitespace-nowrap" title="ABDM M2 Care Context Linked & FHIR Record Pushed">
                                <Shield className="h-3 w-3 text-teal-600 dark:text-teal-400" /> ABDM M2 Synced
                              </span>
                            )}
                            {isB2B && rep.status !== "REJECTED" && (rep.status === "APPROVED" || rep.status === "COMPLETED" || rep.status === "FINAL") && (
                              rep.is_b2b_paid || rep.isB2bPaid ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[9px] font-extrabold text-emerald-600 uppercase tracking-wide border border-emerald-500/20 whitespace-nowrap">
                                  <CheckCircle2 className="h-3 w-3" /> Paid & Unlocked
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-0.5 text-[9px] font-bold text-purple-600 border border-purple-500/20 whitespace-nowrap">
                                  Rate: ₹{Number(rep.b2b_price ?? rep.b2bPrice ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </span>
                              )
                            )}
                          </div>
                        </td>

                        {/* Payment Status Column */}
                        <td className="px-3 py-2.5 sm:py-3 whitespace-nowrap">
                          {(() => {
                            const isB2BReport = rep.is_b2b_paid || rep.isB2bPaid;
                            const bill = rep.bill;
                            const isUpdating = updatingReportBillId === rep.id;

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
                              if (bStatus === "PAID") {
                                isPaid = true;
                              } else if (bStatus === "PARTIAL") {
                                isPartial = true;
                              } else if (billTotal > 0 && billPaid >= billTotal) {
                                isPaid = true;
                              } else if (billPaid > 0) {
                                isPartial = true;
                              }
                            } else if (rep.patient?.meta?.payment_status === "PAID" || rep.meta?.payment_status === "PAID") {
                              isPaid = true;
                            }

                            const canToggle = Boolean(bill?.id || rep.bill_id) && !isB2B;

                            if (isPaid) {
                              return (
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 cursor-default select-none shadow-xs"
                                    title="Payment received in full"
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
                                    <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                    <span>PAID</span>
                                  </span>
                                </div>
                              );
                            }

                            if (isPartial) {
                              return (
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 cursor-default select-none shadow-xs"
                                    title="Partial payment received"
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                                    <span>PARTIAL</span>
                                  </span>
                                </div>
                              );
                            }

                            return (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 cursor-default select-none shadow-xs"
                                  title="Payment pending"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shadow-[0_0_8px_rgba(244,63,94,0.6)]" />
                                  <AlertCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                                  <span>UNPAID</span>
                                </span>
                              </div>
                            );
                          })()}
                        </td>

                        {/* Received Date Column */}
                        <td className="px-3.5 py-2.5 sm:py-3 text-muted-foreground text-xs hidden xl:table-cell whitespace-nowrap">
                          {repDate ? new Date(repDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "N/A"}
                        </td>

                        <td className="px-3 py-2.5 sm:py-3 text-right">
                          {(() => {
                            const isRejected = rep.status === "REJECTED" || rep.meta?.sample_status === "REJECTED" || rep.patient?.meta?.sample_status === "REJECTED";
                            if (isRejected) {
                              return (
                                <div className="flex items-center justify-end">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-500/10 px-2.5 py-1 rounded-lg border border-rose-500/20 whitespace-nowrap">
                                    <Ban className="h-3.5 w-3.5" /> Sample Rejected
                                  </span>
                                </div>
                              );
                            }

                            return (
                              <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                                {canEnterOrApproveReports && (
                                  <Link href={`/dashboard/reports/${rep.id}/edit`}>
                                    <Button size="sm" className="h-8 px-2 xl:px-2.5 gap-1 sm:gap-1.5 font-bold text-xs cursor-pointer shadow-xs rounded-xl" title="Enter Results">
                                      <Edit3 className="h-3.5 w-3.5" />
                                      <span className="hidden xl:inline">Results</span>
                                    </Button>
                                  </Link>
                                )}
                                {canPrintReports && (
                                  <Button
                                    type="button"
                                    variant={isPartnerOrCC || isReadOnly ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => triggerPrint(rep)}
                                    disabled={printingId === rep.id}
                                    className={`h-8 px-2 xl:px-2.5 gap-1 font-bold text-xs rounded-xl cursor-pointer shadow-xs ${isPartnerOrCC || isReadOnly ? "gradient-primary text-primary-foreground ring-inset-top" : "border border-border/80 hover:bg-muted text-foreground"
                                      }`}
                                    title={isPartnerOrCC && !(rep.status === "FINAL" || rep.status === "APPROVED" || rep.status === "COMPLETED") ? "Report is awaiting final approval from central lab" : "Print / View report"}
                                  >
                                    {printingId === rep.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Printer className="h-3.5 w-3.5" />
                                    )}
                                    <span className="hidden xl:inline">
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
                                )}

                                {!isReadOnly && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => triggerWhatsApp(rep)}
                                    disabled={sendingWhatsAppId === rep.id}
                                    className="h-8 px-2 xl:px-2.5 gap-1 font-bold text-xs rounded-xl cursor-pointer border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-all shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
                                    title="Send report directly to patient's WhatsApp"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span className="hidden xl:inline">WhatsApp</span>
                                  </Button>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {totalRows > 0 && (
            <div className="bg-muted/20 px-6 py-3.5 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{indexOfFirstRow + 1}</span>–<span className="font-semibold text-foreground">{Math.min(indexOfLastRow, totalRows)}</span> of <span className="font-semibold text-foreground">{totalRows}</span> reports
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Rows per page:</span>
                  <Select value={String(rowsPerPage)} onValueChange={(val) => { setRowsPerPage(Number(val)); setCurrentPage(1); }}>
                    <SelectTrigger className="h-8 w-16 text-xs bg-background">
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
                  <Button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} variant="outline" size="icon" className="h-8 w-8"><ChevronLeft className="h-4 w-4" /></Button>
                  <span className="text-xs font-semibold text-foreground px-2">{currentPage} / {totalPages}</span>
                  <Button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} variant="outline" size="icon" className="h-8 w-8"><ChevronRight className="h-4 w-4" /></Button>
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
            setIsHydratingReport(false);
            fetchReports();
          }
        }}
        report={printReport}
        isHydrating={isHydratingReport}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-card border border-destructive/30 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-5 animate-scale-in">
            <div className="flex items-center gap-3 text-destructive">
              <div className="w-12 h-12 rounded-xl bg-destructive/10 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {insufficientBalanceModal.repCode === "Clear Outstanding" ? "Outstanding Balance Pending" : "Insufficient Wallet Balance"}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {insufficientBalanceModal.repCode === "Clear Outstanding" ? "Recharge required to clear dues and view reports" : "Recharge required to print patient report"}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-muted/50 border border-border/80 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Report ID:</span>
                <span className="font-mono font-bold text-foreground">{insufficientBalanceModal.repCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Report Fee:</span>
                <span className="font-bold text-foreground">
                  ₹{Number(insufficientBalanceModal.cost || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Current Balance:</span>
                <span className="font-bold text-destructive">
                  ₹{Number(insufficientBalanceModal.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <span className="font-bold text-foreground">Minimum Recharge Needed:</span>
                <span className="font-black text-purple-600 text-sm">
                  ₹{Number(insufficientBalanceModal.deficit || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              As per laboratory policy, report printing is debited directly from your B2B wallet balance. Please add funds to unlock this report.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setInsufficientBalanceModal(null)}
                className="h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </Button>
              <Link href="/dashboard/wallet">
                <Button
                  size="sm"
                  className="h-10 px-5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md gap-2 cursor-pointer"
                >
                  <Wallet className="h-4 w-4" />
                  <span>Recharge Wallet</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Horizontal Hover Popover for Report Tests (Portaled to document.body to prevent parent CSS transform distortion) */}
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
          className="w-auto max-w-[580px] min-w-[320px] rounded-2xl bg-popover/98 border border-border shadow-2xl backdrop-blur-xl p-3.5 animate-in fade-in zoom-in-95 text-popover-foreground transition-all duration-150 pointer-events-auto"
        >
          <div className="flex items-center justify-between border-b border-border/60 pb-2 mb-2.5 gap-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Tests ({hoveredTestsPopover.tests.length})
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-md">
              {hoveredTestsPopover.repCode}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-72 overflow-y-auto">
            {hoveredTestsPopover.tests.map((t: any, idx: number) => {
              const name = t.name || getReportTestName(t);
              const isAbn = t.hasAbnormal || t.isAbnormal || t.is_abnormal;
              return (
                <div
                  key={t.id || idx}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${isAbn
                      ? "bg-destructive/10 border-destructive/30 text-destructive font-bold"
                      : "bg-muted/60 border-border/60 text-foreground hover:bg-muted"
                    }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isAbn ? "bg-destructive animate-pulse" : "bg-emerald-500"}`} />
                  <span className="notranslate truncate max-w-[240px]" title={name} translate="no">
                    {name}
                  </span>
                  {t.category && (
                    <span className="text-[9px] font-medium text-muted-foreground/80 px-1 py-0.2 rounded bg-background/60 border border-border/40 shrink-0">
                      {t.category}
                    </span>
                  )}
                  {isAbn && (
                    <span className="text-[9px] font-extrabold uppercase px-1 py-0.2 rounded bg-destructive/20 text-destructive shrink-0">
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
