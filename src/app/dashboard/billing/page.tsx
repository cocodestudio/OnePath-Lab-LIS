"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import Search from "@icons-d2/react/icons/magnifier-linear";
import Receipt from "@icons-d2/react/vadivam/icons/receipt-indian-rupee";
import User from "@icons-d2/react/icons/user-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import TrendingUp from "@icons-d2/react/vadivam/icons/trending-up";
import Wallet from "@icons-d2/react/icons/wallet-linear";
import X from "@icons-d2/react/icons/close-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import Phone from "@icons-d2/react/icons/phone-linear";
import Download from "@icons-d2/react/icons/download-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import Check from "@icons-d2/react/icons/check-linear";
import Stethoscope from "@icons-d2/react/icons/stethoscope-linear";
import MessageSquare from "@icons-d2/react/icons/chat-round-line-linear";
import Banknote from "@icons-d2/react/icons/banknote-linear";
import QrCode from "@icons-d2/react/icons/qr-code-linear";
import MoreVertical from "@icons-d2/react/icons/menu-dots-vertical-linear";
import IndianRupee from "@icons-d2/react/vadivam/icons/indian-rupee";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { getStoredPackages, getReportPackage, type LabPackage } from "@/lib/packages";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { hasPermission } from "@/lib/permissions";
import { getCachedPickerTestsSync, fetchPickerTestsFast } from "@/lib/test-catalog-cache";
import { InvoiceSheet } from "@/components/invoice-sheet";
import { normalizeBillSettings, type BillLayoutSettings } from "@/lib/bill-settings";
import { buildPackageAwareBillItems, type PackageBillMeta } from "@/lib/package-bill-items";
import { printInvoiceElement } from "@/lib/print-invoice";
import { getNativePdfBase64, downloadNativePdf, prefetchNativePdf } from "@/lib/pdf-report-downloader";
import { useToast } from "@/components/ui/toast";
import { DateFilterRibbon } from "@/components/date-filter-ribbon";
import { getTodayStr, getYesterdayStr, getStartOfMonthStr, getRecordLocalDate, shiftDate as calcShiftDate } from "@/lib/date-utils";
import { formatPatientListDisplayName } from "@/lib/patient-title-helper";

interface Patient {
  name: string;
  designation?: string;
  custom_id: string;
  phone: string;
  age: number;
  gender: string;
  ref_doctor: string;
  address?: string;
  created_by_id?: string;
  createdById?: string;
  collected_at?: string;
  meta?: any;
}
interface Test {
  id: string;
  name: string;
  price: number;
  category?: string;
  code?: string;
  testCode?: string;
  test_code?: string;
  parent_id?: string | null;
  parentId?: string | null;
  parent?: any;
}
interface Result {
  id?: string;
  test: Test;
}
interface Report {
  id: string;
  custom_id: string;
  results: Result[];
}
interface Lab {
  name: string;
  email: string;
  address: string;
  logo_url: string | null;
}
interface Bill {
  id: string;
  custom_id: string;
  customId?: string;
  total: number;
  discount: number;
  paid_amount: number;
  status: string;
  payment_mode?: string;
  paymentMode?: string;
  created_at: string;
  createdAt?: string;
  patient: Patient;
  reports?: Report[];
  lab?: Lab;
  payments?: any[];
}

// Helper: Resolve accurate payment method (CASH, UPI, ONLINE, UNPAID)
function resolvePaymentMode(b: any): "CASH" | "UPI" | "ONLINE" | "UNPAID" {
  const isPaid = b.status === "PAID" || Number(b.paid_amount ?? b.paidAmount ?? 0) > 0 || Boolean(b.meta?.is_b2b_paid);
  if (!isPaid) return "UNPAID";

  const rawMode = String(b.payment_mode || b.paymentMode || "").toUpperCase().trim();
  if (rawMode.includes("UPI") || rawMode.includes("GPAY") || rawMode.includes("PHONEPE") || rawMode.includes("PAYTM")) return "UPI";
  if (rawMode.includes("CASH")) return "CASH";
  if (rawMode.includes("PAYU") || rawMode.includes("ONLINE") || rawMode.includes("CARD")) return "ONLINE";

  if (Array.isArray(b.payments) && b.payments.length > 0) {
    const successPay = b.payments.find((p: any) => p.status === "SUCCESS") || b.payments[b.payments.length - 1];
    const pType = String(successPay?.payment_type || successPay?.gateway || "").toUpperCase().trim();
    if (pType.includes("UPI") || pType.includes("GPAY") || pType.includes("PHONEPE")) return "UPI";
    if (pType.includes("CASH")) return "CASH";
    if (pType.includes("PAYU") || pType.includes("ONLINE") || pType.includes("CARD")) return "ONLINE";
  }

  const pMeta = b.patient?.meta || b.meta || {};
  const metaMode = String(pMeta.payment_mode || pMeta.paymentMode || "").toUpperCase().trim();
  if (metaMode.includes("UPI")) return "UPI";
  if (metaMode.includes("CASH")) return "CASH";

  return "CASH";
}

// Helper: Extract distinct Main Diagnostic Panels from a Bill (honoring rate-list custom codes & package display mode)
function getMainBillItems(
  bill: Bill | null,
  allTestsMap?: Map<string, any>,
  showPackageTests: boolean = true
): { id?: string; name: string; code?: string; category?: string; sampleType?: string; price: number; barcode?: string; isPackage?: boolean }[] {
  if (!bill) return [];

  const itemsMap = new Map<string, { id?: string; name: string; code?: string; category?: string; sampleType?: string; price: number; barcode?: string; isPackage?: boolean }>();
  const patMeta = (bill.patient as any)?.meta || {};
  const billBarcode = (bill.patient as any)?.vial_barcode || (bill.patient as any)?.vialBarcode || patMeta?.vial_barcode || patMeta?.vialBarcode || "";

  const r0Meta = (bill.reports && (bill.reports[0] as any)?.meta) || {};
  const billedTestCodes: Record<string, string> =
    r0Meta?.billed_test_codes ||
    r0Meta?.billedTestCodes ||
    patMeta?.billed_test_codes ||
    patMeta?.billedTestCodes ||
    {};
  const packageDetails: PackageBillMeta | null =
    r0Meta?.package_details ||
    r0Meta?.packageDetails ||
    patMeta?.package_details ||
    patMeta?.packageDetails ||
    null;

  const resolveItemCode = (obj: any): string => {
    const idStr = obj?.id ? String(obj.id) : "";
    const snapCode = idStr && billedTestCodes[idStr] ? String(billedTestCodes[idStr]).trim() : "";
    if (snapCode) return snapCode;
    return obj?.code || obj?.testCode || obj?.test_code || `T-${(obj?.name || "").substring(0, 3).toUpperCase()}`;
  };

  // 1. First, check if report has booked_test_ids in its meta
  if (bill.reports && bill.reports.length > 0) {
    bill.reports.forEach((r: any) => {
      const bookedIds = r?.meta?.booked_test_ids || r?.meta?.bookedTestIds;
      if (Array.isArray(bookedIds) && bookedIds.length > 0) {
        bookedIds.forEach((tId: any) => {
          const testObj = allTestsMap?.get(String(tId));
          if (testObj) {
            const root = testObj.rootParent || testObj;
            const panelKey = root.id || root.name;
            if (!itemsMap.has(panelKey)) {
              itemsMap.set(panelKey, {
                id: root.id,
                name: root.name,
                code: resolveItemCode(root),
                category: root.category,
                sampleType: (root as any).sampleType || (root as any).sample_type || undefined,
                price: Number(root.price || 0),
                barcode: billBarcode,
              });
            }
          }
        });
      }
    });
  }

  // 2. Resolve tests from reports.results (resolving each parameter back to its top root panel)
  if (itemsMap.size === 0 && bill.reports && bill.reports.length > 0) {
    bill.reports.forEach((r: any) => {
      if (r.results && r.results.length > 0) {
        r.results.forEach((res: any) => {
          if (res.test) {
            // Find root parent: first try allTestsMap recursive map
            let testObj: any = (res.test.id && allTestsMap?.get(String(res.test.id))) || res.test;
            if (testObj.rootParent) {
              testObj = testObj.rootParent;
            } else {
              // Climb up parent hierarchy
              let depth = 0;
              while (testObj && depth < 10) {
                depth++;
                const parentId = testObj.parentId || testObj.parent_id || testObj.parent?.id;
                const parentObj = testObj.parent || (parentId && allTestsMap?.get(String(parentId)));
                if (!parentObj) break;
                testObj = parentObj.rootParent || parentObj;
              }
            }

            // Exclude anything that is still an unlinked sub-parameter (has parentId)
            const isChild = Boolean(testObj.parentId || testObj.parent_id);
            if (isChild) {
              const pId = testObj.parentId || testObj.parent_id;
              const parentFromMap = pId && allTestsMap?.get(String(pId));
              if (parentFromMap) {
                testObj = parentFromMap.rootParent || parentFromMap;
              }
            }

            const panelKey = testObj.id || testObj.name;
            if (testObj && !itemsMap.has(panelKey)) {
              itemsMap.set(panelKey, {
                id: testObj.id,
                name: testObj.name,
                code: resolveItemCode(testObj),
                category: testObj.category,
                sampleType: (testObj as any).sampleType || (testObj as any).sample_type || (testObj as any).sample || undefined,
                price: Number(testObj.price || 0),
                barcode: billBarcode,
              });
            }
          }
        });
      }
    });
  }

  const list = Array.from(itemsMap.values());
  const grandTotal = Number(bill.total || 0) + Number(bill.discount || 0);
  const pkgName = (bill.reports && (
    (bill.reports[0] as any)?.package_name ||
    (bill.reports[0] as any)?.packageName
  )) || (bill as any)?.packageName || (bill as any)?.package_name || packageDetails?.name || getReportPackage(bill.custom_id) || getReportPackage(bill.id) || (bill.patient?.custom_id ? getReportPackage(bill.patient.custom_id) : null) || null;

  if (list.length === 0) {
    return [{
      id: packageDetails?.id || "T-DEF",
      code: packageDetails?.code || "T-PANEL",
      name: pkgName || "Diagnostic Investigation Panel",
      price: grandTotal > 0 ? grandTotal : Number(bill.total || 0),
      category: pkgName ? "Health Package" : "Pathology",
      sampleType: undefined,
      barcode: billBarcode,
      isPackage: Boolean(pkgName),
    }];
  }

  // If there's only 1 item and its price is 0, assign the grand total
  if (list.length === 1 && list[0].price === 0 && grandTotal > 0) {
    list[0].price = grandTotal;
  }

  return buildPackageAwareBillItems({
    items: list,
    packageName: pkgName,
    packageDetails,
    showPackageTests,
    grossTotal: grandTotal,
    primaryBarcode: billBarcode,
  });
}

function formatBillDate(dStr: string | null | undefined): string {
  try {
    if (!dStr) return "—";
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return dStr;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = String(d.getDate()).padStart(2, "0");
    const mon = months[d.getMonth()];
    const yr = d.getFullYear();
    return `${day} ${mon} ${yr}`;
  } catch {
    return dStr || "—";
  }
}

function formatDateTime(dStr: string | null | undefined): string {
  try {
    if (!dStr) return "—";
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return dStr;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = String(d.getDate()).padStart(2, "0");
    const mon = months[d.getMonth()];
    const yr = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const strHours = String(hours).padStart(2, "0");
    return `${day} ${mon} ${yr}, ${strHours}:${minutes} ${ampm}`;
  } catch {
    return dStr || "—";
  }
}

// Helper: Resolve Bill Invoice Number safely across custom_id, customId, or id
function getBillInvoiceNo(bill: Bill | any | null | undefined): string {
  if (!bill) return "—";
  return (
    bill.custom_id ||
    bill.customId ||
    (bill.id ? `OPL-INV-${String(bill.id).slice(0, 6).toUpperCase()}` : "—")
  );
}

function normalizeBillObj(b: any): Bill {
  const invNo = b.custom_id || b.customId || (b.id ? `OPL-INV-${String(b.id).slice(0, 6).toUpperCase()}` : "");
  const total = Number(b.total || 0);
  const rawPaid = Number(b.paid_amount ?? b.paidAmount ?? 0);
  const isPaid = b.status === "PAID" || (total > 0 && rawPaid >= total) || Boolean(b.meta?.is_b2b_paid);
  const paid = isPaid && rawPaid === 0 ? total : rawPaid;
  const status = isPaid ? "PAID" : (rawPaid > 0 ? "PARTIAL" : (b.status || "UNPAID"));
  const payMode = resolvePaymentMode(b);

  return {
    ...b,
    custom_id: invNo,
    customId: invNo,
    total,
    paid_amount: paid,
    paidAmount: paid,
    status,
    payment_mode: b.payment_mode || b.paymentMode || payMode,
    paymentMode: b.payment_mode || b.paymentMode || payMode,
    created_at: b.created_at || b.createdAt,
    createdAt: b.createdAt || b.created_at,
    patient: b.patient ? {
      ...b.patient,
      custom_id: b.patient.custom_id || b.patient.customId || "",
      customId: b.patient.customId || b.patient.custom_id || "",
      ref_doctor: b.patient.ref_doctor || b.patient.refDoctor || "Self",
    } : b.patient
  };
}

