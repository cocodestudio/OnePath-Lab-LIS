"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import Briefcase from "@icons-d2/react/icons/case-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import TrendingUp from "@icons-d2/react/vadivam/icons/trending-up";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import Search from "@icons-d2/react/icons/magnifier-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import Calendar from "@icons-d2/react/icons/calendar-linear";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import Check from "@icons-d2/react/icons/check-linear";
import Copy from "@icons-d2/react/icons/copy-linear";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import Building from "@icons-d2/react/icons/buildings-linear";
import Phone from "@icons-d2/react/icons/phone-linear";
import Mail from "@icons-d2/react/icons/letter-linear";
import Wallet from "@icons-d2/react/icons/wallet-linear";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";
import ArrowRight from "@icons-d2/react/icons/arrow-right-linear";
import X from "@icons-d2/react/icons/close-linear";
import Filter from "@icons-d2/react/icons/filter-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import IndianRupee from "@icons-d2/react/vadivam/icons/indian-rupee";
import Receipt from "@icons-d2/react/vadivam/icons/receipt-indian-rupee";
import Download from "@icons-d2/react/icons/download-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import MessageSquare from "@icons-d2/react/icons/chat-round-line-linear";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import Store from "@icons-d2/react/icons/shop-linear";
import Building2 from "@icons-d2/react/icons/buildings-2-linear";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { InvoiceSheet, type InvoiceData } from "@/components/invoice-sheet";
import { normalizeBillSettings, defaultBillLayoutSettings, type BillLayoutSettings } from "@/lib/bill-settings";
import { printInvoiceElement } from "@/lib/print-invoice";
import { getNativePdfBase64, downloadNativePdf } from "@/lib/pdf-report-downloader";
import { useToast } from "@/components/ui/toast";
import { B2bMonthlyClosing } from "@/components/b2b-monthly-closing";
import { B2bAdminQueues } from "@/components/b2b/b2b-admin-queues";

interface B2bClient {
  id: number | string;
  name: string;
  email: string;
  phone?: string;
  lab_name: string;
  status: string;
  rate_tier: string;
  rate_list_id?: number | null;
  rate_list_name?: string | null;
  wallet_balance: number;
  credit_limit: number;
  total_patients: number;
  today_patients: number;
  month_patients: number;
  total_sales: number;
  today_sales: number;
  month_sales: number;
  created_at?: string;
}

interface PatientRecord {
  id: string;
  custom_id: string;
  report_custom_id?: string | null;
  reports?: Array<{ id?: string; custom_id?: string | null }>;
  name: string;
  age: number;
  gender: string;
  phone: string;
  vial_barcode?: string;
  b2b_user?: {
    id: number | string;
    name: string;
    lab_name: string;
    phone?: string;
    rate_tier: string;
    rate_list_id?: number | null;
    rate_list_name?: string | null;
  };
  tests: string[];
  tests_count: number;
  bill_amount: number;
  paid_amount: number;
  payment_status: string;
  sample_status: string;
  rejection_reason?: string;
  created_at: string;
  ref_doctor?: string;
  address?: string;
  bill_id?: string | null;
  bill_custom_id?: string | null;
  bill?: any;
  mrp_amount?: number;
  rate_type?: "B2B" | "MRP";
  is_collection_center?: boolean;
}

