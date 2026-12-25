"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Building2 from "@icons-d2/react/icons/buildings-2-linear";
import Calendar from "@icons-d2/react/icons/calendar-linear";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import X from "@icons-d2/react/icons/close-linear";
import Eye from "@icons-d2/react/icons/eye-linear";
import Receipt from "@icons-d2/react/vadivam/icons/receipt-indian-rupee";
import Stethoscope from "@icons-d2/react/icons/stethoscope-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import ArrowRight from "@icons-d2/react/icons/arrow-right-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import Paperclip from "@icons-d2/react/icons/paperclip-linear";
import Upload from "@icons-d2/react/icons/upload-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import ExternalLink from "@icons-d2/react/vadivam/icons/external-link";
import Search from "@icons-d2/react/icons/magnifier-linear";
import Plus from "@icons-d2/react/icons/add-linear";
import Check from "@icons-d2/react/icons/check-linear";
import User from "@icons-d2/react/icons/user-linear";
import Phone from "@icons-d2/react/icons/phone-linear";
import DollarSign from "@icons-d2/react/icons/dollar-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import Boxes from "@icons-d2/react/vadivam/icons/boxes";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import Edit2 from "@icons-d2/react/icons/pen-2-linear";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { isReadOnlyUser } from "@/lib/rbac-modules";
import { filterOutsourceCasesInstant, buildOutsourceEditCachePayload } from "@/lib/outsource-cases-utils";
import { getCachedPickerTestsSync, fetchPickerTestsFast } from "@/lib/test-catalog-cache";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  type OutsourcePartnerLab,
  type OutsourceLabTest,
  getCachedPartnerLabs,
  setCachedPartnerLabs,
} from "@/lib/outsource-partner-labs";
import { InvoiceSheet, type InvoiceData } from "@/components/invoice-sheet";
import { type BillLayoutSettings, defaultBillLayoutSettings, normalizeBillSettings } from "@/lib/bill-settings";
import { printInvoiceElement } from "@/lib/print-invoice";

interface OutsourceCase {
  id: string;
  reg_no: string;
  date: string;
  created_at: string;
  patient: {
    id: string;
    name: string;
    age: number;
    gender: string;
    phone: string;
    custom_id: string;
    designation?: string;
  };
  doctor: string;
  partner_lab?: string;
  notes?: string;
  investigations: string;
  tests: Array<{
    id?: string;
    name: string;
    code?: string;
    price?: number;
    category?: string;
  }>;
  bill?: {
    id?: string;
    custom_id?: string;
    total: number;
    paid_amount: number;
    discount?: number;
    due: number;
    status: string;
    payment_mode?: string;
  } | null;
  status: string;
  is_due: boolean;
  due_amount: number;
  has_attached_report?: boolean;
  attached_report_url?: string | null;
  attached_report_filename?: string | null;
  attached_report_filesize?: number | null;
  attached_report_at?: string | null;
  is_report_sent?: boolean;
}

const PARTNER_LABS = [
  "Dr. Lal PathLabs",
  "SRL Diagnostics",
  "Metropolis Healthcare",
  "Thyrocare Technologies",
  "Redcliffe Labs",
  "Pathkind Labs",
  "Max Healthcare Labs",
  "General Diagnostics",
  "Apollo Diagnostics",
  "Other Partner Lab",
];