export default function BillingPage() {
  const canGenerateOrderBill = useMemo(() => {
    const u = typeof window !== "undefined" ? getStoredUser() : null;
    return hasPermission(u, "can_generate_order_bill");
  }, []);
  const [bills, setBills] = useState<Bill[]>([]);
  const [labData, setLabData] = useState<any>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("lis_cached_lab");
        if (cached) return JSON.parse(cached);
      } catch { }
    }
    return null;
  });
  const [billSettings, setBillSettings] = useState<BillLayoutSettings>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("lis_cached_bill_settings");
        if (cached) return normalizeBillSettings(JSON.parse(cached));
      } catch { }
    }
    return normalizeBillSettings({});
  });
  const [allRawTests, setAllRawTests] = useState<Test[]>(() => {
    return getCachedPickerTestsSync();
  });
  const [availableMainTests, setAvailableMainTests] = useState<Test[]>(() => {
    const cached = getCachedPickerTestsSync();
    return cached.filter((t: any) => !t.parentId && !t.parent_id);
  });
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [staffUsers, setStaffUsers] = useState<any[]>([]);

  const ccUsers = useMemo(() => staffUsers.filter(u => String(u.role).toUpperCase().includes("COLLECTION")), [staffUsers]);
  const b2bUsers = useMemo(() => staffUsers.filter(u => String(u.role).toUpperCase() === "B2B"), [staffUsers]);
  const receptionistUsers = useMemo(() => staffUsers.filter(u => String(u.role).toUpperCase() === "RECEPTIONIST"), [staffUsers]);

  const [filterDate, setFilterDate] = useState(() => getTodayStr());
  const [dateMode, setDateMode] = useState<"single" | "range">("range");
  const [startDate, setStartDate] = useState(() => getStartOfMonthStr());
  const [endDate, setEndDate] = useState(() => getTodayStr());
  const [loading, setLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  const shiftDate = (days: number) => {
    setCurrentPage(1);
    setFilterDate((prev) => calcShiftDate(prev, days));
  };

  const setPreset = (preset: "today" | "yesterday" | "all") => {
    setCurrentPage(1);
    if (preset === "all") { setFilterDate(""); return; }
    if (preset === "yesterday") { setFilterDate(getYesterdayStr()); return; }
    setFilterDate(getTodayStr());
  };

  // Invoice Preview Modal State (Wide Landscape Layout)
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedBillForInvoice, setSelectedBillForInvoice] = useState<Bill | null>(null);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [invoiceZoom, setInvoiceZoom] = useState<number>(100);
  const toast = useToast();

  // Edit Bill & Tests Modal State (Spacious Landscape)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [billTests, setBillTests] = useState<Test[]>([]);
  const [testSearchInput, setTestSearchInput] = useState("");
  const [billingItemMode, setBillingItemMode] = useState<"TESTS" | "PACKAGES">("TESTS");
  const [availablePackages, setAvailablePackages] = useState<LabPackage[]>([]);
  const [isAddingTest, setIsAddingTest] = useState(false);
  const [discountVal, setDiscountVal] = useState("0");
  const [paidAmountVal, setPaidAmountVal] = useState("0");
  const [paymentStatus, setPaymentStatus] = useState("UNPAID");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string>("STAFF");
  const isB2B = currentUserRole === "B2B";
  const isCollectionCenter = currentUserRole === "COLLECTION_CENTER" || currentUserRole === "COLLECTION_CENTRE" || currentUser?.role === "COLLECTION_CENTER" || currentUser?.role === "COLLECTION_CENTRE";

  // Dues Received / Back Dues Collection State
  const [activeTab, setActiveTab] = useState<"invoices" | "dues_received">("invoices");
  const [duesCollectedList, setDuesCollectedList] = useState<any[]>([]);
  const [duesSummary, setDuesSummary] = useState<{
    total_dues_collected: number;
    cash_dues: number;
    upi_dues: number;
    other_dues: number;
    count: number;
  }>({
    total_dues_collected: 0,
    cash_dues: 0,
    upi_dues: 0,
    other_dues: 0,
    count: 0,
  });
  const [isDuesLoading, setIsDuesLoading] = useState(false);
  const [duesCurrentPage, setDuesCurrentPage] = useState<number>(1);
  const duesRowsPerPage = 20;

  useEffect(() => {
    setIsMounted(true);
    const user = getStoredUser();
    if (user) {
      setCurrentUser(user);
      if (user.role) setCurrentUserRole(user.role);
    }

    // Safely hydrate from localStorage after mount to completely prevent SSR hydration mismatches
    try {
      const cachedLab = localStorage.getItem("lis_cached_lab");
      if (cachedLab && !labData) setLabData(JSON.parse(cachedLab));

      const cachedBillSettings = localStorage.getItem("lis_cached_bill_settings");
      if (cachedBillSettings) {
        setBillSettings(normalizeBillSettings(JSON.parse(cachedBillSettings)));
      }

      const cachedTests = getCachedPickerTestsSync();
      if (cachedTests.length > 0 && allRawTests.length === 0) {
        setAllRawTests(cachedTests);
        setAvailableMainTests(cachedTests.filter((t: any) => !t.parentId && !t.parent_id));
      }

      const cachedBills = localStorage.getItem("lis_cached_bills");
      if (cachedBills) {
        const parsed = JSON.parse(cachedBills);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const mapped = parsed.map((b: any) => normalizeBillObj(b));
          setBills(mapped);
          // Only cancel skeleton if cached bills actually contain items matching current month default filter
          const monthStartStr = getStartOfMonthStr();
          const hasCurrentMonthBills = mapped.some((b: any) => {
            const billDate = getRecordLocalDate(b.createdAt || b.created_at || "");
            return Boolean(billDate && billDate >= monthStartStr);
          });
          if (hasCurrentMonthBills) {
            setLoading(false);
          }
        }
      }
    } catch { }

    fetchBills(false);
    fetchStaffUsers();

    // Low-priority background hydration for tests master so billing table displays in 0ms
    setTimeout(() => {
      fetchAvailableTests(false);
    }, 150);

    try {
      setAvailablePackages(getStoredPackages());
    } catch (e) { }

    const handleSync = (e?: any) => {
      const prefix = e?.detail?.prefix;
      if (!prefix || prefix.includes("bill") || prefix.includes("booking") || prefix.includes("payment")) {
        fetchBills(false);
      }
      if (!prefix || prefix.includes("test")) {
        fetchAvailableTests(false);
      }
    };
    window.addEventListener("lis_online_sync", handleSync);
    window.addEventListener("lis_cache_invalidated", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("lis_online_sync", handleSync);
      window.removeEventListener("lis_cache_invalidated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const activeBillDateRef = useRef({ dateMode, filterDate, startDate, endDate });
  activeBillDateRef.current = { dateMode, filterDate, startDate, endDate };

  const fetchBills = useCallback(async (forceRefresh?: boolean | any, targetDate?: string) => {
    const isForce = forceRefresh === true;
    const currentMode = activeBillDateRef.current.dateMode;
    const effectiveDate = targetDate !== undefined ? targetDate : activeBillDateRef.current.filterDate;
    const currentStart = activeBillDateRef.current.startDate;
    const currentEnd = activeBillDateRef.current.endDate;
    setIsFetching(true);
    try {
      if (isForce && bills.length === 0) {
        setLoading(true);
      }
      const params = new URLSearchParams();
      if (currentMode === "range") {
        if (currentStart) params.append("start_date", currentStart);
        if (currentEnd) params.append("end_date", currentEnd);
        params.append("limit", "250");
      } else {
        if (effectiveDate) {
          params.append("date", effectiveDate);
          params.append("limit", "200");
        } else {
          params.append("limit", "150");
        }
      }

      const data = await fetchFromLaravel(`/bills?${params.toString()}`, { skipCache: isForce });

      // In parallel, fetch dues collected for the active date / range
      const duesParams = new URLSearchParams();
      if (currentMode === "range") {
        if (currentStart) duesParams.append("start_date", currentStart);
        if (currentEnd) duesParams.append("end_date", currentEnd);
      } else {
        if (effectiveDate) duesParams.append("date", effectiveDate);
      }
      duesParams.append("limit", "250");

      setIsDuesLoading(true);
      fetchFromLaravel(`/bills/dues-collected?${duesParams.toString()}`, { skipCache: isForce })
        .then((duesRes: any) => {
          if (duesRes && (duesRes.status === "success" || Array.isArray(duesRes.data))) {
            const list = Array.isArray(duesRes.data) ? duesRes.data : [];
            setDuesCollectedList(list);
            if (duesRes.summary) {
              setDuesSummary({
                total_dues_collected: Number(duesRes.summary.total_dues_collected || 0),
                cash_dues: Number(duesRes.summary.cash_dues || 0),
                upi_dues: Number(duesRes.summary.upi_dues || 0),
                other_dues: Number(duesRes.summary.other_dues || 0),
                count: Number(duesRes.summary.count || list.length),
              });
            } else {
              let tot = 0, cSum = 0, uSum = 0;
              list.forEach((p: any) => {
                const amt = Number(p.amount || 0);
                tot += amt;
                const pMode = String(p.payment_type || p.paymentType || p.gateway || "").toUpperCase();
                if (pMode === "UPI") uSum += amt;
                else cSum += amt;
              });
              setDuesSummary({
                total_dues_collected: tot,
                cash_dues: cSum,
                upi_dues: uSum,
                other_dues: 0,
                count: list.length,
              });
            }
          }
        })
        .catch((err) => {
          console.warn("Dues collected fetch warning:", err);
        })
        .finally(() => {
          setIsDuesLoading(false);
        });

      if (currentMode === "single" && effectiveDate !== activeBillDateRef.current.filterDate) {
        return;
      }

      const rawList = Array.isArray(data) ? data : (data?.data || []);
      const billsList = rawList.map((b: any) => normalizeBillObj(b));
      setBills(billsList);

      if (currentMode === "single" && effectiveDate === getTodayStr()) {
        try {
          localStorage.setItem("lis_cached_bills", JSON.stringify(billsList));
        } catch { }
      }

      // Background fetch lab info if not cached yet
      if (!labData) {
        fetchFromLaravel("/lab").then(labRes => {
          if (labRes) {
            setLabData(labRes);
            const rawBill = labRes.bill_settings || labRes.billSettings;
            if (rawBill) {
              const parsedBill = normalizeBillSettings(rawBill);
              setBillSettings(parsedBill);
              try {
                localStorage.setItem("lis_cached_bill_settings", JSON.stringify(parsedBill));
              } catch { }
            }
            try {
              localStorage.setItem("lis_cached_lab", JSON.stringify(labRes));
            } catch { }
          }
        }).catch(() => { });
      }
    } catch (err) {
      console.error("Error fetching bills:", err);
      if (bills.length === 0) setBills([]);
    } finally {
      setLoading(false);
      setIsFetching(false);
    }
  }, [bills.length, labData]);

  // High-performance debounced live search (350ms) querying backend across all dates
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
        const res = await fetchFromLaravel(`/bills?${params.toString()}`);
        if (!isStale) {
          const rawList = Array.isArray(res) ? res : (res?.data || []);
          const billsList = rawList.map((b: any) => normalizeBillObj(b));
          setSearchResults(billsList);
        }
      } catch (err) {
        console.error("Bills live search error:", err);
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
  }, [search]);

  useEffect(() => {
    fetchBills(false);
    fetchAvailableTests(false);
  }, [dateMode, filterDate, startDate, endDate, fetchBills]);

  const fetchStaffUsers = async () => {
    try {
      const res = await fetchFromLaravel("/collection-centers");
      const list = Array.isArray(res) ? res : (res?.data || []);
      setStaffUsers(list);
    } catch (e) {
      console.error("Error fetching staff users for billing filter:", e);
    }
  };

  const fetchAvailableTests = async (force = false) => {
    try {
      const list = await fetchPickerTestsFast({ force });
      if (Array.isArray(list) && list.length > 0) {
        setAllRawTests(list);
        // Filter ONLY Main / Top-Level tests (no sub-parameters)
        const mainTestsOnly = list.filter((t: any) => !t.parentId && !t.parent_id);
        setAvailableMainTests(mainTestsOnly);
      }
    } catch (err) {
      console.error("Error fetching tests:", err);
    }
  };

  // Map of all tests for rapid hierarchy resolution (recursively mapping all sub-parameters to their root test)
  const allTestsMap = useMemo(() => {
    const map = new Map<string, any>();
    const indexTestRecursive = (test: any, rootParent: any) => {
      if (!test) return;
      if (test.id) {
        map.set(String(test.id), { ...test, rootParent });
      }
      if (test.code || test.testCode || test.test_code) {
        const c = String(test.code || test.testCode || test.test_code).toLowerCase().trim();
        if (c) map.set(c, { ...test, rootParent });
      }
      const subs = test.subTests || test.sub_tests || [];
      if (Array.isArray(subs)) {
        subs.forEach((sub: any) => indexTestRecursive(sub, rootParent));
      }
    };

    allRawTests.forEach((t) => {
      indexTestRecursive(t, t);
    });
    return map;
  }, [allRawTests]);

  const handleOpenEditDialog = (bill: Bill) => {
    if (availableMainTests.length === 0) {
      fetchAvailableTests();
    }
    setEditingBill(bill);

    // Extract currently attached MAIN tests only (no single sub-parameters)
    const currentTests: Test[] = [];
    const mainItems = getMainBillItems(bill, allTestsMap);
    mainItems.forEach((item) => {
      if (item.id) {
        currentTests.push({
          id: item.id,
          name: item.name,
          price: item.price,
          category: item.category || "Pathology",
        });
      }
    });

    setBillTests(currentTests);
    setDiscountVal(isB2B ? "0" : (bill.discount?.toString() || "0"));
    setPaidAmountVal(isB2B ? "0" : (bill.paid_amount ? bill.paid_amount.toString() : "0"));
    setPaymentStatus(isB2B ? "UNPAID" : (bill.status || "UNPAID"));
    setError(null);
    setSuccess(null);
    setIsAddingTest(false);
    setTestSearchInput("");
    setIsEditDialogOpen(true);
  };

  const handleRemoveTest = (testId: string) => {
    setBillTests(prev => prev.filter(t => t.id !== testId));
  };

  const handleAddTestToBill = (test: Test) => {
    if (!billTests.some(t => t.id === test.id)) {
      setBillTests(prev => [...prev, test]);
    }
    setIsAddingTest(false);
    setTestSearchInput("");
  };

  const handleAddPackageToBill = (pkg: LabPackage) => {
    const newTests: Test[] = [];
    (pkg.tests || []).forEach(pt => {
      const matched = allRawTests.find(
        at => at.id === pt.id ||
          (pt.code && (at.code || "").toLowerCase() === (pt.code || "").toLowerCase()) ||
          ((at.name || "").toLowerCase().trim() === (pt.name || "").toLowerCase().trim())
      );
      const testToAdd: Test = matched ? {
        id: matched.id,
        name: matched.name,
        category: matched.category || pt.category || "Pathology",
        price: matched.price || pt.price || 0,
        code: matched.code || pt.code,
      } : {
        id: pt.id,
        name: pt.name,
        category: pt.category || "Pathology",
        price: pt.price || 0,
        code: pt.code,
      };

      if (!billTests.some(bt => bt.id === testToAdd.id)) {
        newTests.push(testToAdd);
      }
    });
    if (newTests.length > 0) {
      setBillTests(prev => [...prev, ...newTests]);
    }
    setIsAddingTest(false);
    setTestSearchInput("");
  };

  // Recalculate totals dynamically inside edit dialog
  const editSubtotal = billTests.reduce((sum, t) => sum + (Number(t.price) || 0), 0);
  const editDiscount = isB2B ? 0 : Math.min(editSubtotal, Math.max(0, parseFloat(discountVal) || 0));
  const editNetTotal = Math.max(0, editSubtotal - editDiscount);
  const editPaid = isB2B ? 0 : Math.max(0, parseFloat(paidAmountVal) || 0);
  const isFullyPaid = !isB2B && editNetTotal > 0 && editPaid >= editNetTotal;

  // Toggle or auto-fill full cash payment
  const handleTogglePaidFull = (forcePaid?: boolean) => {
    if (isB2B) return;
    const shouldBePaid = forcePaid !== undefined ? forcePaid : !isFullyPaid;
    if (shouldBePaid) {
      setPaidAmountVal(editNetTotal.toFixed(2));
      setPaymentStatus("PAID");
    } else {
      setPaidAmountVal("0");
      setPaymentStatus("UNPAID");
    }
  };

  const [updatingBillId, setUpdatingBillId] = useState<string | null>(null);

  // Toggle paid <-> unpaid directly from table row status button
  const handleToggleBillStatus = async (bill: Bill, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isB2B) {
      toast.info("B2B Invoice", "B2B partner accounts are settled automatically via the wallet.");
      return;
    }
    if (updatingBillId === bill.id) return;

    const isCurrentlyPaid = bill.status === "PAID" || (Number(bill.paid_amount || 0) >= (Number(bill.total || 0) - Number(bill.discount || 0)) && Number(bill.total || 0) > 0);
    const newStatus = isCurrentlyPaid ? "UNPAID" : "PAID";
    const netTotal = Math.max(0, (Number(bill.total) || 0) - (Number(bill.discount) || 0));
    const newPaidAmount = isCurrentlyPaid ? 0 : netTotal;
    const newPaymentMode = isCurrentlyPaid ? "UNPAID" : (bill.payment_mode || bill.paymentMode || "CASH");

    // Instant optimistic update in local state for sub-millisecond response
    const previousBills = [...bills];
    setBills(prev => prev.map(b => {
      if (b.id === bill.id) {
        return {
          ...b,
          status: newStatus,
          paid_amount: newPaidAmount,
          payment_mode: newPaymentMode,
          paymentMode: newPaymentMode,
        };
      }
      return b;
    }));

    try {
      setUpdatingBillId(bill.id);
      const res = await fetchFromLaravel(`/bills/${bill.id}`, {
        method: "PUT",
        body: JSON.stringify({
          status: newStatus,
          paid_amount: newPaidAmount,
          payment_mode: newPaymentMode,
        }),
      });

      if (res && (res.id || res.custom_id)) {
        const normalized = normalizeBillObj(res);
        setBills(prev => prev.map(b => (b.id === normalized.id ? normalized : b)));
        try {
          const cachedBills = localStorage.getItem("lis_cached_bills");
          if (cachedBills) {
            const list = JSON.parse(cachedBills);
            const updatedList = list.map((b: any) => (b.id === normalized.id ? normalized : b));
            localStorage.setItem("lis_cached_bills", JSON.stringify(updatedList));
          }
        } catch { }

        toast.success(
          newStatus === "PAID" ? "Marked as Paid" : "Marked as Unpaid",
          newStatus === "PAID"
            ? `Invoice #${getBillInvoiceNo(bill)} marked as PAID (₹${netTotal.toFixed(2)})`
            : `Invoice #${getBillInvoiceNo(bill)} marked as UNPAID`
        );
      } else {
        fetchBills(false, filterDate);
      }
    } catch (err: any) {
      console.error("Failed to toggle bill status:", err);
      setBills(previousBills);
      toast.error("Status Update Failed", err?.message || "Could not update invoice status.");
    } finally {
      setUpdatingBillId(null);
    }
  };

  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBill) return;
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const finalPaid = isB2B ? 0 : editPaid;
      const finalStatus = isB2B ? "UNPAID" : (finalPaid >= editNetTotal || paymentStatus === "PAID" ? "PAID" : (finalPaid > 0 ? "PARTIAL" : "UNPAID"));
      const resolvedPaid = isB2B ? 0 : (finalStatus === "PAID" ? Math.max(finalPaid, editNetTotal) : finalPaid);

      const payload: any = {
        discount: isB2B ? 0 : editDiscount,
        total: editNetTotal,
        paid_amount: resolvedPaid,
        status: finalStatus,
      };

      if (billTests.length > 0) {
        payload.test_ids = billTests.map(t => t.id);
      }

      const updatedBill = await fetchFromLaravel(`/bills/${editingBill.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      // Instantly update the bill in local state & cache
      if (updatedBill && (updatedBill.id || updatedBill.custom_id)) {
        const normalized = normalizeBillObj(updatedBill);
        setBills(prev => prev.map(b => (b.id === normalized.id ? normalized : b)));
        try {
          const cachedBills = localStorage.getItem("lis_cached_bills");
          if (cachedBills) {
            const list = JSON.parse(cachedBills);
            const updatedList = list.map((b: any) => (b.id === normalized.id ? normalized : b));
            localStorage.setItem("lis_cached_bills", JSON.stringify(updatedList));
          }
        } catch { }
      }

      // Close modal immediately for a snappy, instantaneous experience
      setIsEditDialogOpen(false);
      setSuccess(null);

      // Refresh in background without blocking UI
      fetchBills();
    } catch (err: any) {
      setError(err.message || "Failed to update invoice.");
    } finally {
      setSaving(false);
    }
  };

  const invoicePrintRef = useRef<HTMLDivElement>(null);

  // Pre-warm the native vector PDF blob in the background when the invoice modal opens
  useEffect(() => {
    if (isInvoiceModalOpen && selectedBillForInvoice && invoicePrintRef.current) {
      const pName = (selectedBillForInvoice.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
      const invNo = getBillInvoiceNo(selectedBillForInvoice).replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `Invoice_${invNo}_${pName}.pdf`;
      const timer = setTimeout(() => {
        if (invoicePrintRef.current) {
          prefetchNativePdf({ printContainer: invoicePrintRef.current, filename });
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isInvoiceModalOpen, selectedBillForInvoice]);

  const handleOpenInvoiceModal = (bill: Bill) => {
    setSelectedBillForInvoice(bill);
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setInvoiceZoom(75);
    } else {
      setInvoiceZoom(100);
    }
    setIsInvoiceModalOpen(true);
  };

  const handlePrintWindow = () => {
    if (invoicePrintRef.current) {
      printInvoiceElement(invoicePrintRef.current, `Invoice_${getBillInvoiceNo(selectedBillForInvoice)}`);
    } else {
      window.print();
    }
  };

  const handleSendWhatsAppInvoice = () => {
    if (!selectedBillForInvoice) return;
    const phone = selectedBillForInvoice.patient?.phone;
    const digitsOnly = phone ? phone.replace(/[^0-9]/g, "") : "";
    if (!digitsOnly || digitsOnly.length < 10) {
      toast.error("Invalid Phone", "Patient does not have a valid 10-digit mobile number for WhatsApp delivery.");
      return;
    }
    if (!invoicePrintRef.current) {
      toast.error("Not Ready", "Invoice preview is still rendering. Please wait a moment.");
      return;
    }

    const tenDigits = digitsOnly.slice(-10);

    const toastId = toast.loading("Sending WhatsApp...", `Delivering tax invoice PDF to +91 ${tenDigits}...`);

    // Run PDF generation & confirmed Meta Cloud API dispatch
    (async () => {
      try {
        const container = invoicePrintRef.current;
        if (!container) {
          toast.dismiss(toastId);
          return;
        }

        const pName = (selectedBillForInvoice.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
        const invNo = getBillInvoiceNo(selectedBillForInvoice).replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `Invoice_${invNo}_${pName}.pdf`;

        const pdfBase64 = await getNativePdfBase64({
          printContainer: container,
          filename,
        });

        const res = await fetchFromLaravel(`/bills/${selectedBillForInvoice.id}/send-whatsapp`, {
          method: "POST",
          body: JSON.stringify({
            pdf_base64: pdfBase64,
            phone: tenDigits,
            async: false,
          }),
        });

        toast.dismiss(toastId);
        if (res && (res.status === "error" || res.error)) {
          toast.error("WhatsApp Dispatch Failed", res?.message || "Could not deliver WhatsApp message via Meta Cloud API.");
        } else {
          toast.success("Sent on WhatsApp!", res?.message || `Tax invoice PDF delivered to +91 ${tenDigits}.`);
        }
      } catch (err: any) {
        toast.dismiss(toastId);
        console.error("WhatsApp invoice dispatch error:", err);
        toast.error("WhatsApp Error", err?.message || "An unexpected error occurred while delivering invoice via WhatsApp.");
      }
    })();
  };

  const handleDownloadInvoicePdf = async () => {
    if (!selectedBillForInvoice || !invoicePrintRef.current) return;
    setIsDownloadingPdf(true);
    try {
      const pName = (selectedBillForInvoice.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
      const invNo = getBillInvoiceNo(selectedBillForInvoice).replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `Invoice_${invNo}_${pName}.pdf`;

      await downloadNativePdf({
        printContainer: invoicePrintRef.current,
        filename,
      });
      toast.success("Downloaded!", "Tax invoice vector PDF downloaded successfully.");
    } catch (err: any) {
      console.error("PDF download error:", err);
      toast.error("Download Failed", err?.message || "Could not generate vector PDF.");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Calculations & Filters
  const safeBills = Array.isArray(bills) ? bills : [];

  // Merge live search results with in-memory bills
  const candidateBills = useMemo(() => {
    if (searchResults && search.trim().length >= 2) {
      const map = new Map<string, any>();
      searchResults.forEach((b: any) => {
        if (b?.id) map.set(String(b.id), b);
      });
      safeBills.forEach((b: any) => {
        if (b?.id && !map.has(String(b.id))) {
          map.set(String(b.id), b);
        }
      });
      return Array.from(map.values());
    }
    return safeBills;
  }, [safeBills, searchResults, search]);

  const filteredBills = candidateBills.filter((b) => {
    if (!b) return false;
    const patName = formatPatientListDisplayName(b.patient?.name, b.patient?.designation);
    const rawPatName = b.patient?.name || "";
    const patId = b.patient?.custom_id || (b.patient as any)?.customId || "";
    const billId = getBillInvoiceNo(b);
    const phone = b.patient?.phone || "";
    const billDate = getRecordLocalDate(b.createdAt || b.created_at);

    const q = search.toLowerCase().trim();
    const cleanQ = q.replace(/\D/g, "");
    const barcode = String(b.patient?.vial_barcode || (b.patient as any)?.vialBarcode || "");
    const uhid = String(b.patient?.uhid || "");
    const cleanPhone = String(phone || "").replace(/\D/g, "");

    const matchesSearch = !q ||
      patName.toLowerCase().includes(q) ||
      rawPatName.toLowerCase().includes(q) ||
      patId.toLowerCase().includes(q) ||
      billId.toLowerCase().includes(q) ||
      phone.includes(q) ||
      (cleanQ.length >= 3 && cleanPhone.includes(cleanQ)) ||
      barcode.toLowerCase().includes(q) ||
      uhid.toLowerCase().includes(q) ||
      String(b.patient?.ref_doctor || (b.patient as any)?.refDoctor || "").toLowerCase().includes(q) ||
      (Array.isArray(b.reports) && b.reports.some((r: any) => String(r.custom_id || r.customId || r.id || "").toLowerCase().includes(q)));

    const matchesStatus = statusFilter === "ALL" || b.status === statusFilter;
    // When searching, bypass date restriction!
    const matchesDate = q.length > 0
      ? true
      : dateMode === "range"
        ? ((!startDate || billDate >= startDate) && (!endDate || billDate <= endDate))
        : (filterDate ? billDate === filterDate : true);

    const matchesSource = (() => {
      if (sourceFilter === "ALL") return true;

      const p: any = b.patient || {};
      const pMeta = (p.meta && typeof p.meta === "object") ? p.meta : {};
      const r: any = (Array.isArray(b.reports) && b.reports[0]) ? b.reports[0] : {};
      const rMeta = (r.meta && typeof r.meta === "object") ? r.meta : {};

      const creatorId = String(
        r.created_by_id ||
        r.createdById ||
        rMeta.created_by_id ||
        rMeta.createdById ||
        p.created_by_id ||
        p.createdById ||
        pMeta.created_by_id ||
        pMeta.createdById ||
        ""
      );

      const ccId = String(
        rMeta.collection_center_id ||
        rMeta.collectionCenterId ||
        pMeta.collection_center_id ||
        pMeta.collectionCenterId ||
        ""
      );

      const b2bId = String(
        rMeta.b2b_user_id ||
        rMeta.b2bUserId ||
        pMeta.b2b_user_id ||
        pMeta.b2bUserId ||
        ""
      );

      const role = String(
        rMeta.created_by_role ||
        rMeta.createdByRole ||
        pMeta.created_by_role ||
        pMeta.createdByRole ||
        ""
      ).toUpperCase();

      const isCC = role === "COLLECTION_CENTER" || role === "COLLECTION_CENTRE" || Boolean(ccId);
      const isB2BRecord = role === "B2B" || Boolean(b2bId) || p.created_by_role === "B2B";
      const isReceptionist = role === "RECEPTIONIST";
      const isMainLab = !isCC && !isB2BRecord && !isReceptionist;

      // Strictly isolate B2B bills away from the main Billing Desk
      if (!isB2B && isB2BRecord) {
        return false;
      }

      if (sourceFilter === "MAIN_LAB") {
        return isMainLab;
      }
      if (sourceFilter === "ROLE_CC") {
        return isCC;
      }
      if (sourceFilter === "ROLE_RECEPTIONIST") {
        return isReceptionist;
      }
      if (sourceFilter.startsWith("USER_")) {
        const targetUserId = sourceFilter.replace("USER_", "");
        const targetUser = staffUsers.find(u => String(u.id) === targetUserId);
        const targetName = (targetUser?.name || "").toLowerCase();
        const targetLabName = (targetUser?.labName || targetUser?.lab_name || "").toLowerCase();
        const collectedAt = String(p.collected_at || "").toLowerCase();

        return (
          creatorId === targetUserId ||
          ccId === targetUserId ||
          b2bId === targetUserId ||
          (Boolean(targetName) && collectedAt.includes(targetName)) ||
          (Boolean(targetLabName) && collectedAt.includes(targetLabName))
        );
      }
      return true;
    })();

    return matchesSearch && matchesStatus && matchesDate && matchesSource;
  });

  const isBillFullyPaid = (b: any) => b.status === "PAID" || (Number(b.total || 0) > 0 && Number(b.paid_amount || 0) >= Number(b.total || 0));
  const totalInvoiced = filteredBills.reduce((acc, b) => acc + (Number(b.total) || 0), 0);
  const totalCollected = filteredBills.reduce((acc, b) => acc + (isBillFullyPaid(b) ? (Number(b.total) || 0) : (Number(b.paid_amount) || 0)), 0);
  const totalDue = filteredBills.reduce((acc, b) => acc + (isBillFullyPaid(b) ? 0 : Math.max(0, (Number(b.total) || 0) - (Number(b.paid_amount) || 0))), 0);
  const paidCount = filteredBills.filter((b) => isBillFullyPaid(b)).length;
  const unpaidCount = filteredBills.filter((b) => !isBillFullyPaid(b)).length;

  // Daily Payment Split (Cash vs UPI collections)
  const { cashTotal, upiTotal, cashCount, upiCount } = useMemo(() => {
    let cashSum = 0;
    let upiSum = 0;
    let cashCnt = 0;
    let upiCnt = 0;

    filteredBills.forEach((b) => {
      const isPaid = isBillFullyPaid(b);
      const paid = isPaid ? Number(b.total || 0) : Number(b.paid_amount || 0);
      if (paid <= 0) return;

      const mode = resolvePaymentMode(b);
      if (mode === "UPI") {
        upiSum += paid;
        upiCnt++;
      } else {
        cashSum += paid;
        cashCnt++;
      }
    });

    return {
      cashTotal: cashSum,
      upiTotal: upiSum,
      cashCount: cashCnt,
      upiCount: upiCnt,
    };
  }, [filteredBills, isB2B]);

  // Filter dues collected by search & source filters
  const filteredDues = useMemo(() => {
    return duesCollectedList.filter((p: any) => {
      if (!p) return false;
      const q = search.toLowerCase().trim();
      const cleanQ = q.replace(/\D/g, "");

      const txnid = String(p.txnid || "").toLowerCase();
      const pat = p.bill?.patient || {};
      const patName = formatPatientListDisplayName(pat.name, pat.designation);
      const rawPatName = pat.name || "";
      const patId = String(pat.custom_id || pat.customId || "");
      const phone = String(pat.phone || "");
      const cleanPhone = phone.replace(/\D/g, "");
      const billId = String(p.bill?.custom_id || p.bill?.customId || "");

      const matchesSearch = !q ||
        txnid.includes(q) ||
        patName.toLowerCase().includes(q) ||
        rawPatName.toLowerCase().includes(q) ||
        patId.toLowerCase().includes(q) ||
        billId.toLowerCase().includes(q) ||
        phone.includes(q) ||
        (cleanQ.length >= 3 && cleanPhone.includes(cleanQ));

      const matchesSource = (() => {
        if (sourceFilter === "ALL") return true;
        const pMeta = (pat.meta && typeof pat.meta === "object") ? pat.meta : {};
        const creatorId = String(pat.created_by_id || pat.createdById || pMeta.created_by_id || pMeta.createdById || "");
        const ccId = String(pMeta.collection_center_id || pMeta.collectionCenterId || "");
        const b2bId = String(pMeta.b2b_user_id || pMeta.b2bUserId || "");
        const role = String(pMeta.created_by_role || pMeta.createdByRole || "").toUpperCase();
        const isCC = role === "COLLECTION_CENTER" || role === "COLLECTION_CENTRE" || Boolean(ccId);
        const isReceptionist = role === "RECEPTIONIST";
        const isMainLab = !isCC && !Boolean(b2bId) && !isReceptionist;

        if (sourceFilter === "MAIN_LAB") return isMainLab;
        if (sourceFilter === "ROLE_CC") return isCC;
        if (sourceFilter === "ROLE_RECEPTIONIST") return isReceptionist;
        if (sourceFilter.startsWith("USER_")) {
          const targetUserId = sourceFilter.replace("USER_", "");
          return creatorId === targetUserId || ccId === targetUserId || b2bId === targetUserId;
        }
        return true;
      })();

      return matchesSearch && matchesSource;
    });
  }, [duesCollectedList, search, sourceFilter]);

  // Back Dues Calculation:
  // Payments collected on the active date for bills generated on PRIOR dates (not part of today's filteredBills)
  const { backDuesTotal, backDuesCash, backDuesUpi, backDuesCashCount, backDuesUpiCount } = useMemo(() => {
    const filteredBillIds = new Set(filteredBills.map(b => String(b.id)));
    let bTotal = 0;
    let bCash = 0;
    let bUpi = 0;
    let bCashCount = 0;
    let bUpiCount = 0;

    filteredDues.forEach((p: any) => {
      const billId = String(p.bill_id || p.billId || p.bill?.id || "");
      // Only include back dues from bills not already counted in filteredBills
      if (!filteredBillIds.has(billId)) {
        const amt = Number(p.amount || 0);
        bTotal += amt;
        const mode = String(p.payment_type || p.paymentType || p.gateway || "").toUpperCase();
        if (mode === "UPI") {
          bUpi += amt;
          bUpiCount++;
        } else {
          bCash += amt;
          bCashCount++;
        }
      }
    });

    return {
      backDuesTotal: bTotal,
      backDuesCash: bCash,
      backDuesUpi: bUpi,
      backDuesCashCount: bCashCount,
      backDuesUpiCount: bUpiCount,
    };
  }, [filteredDues, filteredBills]);

  // Effective Daily Metrics (Combining today's invoices + today's collected back dues for exact counter cash tally)
  const effectiveTotalCollected = totalCollected + backDuesTotal;
  const effectiveCashTotal = cashTotal + backDuesCash;
  const effectiveUpiTotal = upiTotal + backDuesUpi;
  const effectiveCashCount = cashCount + backDuesCashCount;
  const effectiveUpiCount = upiCount + backDuesUpiCount;

  const totalSplitSum = effectiveCashTotal + effectiveUpiTotal;
  const cashPct = totalSplitSum > 0 ? Math.round((effectiveCashTotal / totalSplitSum) * 100) : 50;
  const upiPct = totalSplitSum > 0 ? (100 - cashPct) : 50;

  const totalRows = filteredBills.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));
  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentRows = filteredBills.slice(indexOfFirstRow, indexOfLastRow);

  // Pagination for Dues Received Table
  const duesTotalRows = filteredDues.length;
  const duesTotalPages = Math.max(1, Math.ceil(duesTotalRows / duesRowsPerPage));
  const duesIndexOfLastRow = duesCurrentPage * duesRowsPerPage;
  const duesIndexOfFirstRow = duesIndexOfLastRow - duesRowsPerPage;
  const currentDuesRows = filteredDues.slice(duesIndexOfFirstRow, duesIndexOfLastRow);

  useEffect(() => {
    setCurrentPage(1);
    setDuesCurrentPage(1);
  }, [search, statusFilter, filterDate]);

  const filteredAvailableTests = availableMainTests.filter(t => {
    const q = testSearchInput.toLowerCase().trim();
    if (!q) return true;
    const name = (t.name || "").toLowerCase();
    const code = ((t as any).code || (t as any).testCode || (t as any).test_code || (t as any).id || "").toLowerCase();
    const cat = (t.category || "").toLowerCase();
    return name.includes(q) || code.includes(q) || cat.includes(q);
  });

  const filteredAvailablePackages = useMemo(() => {
    const q = testSearchInput.toLowerCase().trim();
    if (!q) return availablePackages;
    return availablePackages.filter(p =>
      p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)
    );
  }, [availablePackages, testSearchInput]);

  const invoiceMainItems = useMemo(() => {
    return getMainBillItems(selectedBillForInvoice, allTestsMap, Boolean(billSettings.showPackageTests));
  }, [selectedBillForInvoice, allTestsMap, billSettings.showPackageTests]);

  // True only when completely empty and fetching from scratch
  const isTableLoading = (loading && bills.length === 0) || (isFetching && bills.length === 0);

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-6 pb-12 text-foreground">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Billing &amp; Invoices
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Comprehensive billing, revenue tracking, patient invoices, and ledger settlements.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchBills(true)}
            disabled={isFetching}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-md border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors cursor-pointer disabled:opacity-75"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-primary" : "text-muted-foreground"}`} />
            <span>{isFetching ? "Syncing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Billed */}
        <div className="p-4 sm:p-5 rounded-lg border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Total Billed</span>
            <div className="h-9 w-9 rounded-md bg-primary/10 text-primary flex items-center justify-center">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            {isTableLoading ? (
              <div className="space-y-2 py-0.5">
                <div className="h-7 w-28 rounded-sm bg-muted" />
                <div className="h-3 w-36 rounded-sm bg-muted" />
              </div>
            ) : (
              <>
                <p className="text-2xl font-bold text-foreground font-mono tabular-nums">₹{totalInvoiced.toFixed(2)}</p>
                <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">{filteredBills.length} invoices on selected date</p>
              </>
            )}
          </div>
        </div>

        {/* Total Collected */}
        <div className="p-4 sm:p-5 rounded-lg border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">Total Collected</span>
            <div className="h-9 w-9 rounded-md bg-primary/10 text-primary flex items-center justify-center">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            {isTableLoading ? (
              <div className="space-y-2 py-0.5">
                <div className="h-7 w-28 rounded-sm bg-muted" />
                <div className="h-3 w-32 rounded-sm bg-muted" />
              </div>
            ) : (
              <>
                <p className="text-2xl font-bold text-primary font-mono tabular-nums">₹{effectiveTotalCollected.toFixed(2)}</p>
                <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">
                  {backDuesTotal > 0 ? (
                    <span className="text-primary font-semibold">
                      Includes ₹{backDuesTotal.toFixed(2)} back dues
                    </span>
                  ) : (
                    `${paidCount} fully paid accounts`
                  )}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Outstanding Due */}
        <div className="p-4 sm:p-5 rounded-lg border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Outstanding Balance</span>
            <div className="h-9 w-9 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            {isTableLoading ? (
              <div className="space-y-2 py-0.5">
                <div className="h-7 w-28 rounded-sm bg-muted" />
                <div className="h-3 w-36 rounded-sm bg-muted" />
              </div>
            ) : (
              <>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 font-mono tabular-nums">₹{totalDue.toFixed(2)}</p>
                <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">{unpaidCount} invoices with balance</p>
              </>
            )}
          </div>
        </div>

        {/* Collection Efficiency */}
        <div className="p-4 sm:p-5 rounded-lg border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Collection Rate</span>
            <div className="h-9 w-9 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            {isTableLoading ? (
              <div className="space-y-2 py-0.5">
                <div className="h-7 w-20 rounded-sm bg-muted" />
                <div className="h-3 w-32 rounded-sm bg-muted" />
              </div>
            ) : (
              <>
                <p className="text-2xl font-bold text-foreground font-mono tabular-nums">
                  {totalInvoiced > 0 ? ((effectiveTotalCollected / totalInvoiced) * 100).toFixed(1) : "100"}%
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">Settlement efficiency</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Daily Payment Split Card (Cash vs UPI Breakdown & Today Dues) */}
      <div className="p-4 sm:p-5 rounded-lg border border-border bg-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/70 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-foreground">
                Daily Payment Split (Cash vs UPI & Dues)
              </h3>
              <p className="text-[11px] text-muted-foreground">
                {dateMode === "range"
                  ? (startDate && endDate ? `Real-time collection & dues from ${startDate} to ${endDate}` : "Custom date range collection distribution")
                  : (filterDate ? `Real-time collection distribution for ${filterDate === getTodayStr() ? "Today" : filterDate}` : "Overall collection split across all recorded invoices")}
              </p>
            </div>
          </div>
          {duesSummary.total_dues_collected > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab("dues_received")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20 transition-all cursor-pointer w-fit"
              title="Click to view all back dues collected on this date"
            >
              <IndianRupee className="h-3.5 w-3.5" />
              <span>₹{duesSummary.total_dues_collected.toFixed(2)} Dues Received</span>
              <span className="text-[10px] opacity-80">({duesSummary.count})</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Cash Card */}
          <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs">
                <Banknote className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Cash Received</span>
                <p className="font-mono text-2xl font-black text-foreground">₹{effectiveCashTotal.toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {effectiveCashCount} cash payments · {totalSplitSum > 0 ? cashPct : 0}% of settled total
                  {backDuesCash > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold block mt-0.5">
                      (Includes ₹{backDuesCash.toFixed(2)} from back dues)
                    </span>
                  )}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              CASH
            </span>
          </div>

          {/* UPI Card */}
          <div className="p-4 rounded-xl border border-blue-500/25 bg-blue-500/5 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-2xs">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">UPI Received</span>
                <p className="font-mono text-2xl font-black text-foreground">₹{effectiveUpiTotal.toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {effectiveUpiCount} UPI / QR payments · {totalSplitSum > 0 ? upiPct : 0}% of settled total
                  {backDuesUpi > 0 && (
                    <span className="text-blue-600 dark:text-blue-400 font-semibold block mt-0.5">
                      (Includes ₹{backDuesUpi.toFixed(2)} from back dues)
                    </span>
                  )}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30">
              UPI
            </span>
          </div>

          {/* Today Dues Bill Card */}
          <div className="p-4 rounded-xl border border-rose-500/25 bg-rose-500/5 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 shadow-2xs">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Today Dues Bill</span>
                <p className="font-mono text-2xl font-black text-rose-600 dark:text-rose-400">₹{totalDue.toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {unpaidCount} pending due bill{unpaidCount === 1 ? "" : "s"} · {totalInvoiced > 0 ? Math.round((totalDue / totalInvoiced) * 100) : 0}% of total
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30">
              DUES
            </span>
          </div>
        </div>

      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 bg-card/70 p-4 rounded-xl border border-border/80 shadow-sm">
        {/* Row 1: Search */}
        <div className="relative w-full">
          {isSearching ? (
            <Loader2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
          ) : (
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60 pointer-events-none" />
          )}
          <input
            type="text"
            placeholder="Search patient name, phone, PID, invoice ID, barcode, UHID, report ID…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className={`w-full pl-9 ${search ? "pr-9" : "pr-4"} py-2 bg-background border border-border/90 rounded-lg text-xs outline-none focus:border-primary transition-all text-foreground`}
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

        {/* Row 2: Date filter + Status & Source filters */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 w-full">
          {/* Date Filter Ribbon */}
          <DateFilterRibbon
            dateMode={dateMode}
            onDateModeChange={(m) => { setDateMode(m); setCurrentPage(1); }}
            singleDate={filterDate}
            onSingleDateChange={(d) => { setFilterDate(d); setCurrentPage(1); }}
            startDate={startDate}
            onStartDateChange={(d) => { setStartDate(d); setCurrentPage(1); }}
            endDate={endDate}
            onEndDateChange={(d) => { setEndDate(d); setCurrentPage(1); }}
            onShiftSingleDate={shiftDate}
            hide30Days={true}
          />

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <div className="min-w-[130px] flex-1 sm:flex-none sm:w-36">
              <Select value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="PAID">Paid</SelectItem>
                  <SelectItem value="PARTIAL">Partial</SelectItem>
                  <SelectItem value="UNPAID">Unpaid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Booking Source / User Filter (Collection Centre, B2B, Receptionist, Main Lab) */}
            <div className="min-w-[170px] flex-1 sm:flex-none sm:w-56">
              <Select value={sourceFilter} onValueChange={(val) => { setSourceFilter(val); setCurrentPage(1); }}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="All Sources & Users" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="ALL">All Sources & Users</SelectItem>
                  <SelectItem value="MAIN_LAB">Main Lab (Direct In-house)</SelectItem>

                  {/* Role Groups */}
                  <SelectItem value="ROLE_CC">All Collection Centres</SelectItem>
                  <SelectItem value="ROLE_RECEPTIONIST">All Receptionists</SelectItem>

                  {/* Individual Admin-Added Collection Centres */}
                  {ccUsers.length > 0 && (
                    <>
                      <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider bg-muted/50 border-t border-border/40 mt-1">
                        Collection Centres
                      </div>
                      {ccUsers.map((u: any) => (
                        <SelectItem key={u.id} value={`USER_${u.id}`}>
                          CC: {u.labName || u.name}
                        </SelectItem>
                      ))}
                    </>
                  )}



                  {/* Individual Admin-Added Receptionists */}
                  {receptionistUsers.length > 0 && (
                    <>
                      <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider bg-muted/50 border-t border-border/40 mt-1">
                        Receptionists / Staff
                      </div>
                      {receptionistUsers.map((u: any) => (
                        <SelectItem key={u.id} value={`USER_${u.id}`}>
                          Staff: {u.name}
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Table Section Tabs: All Invoices vs Dues Received */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-muted/60 rounded-xl border border-border/80 w-fit">
          <button
            type="button"
            onClick={() => setActiveTab("invoices")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "invoices"
                ? "bg-card text-foreground shadow-xs border border-border/90"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
            }`}
          >
            <Receipt className="h-3.5 w-3.5 text-primary" />
            <span>All Invoices</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary font-mono font-bold">
              {filteredBills.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("dues_received")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "dues_received"
                ? "bg-card text-foreground shadow-xs border border-border/90"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
            }`}
          >
            <IndianRupee className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Dues Received</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
              filteredDues.length > 0
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-muted text-muted-foreground"
            }`}>
              {filteredDues.length}{duesSummary.total_dues_collected > 0 ? ` · ₹${duesSummary.total_dues_collected.toFixed(0)}` : ""}
            </span>
          </button>
        </div>

        {activeTab === "dues_received" && (
          <div className="flex flex-wrap items-center gap-3 text-xs bg-card/60 px-3.5 py-1.5 rounded-xl border border-border/70">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Dues Total:
            </span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
              ₹{duesSummary.total_dues_collected.toFixed(2)}
            </span>
            <span className="text-muted-foreground/40">|</span>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Banknote className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              Cash: <strong className="text-foreground font-mono">₹{duesSummary.cash_dues.toFixed(2)}</strong>
            </span>
            <span className="text-muted-foreground/40">|</span>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <QrCode className="h-3 w-3 text-blue-600 dark:text-blue-400" />
              UPI: <strong className="text-foreground font-mono">₹{duesSummary.upi_dues.toFixed(2)}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Main Table Container */}
      <div className="w-full max-w-full bg-card border border-border/80 rounded-xl overflow-hidden shadow-sm relative">
        {/* Top Micro-Progress Bar for Date Switch / SWR Revalidation */}
        {(isFetching || isDuesLoading) && (
          <div className="w-full h-1 bg-muted/60 overflow-hidden relative shrink-0">
            <div className="h-full bg-primary animate-pulse w-full origin-left" />
          </div>
        )}
        {((isFetching && bills.length > 0) || (isDuesLoading && duesCollectedList.length > 0)) && (
          <div className="absolute top-3 right-4 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full bg-background/95 border border-primary/30 shadow-md backdrop-blur-md text-[11px] font-semibold text-primary animate-pulse pointer-events-none">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Updating {activeTab === "dues_received" ? "dues receipts" : "bills"}…</span>
          </div>
        )}

        {/* Tab 1: Invoices List Table */}
        {activeTab === "invoices" && (
          <div className={`w-full transition-opacity duration-200 ${isFetching && bills.length > 0 ? "opacity-60 pointer-events-none" : ""}`}>
          <div className="hidden md:block w-full overflow-hidden">
          <table className="w-full table-fixed text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold text-[11px]">
                <th className="w-[86px] lg:w-[92px] py-2.5 px-2.5 text-left whitespace-nowrap">Date</th>
                <th className="py-2.5 px-2.5 text-left whitespace-nowrap">Patient Name</th>
                <th className="py-2.5 px-2.5 text-left whitespace-nowrap">Diagnostic Panels</th>
                <th className="w-[74px] lg:w-[82px] py-2.5 px-2 text-right whitespace-nowrap">Total (₹)</th>
                <th className="w-[74px] lg:w-[82px] py-2.5 px-2 text-right whitespace-nowrap">Paid (₹)</th>
                <th className="w-[70px] lg:w-[76px] py-2.5 px-2 text-right whitespace-nowrap">Due (₹)</th>
                <th className="w-[72px] py-2.5 px-2 text-right whitespace-nowrap hidden xl:table-cell">Disc. (₹)</th>
                <th className="w-[86px] py-2.5 px-2 text-center whitespace-nowrap">Status</th>
                <th className="w-[72px] py-2.5 px-2 text-center whitespace-nowrap hidden lg:table-cell">Method</th>
                <th className="w-[64px] py-2.5 px-2 text-center whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isTableLoading ? (
                Array.from({ length: 7 }).map((_, idx) => (
                  <tr key={idx} className="animate-fade-in">
                    <td className="py-2.5 px-2.5 text-left align-middle">
                      <div className="h-4 w-16 rounded shimmer-gradient" />
                    </td>
                    <td className="py-2.5 px-2.5 text-left align-middle">
                      <div className="h-4 w-28 rounded shimmer-gradient" />
                    </td>
                    <td className="py-2.5 px-2.5 text-left align-middle">
                      <div className="h-4 w-32 rounded shimmer-gradient" />
                    </td>
                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="h-4 w-12 rounded shimmer-gradient ml-auto" />
                    </td>
                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="h-4 w-12 rounded shimmer-gradient ml-auto" />
                    </td>
                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="h-4 w-12 rounded shimmer-gradient ml-auto" />
                    </td>
                    <td className="py-2.5 px-2 text-right align-middle hidden xl:table-cell">
                      <div className="h-4 w-10 rounded shimmer-gradient ml-auto" />
                    </td>
                    <td className="py-2.5 px-2 text-center align-middle">
                      <div className="h-5 w-14 rounded shimmer-gradient mx-auto" />
                    </td>
                    <td className="py-2.5 px-2 text-center align-middle hidden lg:table-cell">
                      <div className="h-5 w-12 rounded shimmer-gradient mx-auto" />
                    </td>
                    <td className="py-2.5 px-2 text-center align-middle">
                      <div className="h-6 w-6 rounded-md shimmer-gradient mx-auto" />
                    </td>
                  </tr>
                ))
              ) : currentRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-muted-foreground px-4">
                    <Receipt className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                    <p className="font-bold text-foreground">
                      {filterDate ? `No invoices found for ${filterDate === getTodayStr() ? "Today" : filterDate}` : "No invoices found"}
                    </p>
                    {filterDate && safeBills.length > 0 ? (
                      <div className="mt-2 space-y-2">
                        <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                          You have {safeBills.length} total invoices in your archive. Click below to view all past invoices.
                        </p>
                        <button
                          type="button"
                          onClick={() => setFilterDate("")}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                        >
                          Show All {safeBills.length} Invoices
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] mt-0.5">Use the &lt; and &gt; date arrows or click &quot;All Dates&quot; above.</p>
                    )}
                  </td>
                </tr>
              ) : (
                currentRows.map((bill) => {
                  const billDate = formatBillDate((bill.createdAt || bill.created_at) as string);
                  const isBillPaid = isB2B || bill.status === "PAID" || Boolean((bill as any).meta?.is_b2b_paid);
                  const effectiveStatus = isBillPaid ? "PAID" : bill.status;
                  const due = isBillPaid ? 0 : Math.max(0, (Number(bill.total) || 0) - (Number(bill.paid_amount) || 0));
                  const displayPaid = isBillPaid ? (Number(bill.total) || 0) : (Number(bill.paid_amount) || 0);
                  const discountVal = Number(bill.discount || 0);
                  const mainItems = getMainBillItems(bill, allTestsMap);
                  const patientDisplayName = formatPatientListDisplayName(bill.patient?.name, bill.patient?.designation);
                  const allPanelsLabel = mainItems.map((item) => item.name).join(", ");
                  const panelsSummary = mainItems.map((item) => item.name).slice(0, 2).join(", ") + (mainItems.length > 2 ? ` +${mainItems.length - 2}` : "");

                  return (
                    <tr key={bill.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 px-2.5 text-left align-middle whitespace-nowrap">
                        <span className="text-xs font-medium text-foreground whitespace-nowrap tabular-nums" suppressHydrationWarning>{billDate}</span>
                      </td>

                      <td className="py-2.5 px-2.5 text-left align-middle min-w-0">
                        <div className="font-semibold text-foreground truncate whitespace-nowrap" title={patientDisplayName}>
                          {patientDisplayName}
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 text-left align-middle min-w-0">
                        <div className="truncate whitespace-nowrap font-medium text-muted-foreground" title={allPanelsLabel || "Diagnostic Panel"}>
                          {panelsSummary || "—"}
                        </div>
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-foreground align-middle whitespace-nowrap tabular-nums">
                        ₹{(Number(bill.total) || 0).toFixed(2)}
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 align-middle whitespace-nowrap tabular-nums">
                        ₹{displayPaid.toFixed(2)}
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-amber-600 dark:text-amber-400 align-middle whitespace-nowrap tabular-nums">
                        ₹{due.toFixed(2)}
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono font-medium align-middle whitespace-nowrap tabular-nums hidden xl:table-cell">
                        {discountVal > 0 ? (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">₹{discountVal.toFixed(2)}</span>
                        ) : (
                          <span className="text-muted-foreground/60">₹0.00</span>
                        )}
                      </td>

                      <td className="py-2.5 px-2 text-center align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => handleToggleBillStatus(bill, e)}
                          disabled={updatingBillId === bill.id || isB2B}
                          title={
                            isB2B
                              ? "B2B auto-settled"
                              : effectiveStatus === "PAID"
                                ? "Click to switch to UNPAID"
                                : "Click to switch to PAID"
                          }
                          className={`group inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold transition-colors select-none whitespace-nowrap ${updatingBillId === bill.id
                              ? "opacity-70 cursor-wait"
                              : isB2B
                                ? "cursor-default"
                                : "cursor-pointer"
                            } ${effectiveStatus === "PAID"
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20"
                              : effectiveStatus === "PARTIAL"
                                ? "bg-blue-500/12 text-blue-700 dark:text-blue-400 border border-blue-500/25 hover:bg-blue-500/20"
                                : "bg-rose-500/12 text-rose-700 dark:text-rose-400 border border-rose-500/25 hover:bg-rose-500/20"
                            }`}
                        >
                          {updatingBillId === bill.id ? (
                            <Loader2 className="h-3 w-3 animate-spin text-current shrink-0" />
                          ) : (
                            <span
                              className={`w-1.5 h-1.5 rounded-sm shrink-0 ${
                                effectiveStatus === "PAID"
                                  ? "bg-emerald-500"
                                  : effectiveStatus === "PARTIAL"
                                    ? "bg-blue-500"
                                    : "bg-rose-600"
                              }`}
                            />
                          )}
                          <span>{effectiveStatus}</span>
                        </button>
                      </td>

                      <td className="py-2.5 px-2 text-center align-middle whitespace-nowrap hidden lg:table-cell">
                        {(() => {
                          const payMethod = resolvePaymentMode(bill);
                          if (!isBillPaid && Number(bill.paid_amount || 0) <= 0) {
                            return <span className="text-[11px] text-muted-foreground/60 font-mono">—</span>;
                          }
                          if (payMethod === "UPI") {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 whitespace-nowrap">
                                <QrCode className="h-3 w-3 shrink-0" />
                                <span>UPI</span>
                              </span>
                            );
                          }
                          if (payMethod === "ONLINE") {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 whitespace-nowrap">
                                <span>Online</span>
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                              <Banknote className="h-3 w-3 shrink-0" />
                              <span>Cash</span>
                            </span>
                          );
                        })()}
                      </td>

                      <td className="py-2.5 px-2 text-center align-middle whitespace-nowrap">
                        <div className="flex items-center justify-center gap-0.5">
                          {canGenerateOrderBill && (
                            <button
                              type="button"
                              onClick={() => handleOpenInvoiceModal(bill)}
                              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                              title="Preview / Print Invoice"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus:ring-1 focus:ring-primary/40"
                                title="More Actions"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44 p-1.5 space-y-1 z-50 bg-popover/95 backdrop-blur-md border border-border/80 shadow-lg rounded-xl">
                              <DropdownMenuItem asChild>
                                <Link
                                  href={`/dashboard/billing/dues/${bill.id}`}
                                  className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-foreground hover:bg-muted transition-colors flex items-center gap-2 cursor-pointer text-left"
                                >
                                  <Wallet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  <span>Accept Due</span>
                                </Link>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>

          {/* Mobile Card View for Invoices (< 768px) */}
          <div className="md:hidden divide-y divide-border/60">
            {isTableLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="p-4 space-y-2.5">
                  <div className="h-4 w-36 rounded shimmer-gradient" />
                  <div className="h-3 w-48 rounded shimmer-gradient" />
                  <div className="h-8 w-full rounded shimmer-gradient" />
                </div>
              ))
            ) : currentRows.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground px-4 space-y-2">
                <Receipt className="h-8 w-8 mx-auto text-muted-foreground/40" />
                <p className="text-xs font-semibold text-foreground">
                  {filterDate ? `No invoices found for ${filterDate === getTodayStr() ? "Today" : filterDate}` : "No invoices found"}
                </p>
              </div>
            ) : (
              currentRows.map((bill) => {
                const billDate = formatBillDate((bill.createdAt || bill.created_at) as string);
                const isBillPaid = isB2B || bill.status === "PAID" || Boolean((bill as any).meta?.is_b2b_paid);
                const effectiveStatus = isBillPaid ? "PAID" : bill.status;
                const due = isBillPaid ? 0 : Math.max(0, (Number(bill.total) || 0) - (Number(bill.paid_amount) || 0));
                const displayPaid = isBillPaid ? (Number(bill.total) || 0) : (Number(bill.paid_amount) || 0);
                const mainItems = getMainBillItems(bill, allTestsMap);
                const payMethod = resolvePaymentMode(bill);

                return (
                  <div key={`mob-inv-${bill.id}`} className="p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-foreground truncate">
                          {formatPatientListDisplayName(bill.patient?.name, bill.patient?.designation)}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {billDate} · {mainItems.map((i) => i.name).slice(0, 2).join(", ") || "—"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleToggleBillStatus(bill, e)}
                        disabled={updatingBillId === bill.id || isB2B}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold shrink-0 whitespace-nowrap border ${
                          effectiveStatus === "PAID"
                            ? "bg-emerald-500/12 text-emerald-700 border-emerald-500/25"
                            : effectiveStatus === "PARTIAL"
                              ? "bg-blue-500/12 text-blue-700 border-blue-500/25"
                              : "bg-rose-500/12 text-rose-700 border-rose-500/25"
                        }`}
                      >
                        {effectiveStatus}
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/35 p-2 text-center font-mono">
                      <div>
                        <span className="text-[10px] text-muted-foreground block font-sans">Total</span>
                        <span className="font-semibold text-foreground">₹{(Number(bill.total) || 0).toFixed(0)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block font-sans">Paid ({payMethod})</span>
                        <span className="font-semibold text-emerald-600">₹{displayPaid.toFixed(0)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block font-sans">Due</span>
                        <span className="font-semibold text-amber-600">₹{due.toFixed(0)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/dashboard/billing/dues/${bill.id}`}
                        className="px-2.5 py-1.5 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted"
                      >
                        Accept Due
                      </Link>
                      {canGenerateOrderBill && (
                        <button
                          type="button"
                          onClick={() => handleOpenInvoiceModal(bill)}
                          className="px-2.5 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Invoice</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
        )}

        {/* Tab 2: Dues Received Table */}
        {activeTab === "dues_received" && (
          <div className={`w-full transition-opacity duration-200 ${isDuesLoading ? "opacity-60 pointer-events-none" : ""}`}>
            <div className="hidden md:block w-full overflow-hidden">
            <table className="w-full table-fixed text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold text-[11px]">
                  <th className="w-[126px] xl:w-[140px] py-2.5 px-2.5 text-left whitespace-nowrap">Date &amp; Time</th>
                  <th className="w-[115px] py-2.5 px-2 text-left whitespace-nowrap hidden lg:table-cell">Receipt / Txn ID</th>
                  <th className="py-2.5 px-2.5 text-left whitespace-nowrap">Patient Details</th>
                  <th className="w-[112px] py-2.5 px-2 text-left whitespace-nowrap">Invoice Ref</th>
                  <th className="w-[128px] py-2.5 px-2 text-right whitespace-nowrap">Dues Collected (₹)</th>
                  <th className="w-[92px] py-2.5 px-2 text-center whitespace-nowrap">Payment Mode</th>
                  <th className="w-[106px] py-2.5 px-2 text-left whitespace-nowrap hidden xl:table-cell">Collected By</th>
                  <th className="w-[64px] py-2.5 px-2 text-center whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isDuesLoading && duesCollectedList.length === 0 ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-fade-in">
                      <td className="py-2.5 px-2.5 text-left align-middle"><div className="h-4 w-24 rounded shimmer-gradient" /></td>
                      <td className="py-2.5 px-2 text-left align-middle hidden lg:table-cell"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                      <td className="py-2.5 px-2.5 text-left align-middle"><div className="h-4 w-28 rounded shimmer-gradient" /></td>
                      <td className="py-2.5 px-2 text-left align-middle"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                      <td className="py-2.5 px-2 text-right align-middle"><div className="h-4 w-16 rounded shimmer-gradient ml-auto" /></td>
                      <td className="py-2.5 px-2 text-center align-middle"><div className="h-4 w-12 rounded shimmer-gradient mx-auto" /></td>
                      <td className="py-2.5 px-2 text-left align-middle hidden xl:table-cell"><div className="h-4 w-16 rounded shimmer-gradient" /></td>
                      <td className="py-2.5 px-2 text-center align-middle"><div className="h-4 w-12 rounded shimmer-gradient mx-auto" /></td>
                    </tr>
                  ))
                ) : filteredDues.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-muted-foreground">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="h-10 w-10 rounded-full bg-muted/60 flex items-center justify-center">
                          <IndianRupee className="h-5 w-5 text-muted-foreground/60" />
                        </div>
                        <p className="text-xs font-semibold text-foreground">No dues received on this date</p>
                        <p className="text-[11px] text-muted-foreground max-w-sm">
                          Any outstanding due payments collected on this date will appear here and automatically tally into your daily Cash and UPI sales.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  currentDuesRows.map((payment: any) => {
                    const payDate = formatDateTime(payment.created_at);
                    const bill = payment.bill || {};
                    const pat = bill.patient || {};
                    const patientName = formatPatientListDisplayName(pat.name, pat.designation);
                    const billInvNo = bill.custom_id || bill.customId || (bill.id ? `OPL-INV-${String(bill.id).slice(0, 6).toUpperCase()}` : "—");
                    const payAmount = Number(payment.amount || 0);
                    const payMode = String(payment.payment_type || payment.paymentType || payment.gateway || "CASH").toUpperCase();
                    const txnid = payment.txnid || `DUE-${String(payment.id || "").slice(-8).toUpperCase()}`;
                    const staffName = payment.metadata?.collected_by || "Staff";
                    const isBackDue = (() => {
                      try {
                        if (!bill.created_at || !payment.created_at) return true;
                        return new Date(bill.created_at).toDateString() !== new Date(payment.created_at).toDateString();
                      } catch {
                        return true;
                      }
                    })();

                    return (
                      <tr key={payment.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-2.5 px-2.5 text-left align-middle whitespace-nowrap truncate" title={payDate}>
                          <span className="text-foreground font-medium tabular-nums">{payDate}</span>
                        </td>

                        <td className="py-2.5 px-2 text-left align-middle whitespace-nowrap truncate hidden lg:table-cell" title={txnid}>
                          <span className="font-mono text-[11px] font-semibold text-foreground">{txnid}</span>
                        </td>

                        <td className="py-2.5 px-2.5 text-left align-middle min-w-0">
                          <div className="truncate whitespace-nowrap font-semibold text-foreground" title={`${patientName}${pat.phone ? ` · ${pat.phone}` : ""}`}>
                            {patientName}{pat.phone ? ` · ${pat.phone}` : ""}
                          </div>
                        </td>

                        <td className="py-2.5 px-2 text-left align-middle whitespace-nowrap truncate" title={billInvNo}>
                          <span className="font-mono font-semibold text-primary">{billInvNo}</span>
                        </td>

                        <td className="py-2.5 px-2 text-right align-middle whitespace-nowrap tabular-nums">
                          <span
                            className="font-mono font-bold text-emerald-600 dark:text-emerald-400"
                            title={isBackDue ? "BACK DUE" : "SAME-DAY DUE"}
                          >
                            +₹{payAmount.toFixed(2)}
                          </span>
                          <span
                            className={`ml-1.5 text-[9px] font-bold px-1 py-0.5 rounded whitespace-nowrap ${
                              isBackDue
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {isBackDue ? "BACK DUE" : "SAME-DAY DUE"}
                          </span>
                        </td>

                        <td className="py-2.5 px-2 text-center align-middle whitespace-nowrap">
                          {payMode === "UPI" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 whitespace-nowrap">
                              <QrCode className="h-3 w-3 shrink-0" />
                              <span>UPI</span>
                            </span>
                          ) : payMode === "ONLINE" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 whitespace-nowrap">
                              <span>Online</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                              <Banknote className="h-3 w-3 shrink-0" />
                              <span>Cash</span>
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-2 text-left align-middle whitespace-nowrap truncate hidden xl:table-cell" title={staffName}>
                          <span className="font-medium text-foreground">{staffName}</span>
                        </td>

                        <td className="py-2.5 px-2 text-center align-middle whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            {bill && bill.id && (
                              <button
                                type="button"
                                onClick={() => handleOpenInvoiceModal(bill)}
                                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                                title="View / Print Invoice"
                              >
                                <Printer className="h-4 w-4" />
                              </button>
                            )}

                            {payment.bill_id && (
                              <Link
                                href={`/dashboard/billing/dues/${payment.bill_id}`}
                                className="p-1.5 rounded-md hover:bg-muted text-emerald-600 dark:text-emerald-400 hover:text-foreground cursor-pointer transition-colors"
                                title="Open Bill & Dues Ledger"
                              >
                                <Wallet className="h-4 w-4" />
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>

            {/* Mobile Card View for Dues Received (< 768px) */}
            <div className="md:hidden divide-y divide-border/60">
              {isDuesLoading && duesCollectedList.length === 0 ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="p-4 space-y-2">
                    <div className="h-4 w-32 rounded shimmer-gradient" />
                    <div className="h-4 w-48 rounded shimmer-gradient" />
                  </div>
                ))
              ) : filteredDues.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground px-4">
                  No dues received on this date
                </div>
              ) : (
                currentDuesRows.map((payment: any) => {
                  const payDate = formatDateTime(payment.created_at);
                  const bill = payment.bill || {};
                  const pat = bill.patient || {};
                  const patientName = formatPatientListDisplayName(pat.name, pat.designation);
                  const billInvNo = bill.custom_id || bill.customId || "—";
                  const payAmount = Number(payment.amount || 0);
                  const payMode = String(payment.payment_type || payment.paymentType || payment.gateway || "CASH").toUpperCase();

                  return (
                    <div key={`mob-due-${payment.id}`} className="p-3.5 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-foreground truncate">{patientName}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {payDate} · {billInvNo}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-emerald-600 shrink-0 whitespace-nowrap">
                          +₹{payAmount.toFixed(2)} ({payMode})
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Pagination Footer */}
        {activeTab === "invoices" && totalRows > rowsPerPage && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/80 text-xs text-muted-foreground text-center sm:text-left">
            <span>
              Showing <strong>{indexOfFirstRow + 1}</strong> to <strong>{Math.min(indexOfLastRow, totalRows)}</strong> of <strong>{totalRows}</strong> invoices
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-md border border-border/90 bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-bold text-foreground px-2">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-md border border-border/90 bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {activeTab === "dues_received" && duesTotalRows > duesRowsPerPage && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/80 text-xs text-muted-foreground text-center sm:text-left">
            <span>
              Showing <strong>{duesIndexOfFirstRow + 1}</strong> to <strong>{Math.min(duesIndexOfLastRow, duesTotalRows)}</strong> of <strong>{duesTotalRows}</strong> dues receipts
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setDuesCurrentPage((p) => Math.max(1, p - 1))}
                disabled={duesCurrentPage === 1}
                className="p-1.5 rounded-md border border-border/90 bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-bold text-foreground px-2">
                Page {duesCurrentPage} of {duesTotalPages}
              </span>
              <button
                onClick={() => setDuesCurrentPage((p) => Math.min(duesTotalPages, p + 1))}
                disabled={duesCurrentPage === duesTotalPages}
                className="p-1.5 rounded-md border border-border/90 bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= MODALS ================= */}

      {/* 1. High-End Horizontal Landscape Printable Medical Invoice Modal */}
      <Dialog open={isInvoiceModalOpen} onOpenChange={setIsInvoiceModalOpen}>
        <DialogContent className="max-w-4xl w-[calc(100vw-1.5rem)] sm:w-full max-h-[94vh] overflow-hidden flex flex-col p-0 gap-0 rounded-2xl bg-card border border-border/80 shadow-2xl print:max-h-none print:max-w-none print:w-full print:border-none print:shadow-none print:rounded-none print:bg-white print:p-0 print:m-0 animate-in fade-in-0 zoom-in-95 duration-200">
          <DialogTitle className="sr-only">Medical Invoice Preview</DialogTitle>

          {/* Modal Top Header (Clean Responsive Alignment, No Zoom Buttons, Full Width & Equal Height Buttons) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between px-3.5 sm:px-6 py-3 sm:py-3.5 border-b border-border/80 bg-card shrink-0 gap-2.5 sm:gap-4 print:hidden pr-12">
            {/* Left: Invoice Title & Patient Info */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Receipt className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h3 className="font-display text-sm sm:text-base font-bold text-foreground truncate">
                    Tax Invoice
                  </h3>
                  <span className="font-mono bg-primary/15 text-primary text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0">
                    {getBillInvoiceNo(selectedBillForInvoice)}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
                  Patient: <strong className="text-foreground">{selectedBillForInvoice?.patient?.name}</strong> · PID: <span className="font-mono">{selectedBillForInvoice?.patient?.custom_id || (selectedBillForInvoice?.patient as any)?.customId}</span>
                </p>
              </div>
            </div>

            {/* Right: The 3 Action Buttons (Full width & equal height on mobile, aligned without wasted space) */}
            <div className="grid grid-cols-3 gap-2 w-full sm:w-auto sm:flex sm:items-center sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleSendWhatsAppInvoice}
                disabled={isSendingWhatsApp}
                className="h-10 sm:h-9 px-2 sm:px-3.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap min-w-0 w-full sm:w-auto"
                title="Send Invoice PDF directly to Patient on WhatsApp"
              >
                {isSendingWhatsApp ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <MessageSquare className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadInvoicePdf}
                disabled={isDownloadingPdf}
                className="h-10 sm:h-9 gradient-primary text-primary-foreground font-bold text-xs px-2 sm:px-3.5 rounded-xl flex items-center justify-center gap-1.5 shadow-xs hover:-translate-y-px transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap min-w-0 w-full sm:w-auto"
                title="Download pristine high-resolution vector PDF"
              >
                {isDownloadingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <Download className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">Download</span>
              </button>

              <button
                type="button"
                onClick={handlePrintWindow}
                className="h-10 sm:h-9 bg-card hover:bg-muted text-foreground border border-border/80 font-bold text-xs px-2 sm:px-3.5 rounded-xl flex items-center justify-center gap-1.5 shadow-xs hover:-translate-y-px transition-all cursor-pointer whitespace-nowrap min-w-0 w-full sm:w-auto"
                title="Open browser print dialog"
              >
                <Printer className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="truncate">Print</span>
              </button>
            </div>
          </div>

          {/* Printable Invoice Sheet Body (Rendered via Unified InvoiceSheet Engine) */}
          <div className="flex-1 overflow-auto sheet-pan-canvas p-2 sm:p-8 bg-zinc-100 dark:bg-zinc-900/60 flex justify-center custom-scrollbar print:p-0 print:m-0 print:bg-white print:overflow-visible">
            {selectedBillForInvoice && (
              <div
                ref={invoicePrintRef}
                className="shadow-2xl ring-1 ring-border rounded-lg shrink-0 bg-white max-w-full print:shadow-none print:ring-0 print:border-none print:p-0 print:m-0 print:w-full"
              >
                <InvoiceSheet
                  settings={billSettings}
                  invoice={{
                    id: selectedBillForInvoice.id,
                    customId: getBillInvoiceNo(selectedBillForInvoice),
                    createdAt: (selectedBillForInvoice.createdAt || selectedBillForInvoice.created_at) as string || new Date().toISOString(),
                    total: Number(selectedBillForInvoice.total || 0),
                    discount: Number(selectedBillForInvoice.discount || 0),
                    paidAmount: (selectedBillForInvoice.status === "PAID" || Boolean((selectedBillForInvoice as any).meta?.is_b2b_paid))
                      ? Number(selectedBillForInvoice.total || 0)
                      : Number(selectedBillForInvoice.paid_amount ?? (selectedBillForInvoice as any).paidAmount ?? 0),
                    advanceAmount: Number(selectedBillForInvoice.paid_amount ?? (selectedBillForInvoice as any).paidAmount ?? 0),
                    status: (Boolean((selectedBillForInvoice as any).meta?.is_b2b_paid) || selectedBillForInvoice.status === "PAID") ? "PAID" : (selectedBillForInvoice.status || "UNPAID"),
                    paymentMode: (selectedBillForInvoice as any).payment_mode || (selectedBillForInvoice as any).paymentMode || "CASH / UPI",
                    billedBy: "Accounts / Billing Desk",
                    packageName: (selectedBillForInvoice.reports && (
                      (selectedBillForInvoice.reports[0] as any)?.package_name ||
                      (selectedBillForInvoice.reports[0] as any)?.packageName
                    )) || (selectedBillForInvoice as any)?.packageName || (selectedBillForInvoice as any)?.package_name || getReportPackage(getBillInvoiceNo(selectedBillForInvoice)) || getReportPackage(selectedBillForInvoice.id) || (selectedBillForInvoice.patient?.custom_id ? getReportPackage(selectedBillForInvoice.patient.custom_id) : null) || null,
                    packageDetails: (selectedBillForInvoice.reports?.[0] as any)?.meta?.package_details || (selectedBillForInvoice.reports?.[0] as any)?.meta?.packageDetails || (selectedBillForInvoice.patient as any)?.meta?.package_details || (selectedBillForInvoice.patient as any)?.meta?.packageDetails || null,
                    patient: {
                      customId: selectedBillForInvoice.patient?.custom_id || (selectedBillForInvoice.patient as any)?.customId || "",
                      name: selectedBillForInvoice.patient?.name || "",
                      phone: selectedBillForInvoice.patient?.phone || "",
                      age: selectedBillForInvoice.patient?.age || 0,
                      gender: selectedBillForInvoice.patient?.gender || "",
                      refDoctor: selectedBillForInvoice.patient?.ref_doctor || (selectedBillForInvoice.patient as any)?.refDoctor || "Self",
                      secondReferral: (selectedBillForInvoice.patient as any)?.second_referral || (selectedBillForInvoice.patient as any)?.secondReferral || "",
                      address: selectedBillForInvoice.patient?.address || "",
                      aadhaarNo: (selectedBillForInvoice.patient as any)?.aadhaar_no || (selectedBillForInvoice.patient as any)?.aadhaarNo || "",
                      insuranceNo: (selectedBillForInvoice.patient as any)?.insurance_no || (selectedBillForInvoice.patient as any)?.insuranceNo || "",
                      hfrId: (selectedBillForInvoice.patient as any)?.hfr_id || (selectedBillForInvoice.patient as any)?.hfrId || "",
                      uhid: (selectedBillForInvoice.patient as any)?.uhid || (selectedBillForInvoice.patient as any)?.meta?.uhid || "",
                      corporateName: (selectedBillForInvoice.patient as any)?.corporate_name || (selectedBillForInvoice.patient as any)?.corporateName || (selectedBillForInvoice.patient as any)?.gov_panel || (selectedBillForInvoice.patient as any)?.govPanel || "",
                      vialBarcode: (selectedBillForInvoice.patient as any)?.vial_barcode || (selectedBillForInvoice.patient as any)?.vialBarcode || (selectedBillForInvoice.patient as any)?.meta?.vial_barcode || (selectedBillForInvoice.patient as any)?.meta?.vialBarcode || "",
                      abhaNumber: (selectedBillForInvoice.patient as any)?.abha_number || (selectedBillForInvoice.patient as any)?.abhaNumber || (selectedBillForInvoice.patient as any)?.meta?.abha_number || "",
                      abhaAddress: (selectedBillForInvoice.patient as any)?.abha_address || (selectedBillForInvoice.patient as any)?.abhaAddress || (selectedBillForInvoice.patient as any)?.meta?.abha_address || "",
                      ownerName: (selectedBillForInvoice.patient as any)?.owner_name || (selectedBillForInvoice.patient as any)?.ownerName || "",
                      tpa: (selectedBillForInvoice.patient as any)?.tpa || (selectedBillForInvoice.patient as any)?.meta?.tpa || (selectedBillForInvoice.patient as any)?.meta?.patient_rate_list_name || "",
                      meta: (selectedBillForInvoice.patient as any)?.meta || {},
                    },
                    lab: {
                      name: (labData?.white_label?.enabled ? labData.white_label.brand_name : null) || ((selectedBillForInvoice.lab as any)?.white_label?.enabled ? (selectedBillForInvoice.lab as any).white_label.brand_name : null) || labData?.name || labData?.centre_name || selectedBillForInvoice.lab?.name || "OnePath Pathology Laboratory",
                      email: labData?.email || selectedBillForInvoice.lab?.email || "support@onepathlab.com",
                      address: labData?.address || selectedBillForInvoice.lab?.address || "Medical Diagnostic Center",
                      phone: labData?.phone || (selectedBillForInvoice.lab as any)?.phone || "",
                      logoUrl: billSettings.logoImage || (labData?.white_label?.enabled ? labData.white_label.brand_logo_url : null) || ((selectedBillForInvoice.lab as any)?.white_label?.enabled ? (selectedBillForInvoice.lab as any).white_label.brand_logo_url : null) || labData?.logo_url || (selectedBillForInvoice.lab as any)?.logo_url || (selectedBillForInvoice.lab as any)?.logoUrl || "/onepath-logo.png",
                      pincode: labData?.pincode || (selectedBillForInvoice.lab as any)?.pincode || "",
                      city: labData?.city || (selectedBillForInvoice.lab as any)?.city || "",
                      district: labData?.district || labData?.city || "",
                      state: labData?.state || (selectedBillForInvoice.lab as any)?.state || "",
                      gstin: billSettings.gst?.number || labData?.gstin || (selectedBillForInvoice.lab as any)?.gstin || "",
                      bill_settings: billSettings,
                      white_label: labData?.white_label || (selectedBillForInvoice.lab as any)?.white_label,
                      brand_name: labData?.brand_name || (selectedBillForInvoice.lab as any)?.brand_name,
                      brand_logo_url: labData?.brand_logo_url || (selectedBillForInvoice.lab as any)?.brand_logo_url,
                      white_label_active: labData?.white_label_active ?? (selectedBillForInvoice.lab as any)?.white_label_active,
                    },
                    tests: invoiceMainItems.map(item => ({
                      id: item.id || item.name,
                      name: item.name,
                      code: (item as any).code || (item as any).testCode || (item as any).test_code || `T-${(item.name || "").substring(0, 3).toUpperCase()}`,
                      price: Number(item.price || 0),
                      category: item.category,
                      sampleType: (item as any).sampleType || (item as any).sample_type || undefined,
                      barcode: (item as any).barcode || (selectedBillForInvoice.patient as any)?.vial_barcode || (selectedBillForInvoice.patient as any)?.vialBarcode || "",
                      isPackage: Boolean((item as any).isPackage),
                    })),
                  }}
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 2. Spacious Horizontal Edit Bill & Tests Modal */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col p-0 gap-0 rounded-2xl bg-card border border-border/80 shadow-2xl">
          <DialogTitle className="sr-only">Edit Invoice & Manage Tests</DialogTitle>

          {/* Header */}
          <div className="flex items-center justify-between px-7 py-4 border-b border-border/80 bg-card shrink-0">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shadow-xs">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-bold text-foreground">
                    Edit Invoice & Diagnostic Panels
                  </h3>
                  <span className="font-mono bg-primary/15 text-primary text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                    {getBillInvoiceNo(editingBill)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Patient: <strong className="text-foreground">{editingBill?.patient?.name}</strong> · PID: <span className="font-mono">{editingBill?.patient?.custom_id || (editingBill?.patient as any)?.customId}</span> · Ref: Dr. {editingBill?.patient?.ref_doctor || "Self"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-7 space-y-6 bg-background custom-scrollbar">
            {error && (
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-destructive/10 text-destructive text-xs font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 text-emerald-600 text-xs font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSaveBill} className="grid grid-cols-1 lg:grid-cols-12 gap-7 text-xs">

              {/* Left Column: Main Diagnostic Panels Selection & Attached List */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
                  <span className="font-bold text-foreground uppercase tracking-wider flex items-center gap-2 text-xs">
                    <FileText className="h-4 w-4 text-primary" />
                    Attached Diagnostic Panels ({billTests.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAddingTest(!isAddingTest)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-xs font-bold text-primary transition-colors cursor-pointer"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>{isAddingTest ? "Close Directory" : "+ Add Panel / Test"}</span>
                  </button>
                </div>

                {/* Add Test / Package Search Bar */}
                {isAddingTest && (
                  <div className="p-4 rounded-xl border border-primary/40 bg-accent/30 space-y-3 animate-fade-in shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <input
                          type="text"
                          autoFocus
                          placeholder={
                            billingItemMode === "TESTS"
                              ? "Search test by name or test code (e.g. CBC, LFT, Lipid, KFT)…"
                              : "Search package by name or package code (e.g. Full Body, Cardiac)…"
                          }
                          value={testSearchInput}
                          onChange={(e) => setTestSearchInput(e.target.value)}
                          className="w-full pl-9 pr-3 h-9 bg-background border border-border rounded-lg text-xs outline-none focus:border-primary font-medium"
                        />
                      </div>
                      <select
                        value={billingItemMode}
                        onChange={(e) => {
                          setBillingItemMode(e.target.value as "TESTS" | "PACKAGES");
                          setTestSearchInput("");
                        }}
                        className="h-9 px-3 rounded-lg bg-background border border-border text-xs font-bold text-foreground focus:border-primary outline-none cursor-pointer shrink-0"
                      >
                        <option value="TESTS">Tests</option>
                        <option value="PACKAGES">Packages</option>
                      </select>
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-1 divide-y divide-border/40 custom-scrollbar pr-1">
                      {billingItemMode === "PACKAGES" ? (
                        filteredAvailablePackages.length === 0 ? (
                          <p className="text-xs text-muted-foreground text-center py-4">No matching diagnostic packages available.</p>
                        ) : (
                          filteredAvailablePackages.map(pkg => (
                            <div key={pkg.id} className="pt-2 first:pt-0 flex items-center justify-between text-xs py-1.5 px-2 hover:bg-card rounded-lg transition-colors">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-foreground">{pkg.name}</span>
                                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">{pkg.code}</span>
                                </div>
                                <p className="text-[10px] text-muted-foreground mt-0.5">
                                  Includes {pkg.tests?.length || 0} investigations
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-mono font-bold text-primary">₹{pkg.price.toFixed(0)}</span>
                                <button
                                  type="button"
                                  onClick={() => handleAddPackageToBill(pkg)}
                                  className="px-2.5 py-1 rounded-md font-bold text-[10px] bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs transition-colors cursor-pointer"
                                >
                                  + Add Package
                                </button>
                              </div>
                            </div>
                          ))
                        )
                      ) : (
                        filteredAvailableTests.length === 0 ? (
                          <p className="text-xs text-muted-foreground text-center py-4">No matching diagnostic tests available.</p>
                        ) : (
                          filteredAvailableTests.map(t => {
                            const isAlreadyAdded = billTests.some(bt => bt.id === t.id);
                            return (
                              <div key={t.id} className="pt-2 first:pt-0 flex items-center justify-between text-xs py-1.5 px-2 hover:bg-card rounded-lg transition-colors">
                                <div>
                                  <span className="notranslate font-bold text-foreground" translate="no">{t.name}</span>
                                  <span className="text-[10px] text-muted-foreground ml-2">({t.category || "General"})</span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="font-mono font-bold text-foreground">₹{Number(t.price || 0).toFixed(0)}</span>
                                  <button
                                    type="button"
                                    disabled={isAlreadyAdded}
                                    onClick={() => handleAddTestToBill(t)}
                                    className={`px-2.5 py-1 rounded-md font-bold text-[10px] transition-colors cursor-pointer ${isAlreadyAdded
                                        ? "bg-muted text-muted-foreground cursor-not-allowed"
                                        : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                                      }`}
                                  >
                                    {isAlreadyAdded ? "Added" : "+ Add Panel"}
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )
                      )}
                    </div>
                  </div>
                )}

                {/* Current Bill Tests List */}
                <div className="rounded-xl border border-border/80 bg-card overflow-hidden max-h-[300px] overflow-y-auto custom-scrollbar shadow-xs">
                  {billTests.length === 0 ? (
                    <div className="py-12 text-center text-muted-foreground">
                      <Stethoscope className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                      <p className="font-bold text-foreground">No test panels attached to this bill</p>
                      <p className="text-[11px] mt-0.5">Click "+ Add Panel / Test" above to attach investigations.</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-border/60">
                      {billTests.map((test, tIdx) => (
                        <li key={test.id || tIdx} className="p-3.5 flex items-center justify-between text-xs hover:bg-muted/20 transition-colors">
                          <div className="flex items-center gap-3">
                            <span className="h-6 w-6 rounded-md bg-primary/10 text-primary font-bold flex items-center justify-center text-[10px] shrink-0 font-mono">
                              #{tIdx + 1}
                            </span>
                            <div>
                              <p className="notranslate font-bold text-foreground text-[12.5px]" translate="no">{test.name}</p>
                              <p className="text-[10px] text-muted-foreground font-medium">{test.category || "Pathology"}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-mono font-bold text-foreground text-xs">₹{Number(test.price || 0).toFixed(2)}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTest(test.id)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer transition-colors"
                              title="Remove Panel"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Right Column: Financial Breakdown & Payment Adjustments */}
              <div className="lg:col-span-5 space-y-5 bg-card/90 p-5 rounded-2xl border border-border/90 flex flex-col justify-between shadow-sm">
                <div className="space-y-4">
                  <div className="border-b border-border/80 pb-2.5 flex items-center justify-between">
                    <span className="font-bold text-foreground uppercase tracking-wider text-xs flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-primary" />
                      Invoice Payment Calculation
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${isFullyPaid
                        ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                        : "bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                      }`}>
                      {isFullyPaid ? "PAID" : "UNPAID / DUE"}
                    </span>
                  </div>

                  {/* Cash Payment One-Click Toggle Card */}
                  {isB2B ? (
                    <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-center gap-2.5">
                      <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <div>
                        <p className="font-bold text-xs text-foreground">B2B Settlement Status: UNPAID</p>
                        <p className="text-[10px] text-muted-foreground">Invoice payment is cleared upon central laboratory settlement.</p>
                      </div>
                    </div>
                  ) : (
                    <div className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${isFullyPaid
                        ? "bg-emerald-500/10 border-emerald-500/30"
                        : "bg-amber-500/10 border-amber-500/30"
                      }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${isFullyPaid ? "bg-emerald-600 text-white" : "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                          }`}>
                          {isFullyPaid ? <CheckCircle2 className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-foreground truncate">
                            {isFullyPaid ? "Paid in Full (Cash / Cleared)" : "Pending Balance"}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {isFullyPaid ? "Zero dues remaining on bill" : "Click to mark 100% Cash Paid"}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTogglePaidFull()}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs ${isFullyPaid
                            ? "bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground border border-border"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                          }`}
                      >
                        {isFullyPaid ? (
                          <span>Reset Unpaid</span>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Mark Paid (Cash)</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  <div className="space-y-3">
                    {/* Gross Subtotal */}
                    <div className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-muted/40">
                      <span className="text-muted-foreground font-semibold">Gross Subtotal ({billTests.length} panels)</span>
                      <span className="font-mono font-bold text-foreground text-sm">₹{editSubtotal.toFixed(2)}</span>
                    </div>

                    {/* Discount Concession */}
                    {!isB2B && (
                      <div className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-muted/40">
                        <span className="text-destructive font-semibold">Discount Concession (₹)</span>
                        <div className="w-28">
                          <input
                            type="number"
                            min="0"
                            max={editSubtotal}
                            value={discountVal}
                            onChange={(e) => setDiscountVal(e.target.value)}
                            className="w-full font-mono font-bold text-xs text-right text-destructive bg-background px-2.5 py-1.5 rounded-lg border border-border outline-none focus:border-destructive"
                          />
                        </div>
                      </div>
                    )}

                    {/* Net Total Payable */}
                    <div className="flex justify-between items-center text-xs p-3 rounded-xl bg-primary/10 border border-primary/20">
                      <span className="text-primary font-bold text-xs uppercase tracking-wide">Net Total Payable</span>
                      <span className="font-mono font-extrabold text-primary text-base">₹{editNetTotal.toFixed(2)}</span>
                    </div>

                    {/* Paid Amount */}
                    <div className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-muted/40">
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Amount Paid (₹)</span>
                        {!isB2B && !isFullyPaid && editNetTotal > 0 && (
                          <button
                            type="button"
                            onClick={() => handleTogglePaidFull(true)}
                            className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 cursor-pointer border border-emerald-500/30 transition-colors"
                            title="Auto-fill 100% full amount as cash payment"
                          >
                            + 100% Cash
                          </button>
                        )}
                      </div>
                      <div className="w-28">
                        {isB2B ? (
                          <span className="font-mono font-bold text-xs text-muted-foreground block text-right px-2.5 py-1.5">
                            ₹0.00
                          </span>
                        ) : (
                          <input
                            type="number"
                            min="0"
                            value={paidAmountVal}
                            onChange={(e) => {
                              setPaidAmountVal(e.target.value);
                              const val = parseFloat(e.target.value) || 0;
                              setPaymentStatus(val >= editNetTotal ? "PAID" : (val > 0 ? "PARTIAL" : "UNPAID"));
                            }}
                            className="w-full font-mono font-bold text-xs text-right text-emerald-600 dark:text-emerald-400 bg-background px-2.5 py-1.5 rounded-lg border border-border outline-none focus:border-emerald-500"
                          />
                        )}
                      </div>
                    </div>

                    {/* Balance Due */}
                    <div className="flex justify-between items-center text-xs p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                      <span className="text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wide">Balance Due</span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400 text-sm">
                        ₹{(paymentStatus === "PAID" ? 0 : Math.max(0, editNetTotal - editPaid)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border/80">
                  <button
                    type="button"
                    onClick={() => setIsEditDialogOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="gradient-primary text-primary-foreground font-bold text-xs px-6 py-2.5 rounded-xl shadow-md hover:-translate-y-px transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    <span>{saving ? "Updating..." : "Save Changes"}</span>
                  </button>
                </div>
              </div>

            </form>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}