export default function B2bSalesPage() {
  const [partnerType, setPartnerType] = useState<"B2B" | "COLLECTION_CENTER">("B2B");
  const [activeViewMode, setActiveViewMode] = useState<"SALES" | "CLOSING" | "QUEUES">("SALES");
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [dropdownSearch, setDropdownSearch] = useState("");
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  const [b2bClients, setB2bClients] = useState<B2bClient[]>([]);
  const [ccClients, setCcClients] = useState<B2bClient[]>([]);
  const clients = useMemo(
    () => (partnerType === "COLLECTION_CENTER" ? ccClients : b2bClients),
    [partnerType, b2bClients, ccClients]
  );
  const [selectedB2bId, setSelectedB2bId] = useState<string>("");
  const [period, setPeriod] = useState<"all" | "today" | "this_month" | "custom">("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);

  const [isLoadingClients, setIsLoadingClients] = useState(true);
  const [isLoadingSales, setIsLoadingSales] = useState(true);

  const [summary, setSummary] = useState({
    total_sales: 0,
    total_mrp: 0,
    total_patients: 0,
    total_tests: 0,
  });
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    total: 0,
    per_page: 15,
  });

  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Lab profile & bill styling
  const toast = useToast();

  useEffect(() => {
    const user = getStoredUser();
    if (user && (user.role === "B2B" || user.role === "COLLECTION_CENTER" || user.role === "COLLECTION_CENTRE" || user.role === "RECEPTIONIST")) {
      window.location.replace("/dashboard");
    }
  }, []);

  const [labProfile, setLabProfile] = useState<any>(null);
  const [billSettings, setBillSettings] = useState<BillLayoutSettings>(defaultBillLayoutSettings);
  const [selectedPatientForInvoice, setSelectedPatientForInvoice] = useState<PatientRecord | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const invoicePrintRef = useRef<HTMLDivElement>(null);

  // Outside click handler for type dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target as Node)) {
        setIsTypeDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectAccount = (newType: "B2B" | "COLLECTION_CENTER", clientId = "") => {
    setPartnerType(newType);
    setSelectedB2bId(clientId);
    setPage(1);
    setDropdownSearch("");
    setIsTypeDropdownOpen(false);
  };

  // Fetch lab profile for invoice header
  useEffect(() => {
    const fetchLab = async () => {
      try {
        const res = await fetchFromLaravel("/lab");
        if (res && res.data) {
          setLabProfile(res.data);
          if (res.data.bill_settings) {
            setBillSettings(normalizeBillSettings(res.data.bill_settings));
          }
        } else if (res && res.name) {
          setLabProfile(res);
          if (res.bill_settings) {
            setBillSettings(normalizeBillSettings(res.bill_settings));
          }
        }
      } catch (e) {
        console.error("Failed to load lab profile:", e);
      }
    };
    fetchLab();
  }, []);

  // Fetch both B2B partners & Collection Centres for unified top account dropdown
  const fetchClients = useCallback(async () => {
    setIsLoadingClients(true);
    try {
      const [b2bRes, ccRes] = await Promise.all([
        fetchFromLaravel("/b2b/clients?type=B2B", { skipCache: true }),
        fetchFromLaravel("/b2b/clients?type=COLLECTION_CENTER", { skipCache: true }),
      ]);
      const parseList = (res: any): B2bClient[] => {
        if (res && res.status === "success" && Array.isArray(res.data)) return res.data;
        if (Array.isArray(res)) return res;
        return [];
      };
      setB2bClients(parseList(b2bRes));
      setCcClients(parseList(ccRes));
    } catch (err) {
      console.error("Failed to load clients:", err);
      setB2bClients([]);
      setCcClients([]);
    } finally {
      setIsLoadingClients(false);
    }
  }, []);

  // Fetch sales records & summary metrics
  const fetchSales = useCallback(async () => {
    setIsLoadingSales(true);
    try {
      const params = new URLSearchParams({
        type: partnerType,
        period,
        page: String(page),
        per_page: String(perPage),
      });

      if (selectedB2bId) params.append("b2b_user_id", selectedB2bId);
      if (period === "custom") {
        if (fromDate) params.append("from_date", fromDate);
        if (toDate) params.append("to_date", toDate);
      }
      if (search.trim()) params.append("search", search.trim());

      const res = await fetchFromLaravel(`/b2b/sales?${params.toString()}`, { skipCache: true });
      if (res && res.status === "success") {
        setSummary(res.summary || { total_sales: 0, total_mrp: 0, total_patients: 0, total_tests: 0 });
        if (res.patients) {
          setPatients(res.patients.data || []);
          setPagination({
            current_page: res.patients.current_page || 1,
            last_page: res.patients.last_page || 1,
            total: res.patients.total || 0,
            per_page: res.patients.per_page || perPage,
          });
        }
      }
    } catch (err) {
      console.error("Failed to fetch sales:", err);
    } finally {
      setIsLoadingSales(false);
    }
  }, [partnerType, selectedB2bId, period, fromDate, toDate, search, page, perPage]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handlePeriodChange = (newPeriod: "all" | "today" | "this_month" | "custom") => {
    setPeriod(newPeriod);
    setPage(1);
    if (newPeriod === "today") {
      const today = new Date().toISOString().split("T")[0];
      setFromDate(today);
      setToDate(today);
    } else if (newPeriod === "this_month") {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const today = now.toISOString().split("T")[0];
      setFromDate(firstDay);
      setToDate(today);
    }
  };

  const formatCurrency = (amount: number | string) => {
    const num = Number(amount) || 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  const handleOpenBillInvoice = (patient: PatientRecord) => {
    setSelectedPatientForInvoice(patient);
    setIsInvoiceModalOpen(true);
  };

  const handlePrintWindow = () => {
    if (invoicePrintRef.current) {
      const invNo = selectedPatientForInvoice?.bill?.custom_id || selectedPatientForInvoice?.bill_custom_id || selectedPatientForInvoice?.custom_id || "Invoice";
      printInvoiceElement(invoicePrintRef.current, `Invoice_${invNo}`);
    } else {
      window.print();
    }
  };

  const handleDownloadInvoicePdf = async () => {
    if (!selectedPatientForInvoice || !invoicePrintRef.current) return;
    setIsDownloadingPdf(true);
    try {
      const pName = (selectedPatientForInvoice.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
      const invNo = (selectedPatientForInvoice.bill?.custom_id || selectedPatientForInvoice.bill_custom_id || selectedPatientForInvoice.custom_id).replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `Invoice_${invNo}_${pName}.pdf`;

      await downloadNativePdf({
        printContainer: invoicePrintRef.current,
        filename,
      });
      toast.success("Downloaded!", "Invoice PDF downloaded successfully.");
    } catch (err: any) {
      console.error("PDF download error:", err);
      toast.error("Download Failed", "Failed to generate invoice PDF.");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleSendWhatsAppInvoice = () => {
    if (!selectedPatientForInvoice) return;
    const phone = selectedPatientForInvoice.phone;
    const digitsOnly = phone ? phone.replace(/[^0-9]/g, "") : "";
    if (!digitsOnly || digitsOnly.length < 10) {
      toast.error("Invalid Phone", "Patient does not have a valid mobile number for WhatsApp.");
      return;
    }
    if (!invoicePrintRef.current) {
      toast.error("Not Ready", "Invoice preview is still rendering. Please wait a moment.");
      return;
    }

    const billId = selectedPatientForInvoice.bill?.id || selectedPatientForInvoice.bill_id || (selectedPatientForInvoice as any).billId || selectedPatientForInvoice.id;
    if (!billId) {
      toast.error("Bill ID Missing", "This patient does not have an attached bill record.");
      return;
    }

    const tenDigits = digitsOnly.slice(-10);

    const toastId = toast.loading("Sending WhatsApp...", `Delivering invoice PDF to +91 ${tenDigits}...`);

    // Run PDF generation & confirmed Meta Cloud API dispatch
    (async () => {
      try {
        const container = invoicePrintRef.current;
        if (!container) {
          toast.dismiss(toastId);
          return;
        }

        const pName = (selectedPatientForInvoice.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
        const invNo = (selectedPatientForInvoice.bill?.custom_id || selectedPatientForInvoice.bill_custom_id || selectedPatientForInvoice.custom_id).replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `Invoice_${invNo}_${pName}.pdf`;

        const pdfBase64 = await getNativePdfBase64({
          printContainer: container,
          filename,
        });

        const res = await fetchFromLaravel(`/bills/${billId}/send-whatsapp`, {
          method: "POST",
          body: JSON.stringify({
            pdf_base64: pdfBase64,
            phone: tenDigits,
            async: false,
          }),
        });

        toast.dismiss(toastId);
        if (res && (res.status === "error" || res.error)) {
          toast.error("WhatsApp Dispatch Failed", res?.message || "Could not deliver WhatsApp message.");
        } else {
          toast.success("Sent on WhatsApp!", res?.message || `Invoice PDF delivered to +91 ${tenDigits}.`);
        }
      } catch (err: any) {
        toast.dismiss(toastId);
        console.error("WhatsApp invoice dispatch error:", err);
        toast.error("WhatsApp Error", err?.message || "An unexpected error occurred while sending WhatsApp.");
      }
    })();
  };

  const invoiceData: InvoiceData | null = useMemo(() => {
    if (!selectedPatientForInvoice) return null;

    const b = selectedPatientForInvoice.bill;
    const isPaid = selectedPatientForInvoice.payment_status === "PAID" || b?.status === "PAID";
    const billTotal = Number(
      b?.total ??
      (partnerType === "COLLECTION_CENTER"
        ? (selectedPatientForInvoice as any).mrp_amount || selectedPatientForInvoice.bill_amount
        : selectedPatientForInvoice.bill_amount) ??
      0
    );
    const paidAmt = isPaid ? billTotal : Number(b?.paid_amount ?? selectedPatientForInvoice.paid_amount ?? 0);

    const testItems = (b?.tests && Array.isArray(b.tests) && b.tests.length > 0)
      ? b.tests.map((t: any) => ({
        id: String(t.id || t.name),
        name: t.name,
        price: Number(t.price || 0),
        code: t.code || `T-${(t.name || "").substring(0, 3).toUpperCase()}`,
        category: t.category || "Pathology",
      }))
      : (selectedPatientForInvoice.tests && selectedPatientForInvoice.tests.length > 0)
        ? selectedPatientForInvoice.tests.map((testName: string, idx: number) => ({
          id: `t-${idx}`,
          name: testName,
          price: Number(billTotal / (selectedPatientForInvoice.tests.length || 1)),
          code: `T-${testName.substring(0, 3).toUpperCase()}`,
          category: "Pathology",
        }))
        : [{
          id: "std-1",
          name: "Standard Diagnostic Profile",
          price: billTotal,
          code: "PKG-01",
          category: "Pathology",
        }];

    return {
      id: b?.id || selectedPatientForInvoice.bill_id || selectedPatientForInvoice.id,
      customId: b?.custom_id || selectedPatientForInvoice.bill_custom_id || `INV-${selectedPatientForInvoice.custom_id}`,
      createdAt: b?.created_at || selectedPatientForInvoice.created_at || new Date().toISOString(),
      total: billTotal,
      discount: Number(b?.discount ?? 0),
      paidAmount: paidAmt,
      advanceAmount: paidAmt,
      status: isPaid ? "PAID" : (selectedPatientForInvoice.payment_status || b?.status || "UNPAID"),
      paymentMode: b?.payment_mode || (partnerType === "COLLECTION_CENTER" ? "COLLECTION CENTER" : "B2B ACCOUNT"),
      billedBy: selectedPatientForInvoice.b2b_user?.lab_name || selectedPatientForInvoice.b2b_user?.name || (partnerType === "COLLECTION_CENTER" ? "Collection Centre Portal" : "B2B Partner Portal"),
      collectionCenter: selectedPatientForInvoice.b2b_user?.lab_name || selectedPatientForInvoice.b2b_user?.name || undefined,
      patient: {
        id: selectedPatientForInvoice.id,
        customId: selectedPatientForInvoice.custom_id,
        name: selectedPatientForInvoice.name,
        phone: selectedPatientForInvoice.phone || "",
        age: selectedPatientForInvoice.age || 0,
        gender: selectedPatientForInvoice.gender || "",
        refDoctor: selectedPatientForInvoice.ref_doctor || "Self",
        address: selectedPatientForInvoice.address || "",
        vialBarcode: selectedPatientForInvoice.vial_barcode || "",
      },
      lab: {
        name: labProfile?.name || labProfile?.centre_name || "OnePath Pathology Laboratory",
        email: labProfile?.email || "support@onepathlab.com",
        address: labProfile?.address || "Medical Diagnostic Center",
        phone: labProfile?.phone || "",
        logoUrl: billSettings.logoImage || labProfile?.logo_url || labProfile?.logoUrl || "/onepath-logo.png",
        pincode: labProfile?.pincode || "",
        city: labProfile?.city || "",
        district: labProfile?.district || labProfile?.city || "",
        state: labProfile?.state || "",
        gstin: billSettings.gst?.number || labProfile?.gstin || "",
        bill_settings: billSettings,
      },
      tests: testItems,
    };
  }, [selectedPatientForInvoice, labProfile, billSettings, partnerType]);

  const selectedClient = clients.find((c) => String(c.id) === String(selectedB2bId));

  const filteredDropdownB2b = useMemo(() => {
    const q = dropdownSearch.trim().toLowerCase();
    if (!q) return b2bClients;
    return b2bClients.filter((c) =>
      `${c.lab_name || ""} ${c.name || ""} ${c.phone || ""} ${c.rate_list_name || ""} ${c.rate_tier || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [b2bClients, dropdownSearch]);

  const filteredDropdownCc = useMemo(() => {
    const q = dropdownSearch.trim().toLowerCase();
    if (!q) return ccClients;
    return ccClients.filter((c) =>
      `${c.lab_name || ""} ${c.name || ""} ${c.phone || ""}`.toLowerCase().includes(q)
    );
  }, [ccClients, dropdownSearch]);

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              {partnerType === "COLLECTION_CENTER" ? <Store className="h-4.5 w-4.5" /> : <Briefcase className="h-4.5 w-4.5" />}
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
              {partnerType === "COLLECTION_CENTER" ? "Collection Centres & Sales" : "B2B Clients & Sales"}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {partnerType === "COLLECTION_CENTER"
              ? "Overview of registered collection centres, patient investigations, and MRP billing records."
              : "Overview of registered B2B partners, assigned rate tiers, and patient investigations."}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Unified Account & Partner Dropdown (All B2B Users & All Collection Centres) */}
          <div className="relative" ref={typeDropdownRef}>
            <button
              type="button"
              onClick={() => setIsTypeDropdownOpen((prev) => !prev)}
              className="inline-flex items-center justify-between gap-2 min-w-[200px] max-w-[290px] px-3.5 py-2 rounded-lg border border-border bg-background hover:bg-muted/60 text-foreground text-xs font-medium transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/30"
              aria-expanded={isTypeDropdownOpen}
            >
              <div className="flex items-center gap-2 min-w-0">
                {partnerType === "B2B" ? (
                  <Building2 className="h-4 w-4 text-primary shrink-0" />
                ) : (
                  <Store className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span className="truncate">
                  {selectedClient
                    ? selectedClient.lab_name || selectedClient.name
                    : partnerType === "B2B"
                    ? "All B2B Partners"
                    : "All Collection Centres"}
                </span>
              </div>
              <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform duration-150 ${isTypeDropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {isTypeDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover shadow-xl z-50 overflow-hidden">
                {/* Quick Filter Inside Dropdown */}
                <div className="p-2 border-b border-border bg-muted/20">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                    <input
                      type="text"
                      value={dropdownSearch}
                      onChange={(e) => setDropdownSearch(e.target.value)}
                      placeholder="Filter B2B or collection centres"
                      className="w-full h-8 pl-8 pr-7 rounded-md border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                    />
                    {dropdownSearch && (
                      <button
                        type="button"
                        onClick={() => setDropdownSearch("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto p-1.5 space-y-2">
                  {/* B2B Partners Group */}
                  <div>
                    <div className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground flex items-center justify-between">
                      <span>B2B Partners</span>
                      <span className="font-mono tabular-nums">{b2bClients.length}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectAccount("B2B", "")}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                        partnerType === "B2B" && selectedB2bId === ""
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-foreground hover:bg-muted font-medium"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span className="truncate">All B2B Partners ({b2bClients.length})</span>
                      </div>
                      {partnerType === "B2B" && selectedB2bId === "" && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                    </button>

                    {filteredDropdownB2b.map((c) => {
                      const isActive = partnerType === "B2B" && String(c.id) === String(selectedB2bId);
                      return (
                        <button
                          key={`b2b-${c.id}`}
                          type="button"
                          onClick={() => handleSelectAccount("B2B", String(c.id))}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer mt-0.5 ${
                            isActive
                              ? "bg-primary/10 text-primary font-semibold"
                              : "text-foreground hover:bg-muted font-medium"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{c.lab_name || c.name}</div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {c.name} · {c.rate_list_name || `Tier: ${c.rate_tier || "HIGH"}`}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                              {c.total_patients || 0} pts
                            </span>
                            {isActive && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-border/70" />

                  {/* Collection Centres Group */}
                  <div>
                    <div className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground flex items-center justify-between">
                      <span>Collection Centres</span>
                      <span className="font-mono tabular-nums">{ccClients.length}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectAccount("COLLECTION_CENTER", "")}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                        partnerType === "COLLECTION_CENTER" && selectedB2bId === ""
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold"
                          : "text-foreground hover:bg-muted font-medium"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Store className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">All Collection Centres ({ccClients.length})</span>
                      </div>
                      {partnerType === "COLLECTION_CENTER" && selectedB2bId === "" && (
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </button>

                    {filteredDropdownCc.map((c) => {
                      const isActive = partnerType === "COLLECTION_CENTER" && String(c.id) === String(selectedB2bId);
                      return (
                        <button
                          key={`cc-${c.id}`}
                          type="button"
                          onClick={() => handleSelectAccount("COLLECTION_CENTER", String(c.id))}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer mt-0.5 ${
                            isActive
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold"
                              : "text-foreground hover:bg-muted font-medium"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{c.lab_name || c.name}</div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {c.name} {c.phone ? `· ${c.phone}` : ""}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                              {c.total_patients || 0} pts
                            </span>
                            {isActive && <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchClients();
              fetchSales();
            }}
            disabled={isLoadingSales || isLoadingClients}
            className="gap-2 text-xs font-semibold rounded-xl"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingSales || isLoadingClients ? "animate-spin text-primary" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* ── B2B Mode Tabs: Clients & Live Sales vs Separate Monthly Closing ── */}
      {partnerType === "B2B" && (
        <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-border/80 bg-muted/40">
          <button
            type="button"
            onClick={() => setActiveViewMode("SALES")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeViewMode === "SALES"
                ? "bg-card text-foreground shadow-xs border border-border/60"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Clients &amp; Live Sales
          </button>
          <button
            type="button"
            onMouseEnter={() => {
              const now = new Date();
              const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
              const q = new URLSearchParams({ month: String(now.getMonth() + 1), year: String(now.getFullYear()), timezone: tz });
              if (selectedB2bId) q.set("b2b_user_id", selectedB2bId);
              fetchFromLaravel(`/b2b/closing-statement?${q.toString()}`).catch(() => {});
            }}
            onClick={() => setActiveViewMode("CLOSING")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeViewMode === "CLOSING"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Monthly Closing &amp; Payment History</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveViewMode("QUEUES")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeViewMode === "QUEUES"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Stock &amp; Clinical Queues</span>
          </button>
        </div>
      )}

      {partnerType === "B2B" && activeViewMode === "CLOSING" ? (
        <B2bMonthlyClosing initialPartnerId={selectedB2bId} />
      ) : partnerType === "B2B" && activeViewMode === "QUEUES" ? (
        <B2bAdminQueues />
      ) : (
        <>
      {/* ── KPI Summary Strip (Clean Clinical Hierarchy) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {selectedClient
              ? `${selectedClient.lab_name || selectedClient.name} Sales`
              : partnerType === "COLLECTION_CENTER"
                ? "Collection Centre Sales"
                : "Total B2B Sales"}{" "}
            ({period === "all" ? "All Time" : period === "today" ? "Today" : period === "this_month" ? "This Month" : "Custom"})
          </span>
          {isLoadingSales ? (
            <Skeleton className="h-7 w-28 rounded-md mt-2 mb-1" />
          ) : (
            <div className="text-xl sm:text-2xl font-semibold text-foreground font-mono tabular-nums mt-1.5">
              {formatCurrency(summary.total_sales)}
            </div>
          )}
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
            {selectedClient
              ? partnerType === "COLLECTION_CENTER" ? "Centre MRP rates realized" : `Tier: ${selectedClient.rate_tier || "HIGH"} applied`
              : partnerType === "COLLECTION_CENTER" ? "Centre MRP volume" : "Assigned B2B rates"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {selectedClient ? "Partner Patients" : "Total Patients"}
          </span>
          {isLoadingSales ? (
            <Skeleton className="h-7 w-16 rounded-md mt-2 mb-1" />
          ) : (
            <div className="text-xl sm:text-2xl font-semibold text-foreground font-mono tabular-nums mt-1.5">
              {summary.total_patients}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {selectedClient
              ? `Registered by ${selectedClient.lab_name || selectedClient.name}`
              : partnerType === "COLLECTION_CENTER" ? "Registered by centres" : "Registered by B2B clients"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">Total MRP</span>
          {isLoadingSales ? (
            <Skeleton className="h-7 w-24 rounded-md mt-2 mb-1" />
          ) : (
            <div className="text-xl sm:text-2xl font-semibold text-foreground font-mono tabular-nums mt-1.5">
              {formatCurrency(summary.total_mrp || 0)}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground mt-0.5">Catalog MRP value</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {partnerType === "COLLECTION_CENTER" ? "Active Centres" : "Active Partners"}
          </span>
          {isLoadingClients ? (
            <Skeleton className="h-7 w-14 rounded-md mt-2 mb-1" />
          ) : (
            <div className="text-xl sm:text-2xl font-semibold text-foreground font-mono tabular-nums mt-1.5">
              {clients.length}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground mt-0.5">Associated with laboratory</p>
        </div>
      </div>

      {/* ── Filters & Search Deck ── */}
      <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 flex-wrap">
          {/* Period Filter Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-muted-foreground mr-1 flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-primary" /> Period:
            </span>
            <Button
              variant={period === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => handlePeriodChange("all")}
              className="text-xs h-8 px-3"
            >
              All Time
            </Button>
            <Button
              variant={period === "today" ? "default" : "outline"}
              size="sm"
              onClick={() => handlePeriodChange("today")}
              className="text-xs h-8 px-3"
            >
              Today
            </Button>
            <Button
              variant={period === "this_month" ? "default" : "outline"}
              size="sm"
              onClick={() => handlePeriodChange("this_month")}
              className="text-xs h-8 px-3"
            >
              This Month
            </Button>
            <Button
              variant={period === "custom" ? "default" : "outline"}
              size="sm"
              onClick={() => handlePeriodChange("custom")}
              className="text-xs h-8 px-3"
            >
              Custom Range
            </Button>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder="Search patient, report ID, phone"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{ paddingLeft: "2.25rem", paddingRight: "2.25rem" }}
              className="h-9 text-xs rounded-lg"
            />
            {search && (
              <button
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Custom Date Range Pickers */}
        {period === "custom" && (
          <div className="flex items-center gap-3 pt-2 border-t border-border/60 flex-wrap text-xs">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground font-semibold">From:</span>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 text-xs w-36"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground font-semibold">To:</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 text-xs w-36"
              />
            </div>
            {(fromDate || toDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                  setPage(1);
                }}
                className="h-8 text-xs text-muted-foreground"
              >
                Clear Dates
              </Button>
            )}
          </div>
        )}
      </div>

      {/* ── Patient Investigations & Sales Table (Fixed Non-Scrolling Layout + Mobile Cards) ── */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/20">
          <div className="flex items-center gap-2 flex-wrap">
            <Users className="h-4 w-4 text-primary shrink-0" />
            <h3 className="font-semibold text-sm text-foreground">
              {partnerType === "COLLECTION_CENTER" ? "Collection Centre Investigations" : "B2B Patient Investigations"}
            </h3>
            {selectedClient && (
              <span className="text-xs bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-md font-medium">
                {selectedClient.lab_name || selectedClient.name}
              </span>
            )}
            <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-md font-mono tabular-nums">
              {pagination.total} records
            </span>
          </div>

          <div className="text-xs text-muted-foreground">
            {partnerType === "COLLECTION_CENTER"
              ? "Standard MRP rates per investigation"
              : "Rates calculated per partner rate tier"}
          </div>
        </div>

        {/* Fixed Desktop / Tablet Table (Zero horizontal scroll) */}
        <div className="hidden md:block w-full overflow-hidden">
          <table className="w-full table-fixed text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 font-medium text-muted-foreground text-xs">
                <th className="py-2.5 px-3 w-[18%]">Patient Name</th>
                <th className="py-2.5 px-3 w-[16%]">Report ID</th>
                <th className="py-2.5 px-3 w-[19%]">{partnerType === "COLLECTION_CENTER" ? "Collection Centre" : "B2B Partner"}</th>
                <th className="py-2.5 px-3 w-[18%]">Tests Ordered</th>
                <th className="py-2.5 px-3 w-[11%]">Date</th>
                <th className="py-2.5 px-3 text-right w-[9%]">{partnerType === "COLLECTION_CENTER" ? "MRP" : "B2B Rate"}</th>
                <th className="py-2.5 px-3 text-center w-[9%]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoadingSales ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-3 px-3"><Skeleton className="h-4 w-28 rounded" /></td>
                    <td className="py-3 px-3"><Skeleton className="h-4 w-24 rounded" /></td>
                    <td className="py-3 px-3"><Skeleton className="h-4 w-24 rounded" /></td>
                    <td className="py-3 px-3"><Skeleton className="h-4 w-28 rounded" /></td>
                    <td className="py-3 px-3"><Skeleton className="h-3.5 w-16 rounded" /></td>
                    <td className="py-3 px-3 text-right"><Skeleton className="h-4 w-14 rounded ml-auto" /></td>
                    <td className="py-3 px-3 text-center"><Skeleton className="h-7 w-16 rounded-md mx-auto" /></td>
                  </tr>
                ))
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <AlertCircle className="h-6 w-6 text-muted-foreground/60 mx-auto mb-2" />
                    <p className="font-medium text-foreground">
                      {partnerType === "COLLECTION_CENTER"
                        ? "No collection centre patient investigations found"
                        : "No B2B patient investigations found"}
                    </p>
                    <p className="text-[11px] mt-0.5">
                      {search
                        ? "Try adjusting your search criteria"
                        : partnerType === "COLLECTION_CENTER"
                          ? "When collection centres register patients, they will appear here."
                          : "When B2B clients register patients, they will appear here."}
                    </p>
                  </td>
                </tr>
              ) : (
                patients.map((p) => {
                  const reportId = p.report_custom_id || p.reports?.[0]?.custom_id || p.custom_id;
                  const testSummary = p.tests && p.tests.length > 0 ? p.tests.join(", ") : "Standard";
                  return (
                    <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                      {/* Patient Name */}
                      <td className="py-2.5 px-3 overflow-hidden">
                        <span className="font-semibold text-foreground text-xs block truncate" title={p.name}>
                          {p.name}
                        </span>
                      </td>

                      {/* Report ID */}
                      <td className="py-2.5 px-3 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => handleCopy(reportId)}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-foreground bg-muted/60 hover:bg-muted px-2 py-0.5 rounded-md border border-border text-[11px] max-w-full truncate cursor-pointer tabular-nums"
                          title={`Copy Report ID: ${reportId}`}
                        >
                          {copiedCode === reportId ? (
                            <Check className="h-3 w-3 text-emerald-600 shrink-0" />
                          ) : (
                            <Copy className="h-3 w-3 text-muted-foreground shrink-0" />
                          )}
                          <span className="truncate">{reportId}</span>
                        </button>
                      </td>

                      {/* B2B Partner / Collection Centre */}
                      <td className="py-2.5 px-3 overflow-hidden">
                        {p.b2b_user ? (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-medium text-foreground truncate" title={p.b2b_user.lab_name || p.b2b_user.name}>
                              {p.b2b_user.lab_name || p.b2b_user.name}
                            </span>
                            {partnerType === "B2B" && (
                              <span className="inline-block text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
                                {p.b2b_user.rate_tier || "HIGH"}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs truncate block">
                            {partnerType === "COLLECTION_CENTER" ? "Lab Branch" : "Direct"}
                          </span>
                        )}
                      </td>

                      {/* Tests */}
                      <td className="py-2.5 px-3 overflow-hidden">
                        <span className="text-foreground truncate block text-xs" title={testSummary}>
                          {testSummary}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-2.5 px-3 text-muted-foreground text-[11px] whitespace-nowrap truncate tabular-nums">
                        {formatDate(p.created_at)}
                      </td>

                      {/* Rate / MRP */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {partnerType === "COLLECTION_CENTER" ? (
                          <span className="font-semibold text-foreground font-mono text-xs tabular-nums">
                            ₹{Number((p as any).mrp_amount || (p as any).mrp || p.bill_amount || 0).toFixed(0)}
                          </span>
                        ) : (
                          <span className="font-semibold text-foreground font-mono text-xs tabular-nums">
                            ₹{Number(p.bill_amount || 0).toFixed(0)}
                          </span>
                        )}
                      </td>

                      {/* Action - View Bill */}
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenBillInvoice(p)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border bg-background hover:bg-muted text-foreground text-xs font-medium hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
                          title="View & Download Invoice"
                        >
                          <Receipt className="h-3 w-3 text-primary shrink-0" />
                          <span>Bill</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards View (< 768px) */}
        <div className="block md:hidden divide-y divide-border/60">
          {isLoadingSales ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="p-4 space-y-2.5">
                <Skeleton className="h-4 w-36 rounded" />
                <Skeleton className="h-3 w-48 rounded" />
                <Skeleton className="h-8 w-full rounded" />
              </div>
            ))
          ) : patients.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <AlertCircle className="h-6 w-6 mx-auto mb-2 opacity-60" />
              <p className="text-sm font-medium text-foreground">No investigations found</p>
            </div>
          ) : (
            patients.map((p) => {
              const reportId = p.report_custom_id || p.reports?.[0]?.custom_id || p.custom_id;
              const amount = partnerType === "COLLECTION_CENTER"
                ? Number((p as any).mrp_amount || (p as any).mrp || p.bill_amount || 0)
                : Number(p.bill_amount || 0);
              return (
                <div key={p.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">{p.name}</p>
                      <p className="text-xs font-mono text-primary font-medium truncate tabular-nums">{reportId}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold text-sm font-mono text-foreground tabular-nums">₹{amount.toFixed(0)}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">{formatDate(p.created_at)}</p>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {p.b2b_user ? (p.b2b_user.lab_name || p.b2b_user.name) : "Direct"} · {(p.tests || []).join(", ") || "Standard"}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenBillInvoice(p)}
                    className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background hover:bg-muted text-foreground text-xs font-medium cursor-pointer"
                  >
                    <Receipt className="h-3.5 w-3.5 text-primary" />
                    <span>View Bill</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* ── Pagination Deck ── */}
        {pagination.total > 0 && (
          <div className="p-3.5 px-4 bg-muted/20 border-t border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-muted-foreground">
              Showing{" "}
              <strong className="text-foreground">
                {(pagination.current_page - 1) * pagination.per_page + 1}
              </strong>{" "}
              to{" "}
              <strong className="text-foreground">
                {Math.min(pagination.current_page * pagination.per_page, pagination.total)}
              </strong>{" "}
              of <strong className="text-foreground">{pagination.total}</strong> B2B patients
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.current_page <= 1 || isLoadingSales}
                className="h-8 gap-1 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </Button>

              <span className="text-xs font-semibold px-2">
                Page {pagination.current_page} of {pagination.last_page}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(pagination.last_page, p + 1))}
                disabled={pagination.current_page >= pagination.last_page || isLoadingSales}
                className="h-8 gap-1 text-xs"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
        </>
      )}
      {/* ── High-End Printable Medical Invoice Modal ── */}
      <Dialog open={isInvoiceModalOpen} onOpenChange={setIsInvoiceModalOpen}>
        <DialogContent className="max-w-4xl w-[96vw] sm:w-full max-h-[92vh] overflow-hidden flex flex-col p-0 gap-0 rounded-2xl bg-card border border-border/80 shadow-2xl print:max-h-none print:max-w-none print:w-full print:border-none print:shadow-none print:rounded-none print:bg-white print:p-0 print:m-0">
          <DialogTitle className="sr-only">B2B Tax Invoice Preview</DialogTitle>

          {/* Modal Header */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between px-4 sm:px-7 py-3 sm:py-4 border-b border-border/80 bg-card shrink-0 gap-3 print:hidden">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Receipt className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-foreground truncate">
                    B2B Tax Invoice Preview
                  </h3>
                  <span className="font-mono bg-primary/15 text-primary text-[11px] font-bold px-2 py-0.5 rounded uppercase">
                    {selectedPatientForInvoice?.bill?.custom_id || selectedPatientForInvoice?.bill_custom_id || `INV-${selectedPatientForInvoice?.custom_id}`}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
                  Patient: <strong className="text-foreground">{selectedPatientForInvoice?.name}</strong> · PID: <span className="font-mono">{selectedPatientForInvoice?.custom_id}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 mr-0 sm:mr-6 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleSendWhatsAppInvoice}
                disabled={isSendingWhatsApp}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Send Invoice PDF directly to Patient on WhatsApp"
              >
                {isSendingWhatsApp ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <MessageSquare className="h-3.5 w-3.5" />
                )}
                <span>{isSendingWhatsApp ? "Sending..." : "Send on WhatsApp"}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadInvoicePdf}
                disabled={isDownloadingPdf}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Download pristine high-resolution vector PDF"
              >
                {isDownloadingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>{isDownloadingPdf ? "Downloading..." : "Download PDF"}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintWindow}
                className="bg-card hover:bg-muted text-foreground border border-border/80 font-bold text-xs px-3.5 py-2 rounded-xl flex items-center justify-center gap-1.5 shadow-xs hover:-translate-y-px transition-all cursor-pointer"
                title="Open browser print dialog"
              >
                <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Printable Invoice Sheet Body */}
          <div className="flex-1 overflow-auto sheet-pan-canvas p-2 sm:p-8 bg-zinc-100 dark:bg-zinc-900/60 flex justify-center custom-scrollbar print:p-0 print:m-0 print:bg-white print:overflow-visible">
            {invoiceData && (
              <div ref={invoicePrintRef} className="shadow-2xl ring-1 ring-border rounded-lg shrink-0 bg-white max-w-full print:shadow-none print:ring-0 print:border-none print:p-0 print:m-0 print:w-full">
                <InvoiceSheet
                  settings={billSettings}
                  invoice={invoiceData}
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