function getStorageFileUrl(path?: string | null): string {
  if (!path) return "#";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;

  let baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  try {
    const urlObj = new URL(baseUrl);
    baseUrl = urlObj.origin;
  } catch {
    baseUrl = baseUrl.replace(/\/api(\/lis)?\/?$/, "");
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${cleanPath}`;
}

export default function OutsourceCasesPage() {
  const { toast } = useToast();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [cases, setCases] = useState<OutsourceCase[]>([]);
  const [doctorStats, setDoctorStats] = useState<Record<string, number>>({});
  const [selectedDoctor, setSelectedDoctor] = useState("ALL");
  const [dateFilterMode, setDateFilterMode] = useState<"ALL" | "TODAY" | "7DAYS" | "30DAYS" | "CUSTOM">("30DAYS");
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split("T")[0];
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  // Search & Instant Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [navigatingEditId, setNavigatingEditId] = useState<string | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const fetchSeqRef = useRef<number>(0);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const hasLoadedDoctorStatsRef = useRef<boolean>(false);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  }>({ open: false, title: "", description: "", onConfirm: () => {} });

  const [canEditPatients, setCanEditPatients] = useState(true);
  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      setCanEditPatients(true);
      return;
    }
    if (isReadOnlyUser(u)) {
      setCanEditPatients(false);
      return;
    }
    const role = String(u.role || "").toUpperCase().trim();
    setCanEditPatients(role !== "TECHNICIAN" && role !== "DOCTOR");
  }, []);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [perPage, setPerPage] = useState(15);

  // Lab Info & Bill Settings for official medical invoice printing
  const [labInfo, setLabInfo] = useState<any>(null);
  const [billSettings, setBillSettings] = useState<BillLayoutSettings>(() => defaultBillLayoutSettings);

  // Official Medical Invoice Sheet Modal State
  const [selectedBillCase, setSelectedBillCase] = useState<OutsourceCase | null>(null);
  const invoicePrintRef = useRef<HTMLDivElement>(null);

  // PDF Upload state
  const [uploadingCaseId, setUploadingCaseId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [targetUploadCaseId, setTargetUploadCaseId] = useState<string | null>(null);

  // ═════════════════════════════════════════════════════════════════════
  // PARTNER LABS & CUSTOM OUTSOURCE PRICING STATE
  // ═════════════════════════════════════════════════════════════════════
  const [partnerLabs, setPartnerLabs] = useState<OutsourcePartnerLab[]>(() => getCachedPartnerLabs());
  const [isPartnerLabModalOpen, setIsPartnerLabModalOpen] = useState(false);
  const [partnerModalTab, setPartnerModalTab] = useState<"ADD_LAB" | "BATCH_MAP" | "MANAGE_LABS">("ADD_LAB");
  const [availableMasterTests, setAvailableMasterTests] = useState<any[]>([]);
  const [isSavingPartnerLab, setIsSavingPartnerLab] = useState(false);
  const [isBatchSaving, setIsBatchSaving] = useState(false);
  const [deletingLabId, setDeletingLabId] = useState<string | null>(null);

  // Form: Add / Edit Lab
  const [labFormId, setLabFormId] = useState<string | null>(null);
  const [labFormName, setLabFormName] = useState("");
  const [labFormTests, setLabFormTests] = useState<OutsourceLabTest[]>([]);

  // Form: Batch Assign Single Test across Labs
  const [batchTestSearchTerm, setBatchTestSearchTerm] = useState("");
  const [selectedBatchTest, setSelectedBatchTest] = useState<any | null>(null);
  const [batchLabPrices, setBatchLabPrices] = useState<Record<string, string>>({});

  // Filtered master tests for Batch Map tab
  const batchMatchingTests = useMemo(() => {
    if (!batchTestSearchTerm.trim()) return [];
    const q = batchTestSearchTerm.toLowerCase().trim();
    return availableMasterTests
      .filter((t) => {
        const name = (t.name || "").toLowerCase();
        const code = (t.code || t.test_code || t.testCode || "").toLowerCase();
        const cat = (t.category || "").toLowerCase();
        return name.includes(q) || code.includes(q) || cat.includes(q);
      })
      .slice(0, 8);
  }, [availableMasterTests, batchTestSearchTerm]);

  // Load lab settings, partner labs, and test catalog
  useEffect(() => {
    (async () => {
      try {
        const lab = await fetchFromLaravel("/lab?include_letterhead=1", { skipCache: true });
        if (lab) {
          setLabInfo(lab);
          const rawBill = lab?.bill_settings || lab?.billSettings;
          if (rawBill) {
            setBillSettings(normalizeBillSettings(rawBill));
          }
        }
      } catch (err) {
        console.error("Error fetching lab details:", err);
      }
    })();
    fetchPartnerLabs();
    fetchMasterTests();
  }, []);

  const fetchPartnerLabs = async () => {
    try {
      const res = await fetchFromLaravel("/outsource/partner-labs");
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      if (list.length > 0) {
        setPartnerLabs(list);
        setCachedPartnerLabs(list);
      }
    } catch (e) {
      console.error("Error fetching partner labs:", e);
    }
  };

  const fetchMasterTests = async () => {
    try {
      const cached = getCachedPickerTestsSync();
      if (cached.length > 0) {
        setAvailableMasterTests(cached);
      }
      const list = await fetchPickerTestsFast();
      if (Array.isArray(list) && list.length > 0) {
        setAvailableMasterTests(list);
      }
    } catch (e) {
      console.error("Error fetching master tests for outsource:", e);
    }
  };

  const handleOpenAddLabModal = (labToEdit?: OutsourcePartnerLab) => {
    if (labToEdit) {
      setLabFormId(labToEdit.id);
      setLabFormName(labToEdit.name);
      setLabFormTests(labToEdit.tests || []);
      setPartnerModalTab("ADD_LAB");
    } else {
      setLabFormId(null);
      setLabFormName("");
      setLabFormTests([]);
      setPartnerModalTab("ADD_LAB");
    }
    setIsPartnerLabModalOpen(true);
  };

  const handleSavePartnerLab = async () => {
    if (!labFormName.trim()) {
      toast({
        title: "Lab Name Required",
        description: "Please enter a Partner Lab Name.",
        type: "error",
      });
      return;
    }
    setIsSavingPartnerLab(true);
    try {
      const payload = {
        id: labFormId,
        name: labFormName.trim(),
        tests: labFormTests,
      };

      const res = await fetchFromLaravel("/outsource/partner-labs", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res && res.status === "success") {
        toast({
          title: "Partner Lab Saved",
          description: labFormId ? "Partner lab updated successfully!" : "Partner lab created successfully!",
          type: "success",
        });
        const updatedList = Array.isArray(res.data) ? res.data : [];
        if (updatedList.length > 0) {
          setPartnerLabs(updatedList);
          setCachedPartnerLabs(updatedList);
        } else {
          fetchPartnerLabs();
        }
        setPartnerModalTab("MANAGE_LABS");
      } else {
        toast({
          title: "Save Failed",
          description: res?.message || "Failed to save partner lab.",
          type: "error",
        });
      }
    } catch (err: any) {
      toast({
        title: "Save Error",
        description: err.message || "Could not save partner lab.",
        type: "error",
      });
    } finally {
      setIsSavingPartnerLab(false);
    }
  };

  const handleSelectBatchTest = (test: any) => {
    setSelectedBatchTest(test);
    setBatchTestSearchTerm(test.name);
    const testId = String(test.id || "").toLowerCase().trim();
    const testName = String(test.name || "").toLowerCase().trim();
    const prices: Record<string, string> = {};
    partnerLabs.forEach((lab) => {
      const existing: any = (lab.tests || []).find((t: any) => {
        const tId = String(t.test_id || t.testId || "").toLowerCase().trim();
        const tName = String(t.test_name || t.testName || "").toLowerCase().trim();
        return (tId && testId && tId === testId) || (tName && testName && tName === testName);
      });
      if (existing) {
        const rate = existing.outsource_price ?? existing.outsourcePrice;
        prices[lab.id] = rate !== undefined && rate !== null ? String(rate) : "";
      } else {
        prices[lab.id] = "";
      }
    });
    setBatchLabPrices(prices);
  };

  const handleSaveBatchMapping = async () => {
    if (!selectedBatchTest) {
      toast({
        title: "Test Required",
        description: "Please select a test first.",
        type: "error",
      });
      return;
    }

    const assignments = Object.entries(batchLabPrices)
      .filter(([_, pStr]) => pStr.trim() !== "" && !isNaN(parseFloat(pStr)))
      .map(([labId, pStr]) => ({
        lab_id: labId,
        outsource_price: parseFloat(pStr),
      }));

    if (assignments.length === 0) {
      toast({
        title: "No Prices Entered",
        description: "Please enter a price for at least one partner lab.",
        type: "error",
      });
      return;
    }

    setIsBatchSaving(true);
    try {
      const payload = {
        test_id: selectedBatchTest.id,
        test_name: selectedBatchTest.name,
        test_code: selectedBatchTest.code || selectedBatchTest.test_code || selectedBatchTest.testCode || "",
        category: selectedBatchTest.category || "Pathology",
        default_price: Number(selectedBatchTest.price || 0),
        assignments,
      };

      const res = await fetchFromLaravel("/outsource/partner-labs/batch-map-test", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res && res.status === "success") {
        toast({
          title: "Pricing Assigned",
          description: `Assigned "${selectedBatchTest.name}" across ${assignments.length} partner labs!`,
          type: "success",
        });
        const updatedList = Array.isArray(res.data) ? res.data : [];
        if (updatedList.length > 0) {
          setPartnerLabs(updatedList);
          setCachedPartnerLabs(updatedList);
        } else {
          fetchPartnerLabs();
        }
        setSelectedBatchTest(null);
        setBatchTestSearchTerm("");
        setBatchLabPrices({});
      } else {
        toast({
          title: "Batch Mapping Failed",
          description: res?.message || "Failed to batch assign test.",
          type: "error",
        });
      }
    } catch (err: any) {
      toast({
        title: "Batch Error",
        description: err.message || "Could not batch assign test.",
        type: "error",
      });
    } finally {
      setIsBatchSaving(false);
    }
  };

  const executeDeletePartnerLab = async (labId: string, labName: string) => {
    setDeletingLabId(labId);
    try {
      const res = await fetchFromLaravel(`/outsource/partner-labs/${labId}`, {
        method: "DELETE",
      });
      if (res && res.status === "success") {
        toast({
          title: "Partner Lab Deleted",
          description: `Deleted partner lab "${labName}"`,
          type: "success",
        });
        const updatedList = Array.isArray(res.data) ? res.data : [];
        setPartnerLabs(updatedList);
        setCachedPartnerLabs(updatedList);
      } else {
        toast({
          title: "Delete Failed",
          description: res?.message || "Failed to delete partner lab.",
          type: "error",
        });
      }
    } catch (err: any) {
      toast({
        title: "Delete Error",
        description: err.message || "Could not delete partner lab.",
        type: "error",
      });
    } finally {
      setDeletingLabId(null);
    }
  };

  const handleDeletePartnerLab = (labId: string, labName: string) => {
    setConfirmState({
      open: true,
      title: "Delete Partner Lab",
      description: `Are you sure you want to delete "${labName}" and its test rate configuration?`,
      confirmLabel: "Delete Lab",
      onConfirm: () => executeDeletePartnerLab(labId, labName),
    });
  };

  // Debounce backend search by 350ms while keeping client filtering 0ms instant
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, debouncedSearch]);

  // Fetch Outsource Cases
  const fetchCases = async (skipCache = false) => {
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const seq = ++fetchSeqRef.current;

    if (!hasLoadedOnceRef.current) {
      setLoading(true);
    } else {
      setIsSearching(true);
    }

    try {
      const params = new URLSearchParams();
      params.set("page", String(currentPage));
      params.set("per_page", String(perPage));
      if (selectedDoctor !== "ALL") params.set("doctor", selectedDoctor);
      if (debouncedSearch) {
        params.set("search", debouncedSearch);
        if (hasLoadedDoctorStatsRef.current) {
          params.set("skip_stats", "1");
        }
      }

      if (dateFilterMode !== "ALL") {
        if (fromDate) params.set("from_date", fromDate);
        if (toDate) params.set("to_date", toDate);
      }

      const res = await fetchFromLaravel(`/outsource-cases?${params.toString()}`, {
        skipCache,
        signal: controller.signal,
      });
      if (seq !== fetchSeqRef.current) return;

      if (res) {
        hasLoadedOnceRef.current = true;
        setCases(Array.isArray(res.data) ? res.data : []);
        setTotalRecords(res.total || 0);
        if (res.doctor_stats) {
          hasLoadedDoctorStatsRef.current = true;
          setDoctorStats(res.doctor_stats);
        }
      }
    } catch (err: any) {
      if (controller.signal.aborted || err?.name === "AbortError") {
        return;
      }
      console.error("Error fetching outsource cases:", err);
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
        setIsSearching(false);
      }
    }
  };

  useEffect(() => {
    fetchCases();
    return () => {
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
      }
    };
  }, [currentPage, perPage, selectedDoctor, debouncedSearch, fromDate, toDate, dateFilterMode]);

  const displayedCases = useMemo(
    () => filterOutsourceCasesInstant(cases, searchQuery),
    [cases, searchQuery]
  );

  const handleClearSearch = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setCurrentPage(1);
  };

  // Handle Preset Date Filter
  const handleDatePreset = (mode: "ALL" | "TODAY" | "7DAYS" | "30DAYS") => {
    setDateFilterMode(mode);
    const today = new Date().toISOString().split("T")[0];
    if (mode === "TODAY") {
      setFromDate(today);
      setToDate(today);
    } else if (mode === "7DAYS") {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setFromDate(d.toISOString().split("T")[0]);
      setToDate(today);
    } else if (mode === "30DAYS") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setFromDate(d.toISOString().split("T")[0]);
      setToDate(today);
    } else {
      setFromDate("");
      setToDate("");
    }
    setIsDatePickerOpen(false);
    setCurrentPage(1);
  };

  // Formatted display date range
  const dateRangeLabel = useMemo(() => {
    if (dateFilterMode === "ALL" || (!fromDate && !toDate)) return "All Dates";
    if (fromDate && toDate) {
      const f = fromDate.split("-").reverse().join("/");
      const t = toDate.split("-").reverse().join("/");
      return `${f} - ${t}`;
    }
    return fromDate ? `From ${fromDate}` : `To ${toDate}`;
  }, [dateFilterMode, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(totalRecords / perPage));

  // ═════════════════════════════════════════════════════════════════════
  // ATTACH REPORT PDF FLOW
  // ═════════════════════════════════════════════════════════════════════
  const triggerReportUpload = (caseId: string) => {
    setTargetUploadCaseId(caseId);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !targetUploadCaseId) return;

    // Validate PDF format strictly
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast({
        title: "Invalid Document",
        description: "Please select a PDF report only (.pdf format).",
        type: "error",
      });
      return;
    }

    setUploadingCaseId(targetUploadCaseId);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetchFromLaravel(
        `/outsource-cases/${targetUploadCaseId}/attach-report`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (res && res.success) {
        const uploadedUrl = res.report_url || res.meta?.outsource_report_url || null;
        const uploadedFilename = res.filename || res.meta?.outsource_report_filename || file.name;

        // Immediately update cases state so UI reflects the uploaded report in 0ms without waiting or refreshing!
        setCases((prevCases) =>
          prevCases.map((c) =>
            c.id === targetUploadCaseId
              ? {
                ...c,
                has_attached_report: true,
                attached_report_url: uploadedUrl,
                attached_report_filename: uploadedFilename,
                attached_report_filesize: file.size,
                attached_report_at: new Date().toISOString(),
              }
              : c
          )
        );

        toast({
          title: "Report Attached",
          description: `PDF report attached successfully for this patient.`,
          type: "success",
        });

        fetchCases(true);
      } else {
        throw new Error(res?.message || "Failed to attach report.");
      }
    } catch (err: any) {
      console.error("Error attaching report:", err);
      toast({
        title: "Upload Failed",
        description: err.message || "Could not upload the PDF report. Please try again.",
        type: "error",
      });
    } finally {
      setUploadingCaseId(null);
      setTargetUploadCaseId(null);
    }
  };

  const executeDetachReport = async (caseId: string) => {
    try {
      const res = await fetchFromLaravel(`/outsource-cases/${caseId}/detach-report`, {
        method: "DELETE",
      });
      if (res && res.success) {
        // Immediately update cases state so UI reflects detachment in 0ms without refreshing!
        setCases((prevCases) =>
          prevCases.map((c) =>
            c.id === caseId
              ? {
                ...c,
                has_attached_report: false,
                attached_report_url: null,
                attached_report_filename: null,
                attached_report_filesize: null,
                attached_report_at: null,
              }
              : c
          )
        );

        toast({
          title: "Report Removed",
          description: "Attached PDF has been detached.",
          type: "success",
        });
        fetchCases(true);
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to remove attached report.",
        type: "error",
      });
    }
  };

  const handleDetachReport = (caseId: string) => {
    setConfirmState({
      open: true,
      title: "Remove Attached Report",
      description: "Are you sure you want to remove this attached PDF report from the outsource case?",
      confirmLabel: "Remove Report",
      onConfirm: () => executeDetachReport(caseId),
    });
  };



  // ═════════════════════════════════════════════════════════════════════
  // OFFICIAL INVOICE BUILDER (Matches main reports & billing engine)
  // ═════════════════════════════════════════════════════════════════════
  const buildInvoiceData = (c: OutsourceCase): InvoiceData => {
    const testsList = (c.tests && c.tests.length > 0)
      ? c.tests.map((t, idx) => ({
        id: t.id || `out-t-${idx}`,
        name: t.name,
        price: Number(t.price || 0),
        code: t.code || "OUT",
        category: t.category || "Outsource",
      }))
      : (c.investigations || "Outsource Investigation").split(",").map((s, idx) => ({
        id: `out-t-${idx}`,
        name: s.trim(),
        price: Number(c.bill?.total || 0) / Math.max(1, (c.investigations || "1").split(",").length),
        code: "OUT",
        category: "Outsource",
      }));

    return {
      id: c.id,
      customId: c.bill?.custom_id || `INV-${c.reg_no}`,
      createdAt: c.created_at || c.date || new Date().toISOString(),
      total: Number(c.bill?.total || 0),
      discount: Number(c.bill?.discount || 0),
      paidAmount: c.bill?.status === "PAID"
        ? Number(c.bill?.total || 0)
        : Number(c.bill?.paid_amount ?? 0),
      advanceAmount: Number(c.bill?.paid_amount ?? 0),
      status: c.bill?.status || (c.is_due ? "UNPAID" : "PAID"),
      paymentMode: c.bill?.payment_mode || "CASH / UPI",
      billedBy: "Accounts / Outsource Desk",
      packageName: c.partner_lab ? `Outsourced to: ${c.partner_lab}` : null,
      patient: {
        customId: c.reg_no,
        name: c.patient?.name || "",
        phone: c.patient?.phone || "",
        age: c.patient?.age || 0,
        gender: c.patient?.gender || "",
        refDoctor: c.doctor || "Self",
      },
      lab: {
        name: labInfo?.name || labInfo?.centre_name || "OnePath Pathology Laboratory",
        email: labInfo?.email || "support@onepathlab.com",
        address: labInfo?.address || "Main Laboratory Diagnostic Center",
        phone: labInfo?.phone || "",
        logoUrl: billSettings.logoImage || labInfo?.logo_url || labInfo?.logoUrl || "/onepath-logo.png",
        pincode: labInfo?.pincode,
        city: labInfo?.city,
        district: labInfo?.district || labInfo?.city,
        state: labInfo?.state,
        gstin: billSettings.gst?.number || labInfo?.gstin,
        bill_settings: billSettings,
      },
      tests: testsList,
    };
  };

  const handlePrintInvoice = () => {
    if (invoicePrintRef.current && selectedBillCase) {
      printInvoiceElement(
        invoicePrintRef.current,
        `Invoice_${selectedBillCase.bill?.custom_id || selectedBillCase.reg_no}`
      );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in w-full">
      {/* Hidden file input for report attachment (PDF Only) */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".pdf,application/pdf"
        className="hidden"
      />

      {/* ═══════════════════════════════════════════════════════════════
          PAGE HEADER (Full Edge-to-edge width & Responsive Layout)
      ═══════════════════════════════════════════════════════════════ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Outsource Cases
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Manage outsourced patient investigations, dispatch to partner labs, and view generated bills.
          </p>
        </div>

        {/* Action Button: Add Partner Lab / Manage Rates */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenAddLabModal()}
            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2 cursor-pointer select-none"
          >
            <Building2 className="h-4 w-4" />
            <span>+ Add Partner Lab</span>
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          FILTER CONTROLS BAR (Date Range Box + Doctor Referral Filter)
      ═══════════════════════════════════════════════════════════════ */}
      <div className="bg-card border border-border/70 rounded-2xl p-4 shadow-card">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* 1. Date Range Picker Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDatePickerOpen(!isDatePickerOpen)}
                className="h-10 px-4 rounded-xl border border-border bg-background hover:bg-muted/40 transition-colors flex items-center gap-2.5 text-xs font-semibold text-foreground cursor-pointer shadow-2xs"
              >
                <Calendar className="h-4 w-4 text-primary" />
                <span>{dateRangeLabel}</span>
              </button>

              {/* Date Filter Dropdown Popover */}
              {isDatePickerOpen && (
                <div className="absolute left-0 top-12 z-30 w-72 rounded-2xl border border-border bg-card p-4 shadow-xl space-y-3 animate-scale-in">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="text-xs font-bold text-foreground">Select Date Window</span>
                    <button
                      type="button"
                      onClick={() => setIsDatePickerOpen(false)}
                      className="p-1 rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleDatePreset("TODAY")}
                      className={`p-2 rounded-lg text-left font-semibold transition-colors cursor-pointer ${dateFilterMode === "TODAY" ? "bg-primary text-primary-foreground" : "bg-muted/40 hover:bg-muted"
                        }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDatePreset("7DAYS")}
                      className={`p-2 rounded-lg text-left font-semibold transition-colors cursor-pointer ${dateFilterMode === "7DAYS" ? "bg-primary text-primary-foreground" : "bg-muted/40 hover:bg-muted"
                        }`}
                    >
                      Last 7 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDatePreset("30DAYS")}
                      className={`p-2 rounded-lg text-left font-semibold transition-colors cursor-pointer ${dateFilterMode === "30DAYS" ? "bg-primary text-primary-foreground" : "bg-muted/40 hover:bg-muted"
                        }`}
                    >
                      Last 30 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDatePreset("ALL")}
                      className={`p-2 rounded-lg text-left font-semibold transition-colors cursor-pointer ${dateFilterMode === "ALL" ? "bg-primary text-primary-foreground" : "bg-muted/40 hover:bg-muted"
                        }`}
                    >
                      All Time
                    </button>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-border">
                    <span className="text-[11px] font-bold uppercase text-muted-foreground">Custom Date Range</span>
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-muted-foreground font-semibold">From Date</label>
                      <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => {
                          setFromDate(e.target.value);
                          setDateFilterMode("CUSTOM");
                        }}
                        className="w-full h-9 px-2.5 rounded-lg border border-border bg-background text-base md:text-xs text-foreground outline-none focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-muted-foreground font-semibold">To Date</label>
                      <input
                        type="date"
                        value={toDate}
                        onChange={(e) => {
                          setToDate(e.target.value);
                          setDateFilterMode("CUSTOM");
                        }}
                        className="w-full h-9 px-2.5 rounded-lg border border-border bg-background text-base md:text-xs text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <Button
                    size="sm"
                    onClick={() => {
                      setIsDatePickerOpen(false);
                      setCurrentPage(1);
                      fetchCases();
                    }}
                    className="w-full h-9 text-xs rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold cursor-pointer"
                  >
                    Apply Range
                  </Button>
                </div>
              )}
            </div>

            {/* Quick Date Presets */}
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDatePreset("TODAY")}
                className={`h-9 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${dateFilterMode === "TODAY"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground"
                  }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handleDatePreset("7DAYS")}
                className={`h-9 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${dateFilterMode === "7DAYS"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground"
                  }`}
              >
                7 Days
              </button>
              <button
                type="button"
                onClick={() => handleDatePreset("30DAYS")}
                className={`h-9 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${dateFilterMode === "30DAYS"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground"
                  }`}
              >
                30 Days
              </button>
              <button
                type="button"
                onClick={() => handleDatePreset("ALL")}
                className={`h-9 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${dateFilterMode === "ALL"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground"
                  }`}
              >
                All
              </button>
            </div>
          </div>

          {/* 2. Fast Patient Search Bar & Referral Doctor Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto lg:flex-1 lg:justify-end">
            <div className="relative flex-1 sm:min-w-[260px] lg:max-w-sm">
              {isSearching ? (
                <Loader2 className="h-4 w-4 text-primary animate-spin absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              ) : (
                <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && searchQuery) {
                    handleClearSearch();
                  }
                }}
                placeholder="Search patient name, Reg No., or phone…"
                aria-label="Search outsource patients by name, registration number, or phone"
                className="w-full h-10 pl-10 pr-9 rounded-xl border border-border bg-background text-xs font-medium text-foreground placeholder:text-muted-foreground focus:border-primary outline-none shadow-2xs transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear patient search"
                  title="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="w-full sm:w-auto min-w-[220px]">
              <select
                value={selectedDoctor}
                onChange={(e) => {
                  setSelectedDoctor(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full h-10 px-3.5 rounded-xl border border-border bg-background text-xs font-semibold text-foreground focus:border-primary outline-none cursor-pointer shadow-2xs"
              >
                <option value="ALL">All Referral Doctors ({totalRecords} samples)</option>
                {Object.entries(doctorStats).map(([doc, count]) => (
                  <option key={doc} value={doc}>
                    {doc} ({count} {count === 1 ? "sample" : "samples"})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          TABLE DISPLAY (Edge-to-edge, responsive patient list)
      ═══════════════════════════════════════════════════════════════ */}
      <div className="bg-card border border-border/70 rounded-2xl shadow-card overflow-hidden w-full">
        <div className="table-responsive-container w-full">
          <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="bg-muted/30 border-b border-border/60">
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                  Reg no.
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                  Date
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Patient
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Investigations & Lab
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
                  Attached Report
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
                  Status
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-right">
                  Action
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/30">
              {loading ? (
                Array.from({ length: 7 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-6 py-4"><div className="h-4 w-16 rounded bg-muted" /></td>
                    <td className="px-6 py-4"><div className="h-4 w-20 rounded bg-muted" /></td>
                    <td className="px-6 py-4 space-y-1">
                      <div className="h-4 w-32 rounded bg-muted" />
                      <div className="h-3 w-16 rounded bg-muted" />
                    </td>
                    <td className="px-6 py-4"><div className="h-4 w-48 rounded bg-muted" /></td>
                    <td className="px-6 py-4 text-center"><div className="h-7 w-28 rounded-lg bg-muted mx-auto" /></td>
                    <td className="px-6 py-4 text-center"><div className="h-6 w-20 rounded-full bg-muted mx-auto" /></td>
                    <td className="px-6 py-4 text-right"><div className="h-8 w-20 rounded-lg bg-muted ml-auto" /></td>
                  </tr>
                ))
              ) : displayedCases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center text-muted-foreground">
                    {searchQuery.trim() ? (
                      <div className="space-y-3">
                        <Search className="h-9 w-9 mx-auto opacity-35 text-primary" />
                        <p className="text-sm font-semibold text-foreground">
                          No outsource patients matched &ldquo;{searchQuery.trim()}&rdquo;
                        </p>
                        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                          {isSearching
                            ? "Searching all matching records..."
                            : "Try searching with a different patient name, registration number, or expand the date range."}
                        </p>
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleClearSearch}
                            className="h-8 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Clear Search
                          </Button>
                          {dateFilterMode !== "ALL" && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleDatePreset("ALL")}
                              className="h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs cursor-pointer"
                            >
                              Search Across All Dates
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        <Building2 className="h-10 w-10 mx-auto opacity-30 text-primary mb-2" />
                        <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                          Outsource investigations booked during patient intake will appear here with external lab dispatch and attached PDF reports.
                        </p>
                        <Link href="/dashboard/patients/register" className="inline-block mt-4">
                          <Button
                            size="sm"
                            className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5 cursor-pointer"
                          >
                            <PlusCircle className="h-4 w-4" />
                            <span>Go to Patient Registration</span>
                          </Button>
                        </Link>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                displayedCases.map((c) => {
                  const patName = c.patient?.name || "Patient";
                  const patAge = c.patient?.age ? `${c.patient.age} YRS` : "";
                  const patGender = c.patient?.gender ? c.patient.gender.slice(0, 1).toUpperCase() : "";
                  const patSubtitle = [patAge, patGender].filter(Boolean).join("/");

                  const investigationsList = c.investigations
                    ? c.investigations.split(",").map((s) => s.trim()).filter(Boolean)
                    : [];

                  const isUploadingThis = uploadingCaseId === c.id;
                  const reportFileUrl = getStorageFileUrl(c.attached_report_url);
                  const reportFileName = c.attached_report_filename || `Report_${c.reg_no}.pdf`;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-muted/20 transition-colors border-b border-border/30 last:border-0"
                    >
                      {/* 1. Reg no. */}
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-primary whitespace-nowrap">
                        {c.reg_no}
                      </td>

                      {/* 2. Date */}
                      <td className="px-6 py-4 text-xs text-muted-foreground whitespace-nowrap">
                        {c.date}
                      </td>

                      {/* 3. Patient */}
                      <td className="px-6 py-4">
                        <p className="font-semibold text-sm text-foreground">{patName}</p>
                        <p className="text-xs text-muted-foreground">
                          {patSubtitle || "N/A"}{c.patient?.phone ? ` · ${c.patient.phone}` : ""}
                        </p>
                      </td>

                      {/* 4. Outsourced Investigations & Partner Lab */}
                      <td className="px-6 py-4">
                        <div className="space-y-1 max-w-md">
                          <div className="flex flex-wrap gap-1.5">
                            {investigationsList.slice(0, 3).map((testName, i) => (
                              <span
                                key={i}
                                className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                              >
                                {testName}
                              </span>
                            ))}
                            {investigationsList.length > 3 && (
                              <span className="text-[11px] text-muted-foreground font-semibold px-1 py-0.5">
                                +{investigationsList.length - 3} more
                              </span>
                            )}
                          </div>
                          {c.partner_lab && (
                            <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                              <Building2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>{c.partner_lab}</span>
                            </p>
                          )}
                        </div>
                      </td>

                      {/* 5. Attached Report (PDF Only - Direct Open in New Tab & Download, No dialogbox!) */}
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        {isUploadingThis ? (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/10 text-primary">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Uploading PDF…</span>
                          </div>
                        ) : c.has_attached_report && c.attached_report_url ? (
                          <div className="inline-flex items-center gap-1.5 flex-wrap justify-center">
                            {/* Direct Open in New Tab (View Report) */}
                            <a
                              href={reportFileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition-all shadow-2xs cursor-pointer select-none"
                              title="Click to view attached PDF report in a new tab"
                            >
                              <FileText className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>View Report</span>
                              <ExternalLink className="h-3 w-3 opacity-70 shrink-0" />
                            </a>

                            {/* Replace attached PDF */}
                            <button
                              type="button"
                              onClick={() => triggerReportUpload(c.id)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                              title="Replace attached PDF"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>

                            {/* Detach PDF */}
                            <button
                              type="button"
                              onClick={() => handleDetachReport(c.id)}
                              className="p-1.5 rounded-lg text-destructive/70 hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                              title="Remove attached PDF"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => triggerReportUpload(c.id)}
                            className="h-8 px-3 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground border-border/80 gap-1.5 cursor-pointer shadow-2xs hover:bg-muted/50"
                          >
                            <Paperclip className="h-3.5 w-3.5 text-primary" />
                            <span>Attach Report</span>
                          </Button>
                        )}
                      </td>

                      {/* 6. Status (No due / Due: Rs.X) */}
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        {c.is_due ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                            {c.status}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                            No due
                          </span>
                        )}
                      </td>

                      {/* 7. Action: View bill & Edit Patient Details / Add Tests */}
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedBillCase(c)}
                            className="h-8 px-3 rounded-xl text-xs font-bold text-primary hover:text-primary hover:bg-primary/10 gap-1.5 cursor-pointer transition-colors"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>View bill</span>
                          </Button>

                          {canEditPatients && (() => {
                            const editTargetId = c.patient?.id || c.id;
                            const isNavigating = navigatingEditId === editTargetId;
                            return (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setNavigatingEditId(editTargetId);
                                  try {
                                    sessionStorage.setItem(
                                      `edit_patient_cache_${editTargetId}`,
                                      JSON.stringify(buildOutsourceEditCachePayload(c))
                                    );
                                  } catch (_) {}
                                  router.push(`/dashboard/patients/register?edit=${editTargetId}&from=outsource`);
                                }}
                                className="h-8 w-8 rounded-xl text-muted-foreground hover:text-primary hover:bg-primary/10 cursor-pointer transition-colors"
                                title="Edit Patient Details & Add Tests"
                                aria-label={`Edit patient ${patName}`}
                                disabled={isNavigating}
                              >
                                {isNavigating ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                ) : (
                                  <Edit2 className="h-3.5 w-3.5" />
                                )}
                              </Button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            PAGINATION BAR
        ═══════════════════════════════════════════════════════════════ */}
        {totalRecords > 0 && (
          <div className="border-t border-border/80 px-6 py-3.5 bg-muted/20 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-muted-foreground">
              Showing{" "}
              <strong className="text-foreground">
                {Math.min(totalRecords, (currentPage - 1) * perPage + 1)}–
                {Math.min(totalRecords, currentPage * perPage)}
              </strong>{" "}
              of <strong className="text-foreground">{totalRecords}</strong> cases
            </span>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-8 px-2.5 text-xs rounded-lg cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Previous
              </Button>
              <span className="px-2 font-mono font-semibold text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="h-8 px-2.5 text-xs rounded-lg cursor-pointer"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>


      {/* ═══════════════════════════════════════════════════════════════
          OFFICIAL INVOICE MODAL (Exact Same Medical Invoice Sheet Engine)
      ═══════════════════════════════════════════════════════════════ */}
      {selectedBillCase && (
        <Dialog open={Boolean(selectedBillCase)} onOpenChange={() => setSelectedBillCase(null)}>
          <DialogContent className="max-w-4xl w-[96vw] sm:w-full max-h-[92vh] overflow-hidden flex flex-col p-0 gap-0 rounded-2xl bg-card border border-border/80 shadow-2xl print:max-h-none print:max-w-none print:w-full print:border-none print:shadow-none print:rounded-none print:bg-white print:p-0 print:m-0">
            <DialogTitle className="sr-only">Print Invoice</DialogTitle>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between px-4 sm:px-6 py-4 border-b border-border/80 bg-card shrink-0 gap-3 print:hidden">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <Receipt className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-foreground truncate">
                      Tax Invoice Preview
                    </h3>
                    <span className="font-mono bg-primary/15 text-primary text-[11px] font-bold px-2 py-0.5 rounded uppercase">
                      {selectedBillCase.bill?.custom_id || `INV-${selectedBillCase.reg_no}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    Patient: <strong className="text-foreground">{selectedBillCase.patient?.name}</strong> · Reg No:{" "}
                    <span className="font-mono">{selectedBillCase.reg_no}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePrintInvoice}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs px-4 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer w-full sm:w-auto mr-0 sm:mr-6"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Download PDF</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto sheet-pan-canvas p-2 sm:p-8 bg-zinc-100 dark:bg-zinc-900/60 flex justify-center custom-scrollbar print:p-0 print:m-0 print:bg-white print:overflow-visible">
              <div
                ref={invoicePrintRef}
                className="shadow-2xl ring-1 ring-border rounded-lg shrink-0 bg-white max-w-full print:shadow-none print:ring-0 print:border-none print:p-0 print:m-0 print:w-full"
              >
                <InvoiceSheet
                  settings={billSettings}
                  invoice={buildInvoiceData(selectedBillCase)}
                />
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          PARTNER LABS & OUTSOURCE RATES MANAGEMENT MODAL (WIDE HORIZONTAL)
      ═══════════════════════════════════════════════════════════════ */}
      {isPartnerLabModalOpen && (
        <Dialog open={isPartnerLabModalOpen} onOpenChange={setIsPartnerLabModalOpen}>
          <DialogContent hideClose className="max-w-4xl w-[95vw] h-[85vh] max-h-[720px] overflow-hidden flex flex-col p-0 gap-0 rounded-2xl bg-card border border-border/80 shadow-2xl">
            {/* Modal Header (Fixed, Outside Scroll) */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/80 bg-muted/20 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-foreground">
                    Outsource Partner Labs &amp; Rates
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    Configure reference partner laboratories, set contracted outsource prices, and batch-map pricing.
                  </DialogDescription>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPartnerLabModalOpen(false)}
                className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tab Navigation (Fixed, Outside Scroll) */}
            <div className="flex items-center gap-2 px-6 pt-3 pb-2.5 border-b border-border/60 bg-muted/10 shrink-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => setPartnerModalTab("ADD_LAB")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  partnerModalTab === "ADD_LAB"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{labFormId ? "Edit Partner Lab" : "1. Add Partner Lab"}</span>
              </button>

              <button
                type="button"
                onClick={() => setPartnerModalTab("BATCH_MAP")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  partnerModalTab === "BATCH_MAP"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>2. Assign Test Across Labs</span>
              </button>

              <button
                type="button"
                onClick={() => setPartnerModalTab("MANAGE_LABS")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  partnerModalTab === "MANAGE_LABS"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Boxes className="h-3.5 w-3.5" />
                <span>3. Partner Labs Directory ({partnerLabs.length})</span>
              </button>
            </div>

            {/* Modal Body (Scrollable Only Within Content Area) */}
            <div className="flex-1 overflow-y-auto min-h-0 p-5 sm:p-6 space-y-5 custom-scrollbar">
              {/* ═══════════════════════════════════════════════════
                  TAB 1: ADD / EDIT PARTNER LAB ONLY
              ═══════════════════════════════════════════════════ */}
              {partnerModalTab === "ADD_LAB" && (
                <div className="space-y-5 py-2">
                  {/* Lab Identity Field */}
                  <div className="bg-muted/30 border border-border/70 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-border/40">
                      <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                        Partner Lab Details
                      </span>
                      {labFormId && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/15 text-amber-600 border border-amber-500/30">
                          Editing Existing Lab
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-foreground/80 block">
                        Partner Lab Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        className="w-full px-4 py-3 bg-background border border-border rounded-xl text-sm placeholder:text-muted-foreground outline-none focus:border-emerald-500 text-foreground font-semibold"
                        placeholder="e.g. Dr. Lal PathLabs, SRL Diagnostics, Metropolis, Thyrocare, Redcliffe..."
                        value={labFormName}
                        onChange={(e) => setLabFormName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSavePartnerLab();
                        }}
                        autoFocus
                      />
                      <p className="text-[11px] text-muted-foreground pt-1">
                        Enter the partner laboratory name. You can assign investigations and custom contracted outsource pricing in the <span className="font-semibold text-foreground">"2. Assign Test Across Labs"</span> tab.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ═══════════════════════════════════════════════════
                  TAB 2: BATCH ASSIGN TEST ACROSS ALL LABS
              ═══════════════════════════════════════════════════ */}
              {partnerModalTab === "BATCH_MAP" && (
                <div className="space-y-4">
                  <div className="bg-muted/30 border border-border/70 rounded-2xl p-5 space-y-3">
                    <div>
                      <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                        <FlaskConical className="h-4 w-4 text-emerald-600" />
                        <span>Select Test to Assign Across Labs</span>
                      </h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Pick an investigation from your catalog and set individual contracted outsource prices for each partner lab simultaneously.
                      </p>
                    </div>

                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        type="text"
                        className="w-full pl-9 pr-4 py-2.5 bg-background border border-border rounded-xl text-xs placeholder:text-muted-foreground outline-none focus:border-emerald-500 text-foreground"
                        placeholder="Search test to assign across labs..."
                        value={batchTestSearchTerm}
                        onChange={(e) => {
                          setBatchTestSearchTerm(e.target.value);
                          if (!e.target.value) setSelectedBatchTest(null);
                        }}
                      />

                      {batchTestSearchTerm.trim() && !selectedBatchTest && batchMatchingTests.length > 0 && (
                        <div className="absolute left-0 right-0 top-12 z-30 bg-popover border border-border rounded-xl shadow-xl max-h-52 overflow-y-auto p-1.5 space-y-1 animate-scale-in">
                          {batchMatchingTests.map((t) => (
                            <button
                              key={`batch-search-res-${t.id}`}
                              type="button"
                              onClick={() => handleSelectBatchTest(t)}
                              className="w-full p-2.5 rounded-lg hover:bg-muted/70 transition-colors flex items-center justify-between text-left cursor-pointer"
                            >
                              <div>
                                <p className="text-xs font-bold text-foreground">{t.name}</p>
                                <p className="text-[11px] text-muted-foreground">
                                  {t.category || "General"} {t.code ? `· Code: ${t.code}` : ""}
                                </p>
                              </div>
                              <span className="font-mono text-xs font-semibold text-foreground">
                                MRP ₹{Number(t.price || 0).toFixed(0)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {selectedBatchTest && (
                      <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {selectedBatchTest.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Category: {selectedBatchTest.category || "Pathology"} · Master MRP: ₹{Number(selectedBatchTest.price || 0).toFixed(0)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBatchTest(null);
                            setBatchTestSearchTerm("");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-background border border-border text-xs text-muted-foreground hover:text-foreground font-semibold cursor-pointer transition-colors shadow-2xs"
                        >
                          Change Test
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Partner Labs Pricing Table */}
                  {selectedBatchTest ? (
                    <div className="bg-card border border-border/80 rounded-2xl p-5 space-y-3 shadow-2xs animate-fade-in">
                      <div className="flex items-center justify-between pb-2 border-b border-border/60">
                        <span className="text-xs font-bold text-foreground">
                          Enter Outsource Price for Each Lab
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          Leave blank to skip a lab
                        </span>
                      </div>

                      <div className="border border-border/80 rounded-xl overflow-hidden max-h-[280px] overflow-y-auto custom-scrollbar">
                        <table className="w-full text-xs">
                          <thead className="bg-muted border-b border-border text-[11px] font-bold text-muted-foreground sticky top-0 z-10">
                            <tr>
                              <th className="px-3.5 py-2.5 text-left">Partner Lab</th>
                              <th className="px-3.5 py-2.5 text-right">Outsource Price (₹)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/60">
                            {partnerLabs.map((lab) => (
                              <tr key={`batch-row-${lab.id}`} className="hover:bg-muted/20">
                                <td className="px-3.5 py-2.5 font-bold text-foreground">
                                  {lab.name}
                                </td>
                                <td className="px-3.5 py-2.5 text-right">
                                  <div className="inline-flex items-center gap-1.5 justify-end">
                                    <span className="text-muted-foreground font-mono text-xs">₹</span>
                                    <input
                                      type="number"
                                      className="w-32 px-2.5 py-1 bg-background border border-border rounded-lg font-mono font-bold text-right text-xs outline-none focus:border-emerald-500 text-foreground"
                                      placeholder="Custom Rate"
                                      value={batchLabPrices[lab.id] ?? ""}
                                      onChange={(e) =>
                                        setBatchLabPrices((prev) => ({
                                          ...prev,
                                          [lab.id]: e.target.value,
                                        }))
                                      }
                                    />
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center rounded-xl border border-dashed border-border/80 text-muted-foreground space-y-1">
                      <Search className="h-7 w-7 mx-auto opacity-30 text-emerald-500" />
                      <p className="text-xs font-semibold text-foreground">No test selected yet.</p>
                      <p className="text-[11px]">Type in the search bar above to select an investigation to assign across your labs.</p>
                    </div>
                  )}
                </div>
              )}

              {/* ═══════════════════════════════════════════════════
                  TAB 3: MANAGE PARTNER LABS DIRECTORY
              ═══════════════════════════════════════════════════ */}
              {partnerModalTab === "MANAGE_LABS" && (
                <div className="space-y-4">
                  <div className="pb-2 border-b border-border/60">
                    <h4 className="text-xs font-bold text-foreground">
                      All Configured Partner Labs ({partnerLabs.length})
                    </h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Manage your reference laboratories and custom test price sheets. Use the &quot;1. Add Partner Lab&quot; tab to add new labs.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {partnerLabs.map((lab) => {
                      const testCount = Array.isArray(lab.tests) ? lab.tests.length : 0;
                      return (
                        <div
                          key={`lab-card-${lab.id}`}
                          className="p-4 rounded-xl border border-border/80 bg-card hover:border-emerald-500/40 transition-all space-y-3 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h5 className="font-bold text-sm text-foreground">{lab.name}</h5>
                            </div>

                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              {testCount} {testCount === 1 ? "Rate Set" : "Rates Set"}
                            </span>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/50">
                            <button
                              type="button"
                              onClick={() => handleOpenAddLabModal(lab)}
                              className="px-2.5 py-1 rounded-lg bg-muted hover:bg-muted/80 text-foreground font-bold text-xs transition-colors cursor-pointer"
                            >
                              Edit Lab &amp; Rates
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePartnerLab(lab.id, lab.name)}
                              disabled={deletingLabId === lab.id}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                              title="Delete partner lab"
                            >
                              {deletingLabId === lab.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer (Pinned at Bottom, Outside Scroll Area) */}
            <div className="px-6 py-3.5 border-t border-border/80 bg-muted/20 shrink-0 flex items-center justify-between gap-3">
              {partnerModalTab === "ADD_LAB" && (
                <>
                  <div className="text-[11px] text-muted-foreground hidden sm:block">
                    {labFormId ? "Update lab name or switch to tab 2 to assign tests" : "Enter partner lab name and click Create Partner Lab"}
                  </div>
                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setIsPartnerLabModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePartnerLab}
                      disabled={isSavingPartnerLab}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isSavingPartnerLab && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>{labFormId ? "Update Partner Lab" : "Create Partner Lab"}</span>
                    </button>
                  </div>
                </>
              )}

              {partnerModalTab === "BATCH_MAP" && (
                <>
                  <div className="text-[11px] text-muted-foreground hidden sm:block">
                    {selectedBatchTest
                      ? `Assigning rates for "${selectedBatchTest.name}" across partner labs`
                      : "Select an investigation above to assign rates across partner labs"}
                  </div>
                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBatchTest(null);
                        setBatchTestSearchTerm("");
                        setBatchLabPrices({});
                      }}
                      className="px-4 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground cursor-pointer transition-colors"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveBatchMapping}
                      disabled={isBatchSaving || !selectedBatchTest}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isBatchSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Save Pricing Across Labs</span>
                    </button>
                  </div>
                </>
              )}

              {partnerModalTab === "MANAGE_LABS" && (
                <>
                  <div className="text-[11px] text-muted-foreground hidden sm:block">
                    {partnerLabs.length} partner labs configured in system
                  </div>
                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setIsPartnerLabModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground cursor-pointer transition-colors"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAddLabModal()}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add New Partner Lab</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDialog
        open={confirmState.open}
        onOpenChange={(open) => setConfirmState((prev) => ({ ...prev, open }))}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel || "Confirm"}
        variant="destructive"
        onConfirm={confirmState.onConfirm}
      />
    </div>
  );
}
