"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ArrowDownLeft from "@icons-d2/react/icons/arrow-left-down-linear";
import ArrowUpRight from "@icons-d2/react/icons/arrow-right-up-linear";
import Building2 from "@icons-d2/react/icons/buildings-2-linear";
import Calendar from "@icons-d2/react/icons/calendar-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import Download from "@icons-d2/react/icons/download-linear";
import FileSpreadsheet from "@icons-d2/react/icons/file-spreadsheet-linear";
import IndianRupee from "@icons-d2/react/vadivam/icons/indian-rupee";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import Receipt from "@icons-d2/react/vadivam/icons/receipt-indian-rupee";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import Search from "@icons-d2/react/icons/magnifier-linear";
import TrendingUp from "@icons-d2/react/vadivam/icons/trending-up";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import Wallet from "@icons-d2/react/icons/wallet-linear";
import X from "@icons-d2/react/icons/close-linear";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { printInvoiceElement } from "@/lib/print-invoice";
import {
  buildB2bClosingCsv,
  formatInrAmount,
  type B2bClosingPatientRow,
  type B2bClosingStatementResponse,
} from "@/lib/b2b-closing-export";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

export interface B2bMonthlyClosingProps {
  initialPartnerId?: string;
}

export function B2bMonthlyClosing({ initialPartnerId = "" }: B2bMonthlyClosingProps) {
  const toast = useToast();
  const printableRef = useRef<HTMLDivElement>(null);
  const requestSeqRef = useRef(0);

  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    setCurrentUser(getStoredUser());
  }, []);
  const userRole = String(currentUser?.role || "").toUpperCase().trim();
  const isB2bRole = userRole === "B2B";

  const now = new Date();
  const [periodMode, setPeriodMode] = useState<"monthly" | "custom">("monthly");
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [fromDate, setFromDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [toDate, setToDate] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(initialPartnerId);
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [activeSubTab, setActiveSubTab] = useState<"patients" | "wallet">("patients");
  const [expandedPatients, setExpandedPatients] = useState<Record<string, boolean>>({});

  const [statement, setStatement] = useState<B2bClosingStatementResponse | null>(null);
  const [labInfo, setLabInfo] = useState<any>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("lis_cached_lab");
        if (cached) return JSON.parse(cached);
      } catch {}
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Admin inline settlement panel state
  const [showSettlementForm, setShowSettlementForm] = useState<boolean>(false);
  const [settleType, setSettleType] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [settleAmount, setSettleAmount] = useState<string>("");
  const [settleMethod, setSettleMethod] = useState<string>("BANK_TRANSFER");
  const [settleRef, setSettleRef] = useState<string>("");
  const [settleNotes, setSettleNotes] = useState<string>("");
  const [isSettling, setIsSettling] = useState<boolean>(false);

  useEffect(() => {
    if (initialPartnerId && !isB2bRole) {
      setSelectedPartnerId(initialPartnerId);
    }
  }, [initialPartnerId, isB2bRole]);

  // Debounce search by 350ms to prevent flooding server on fast typing
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!labInfo) {
      fetchFromLaravel("/lab?compact=1", { cacheTtlMs: 300000 })
        .then((res) => {
          if (res) setLabInfo(res);
        })
        .catch(() => {});
    }
  }, [labInfo]);

  const availableYears = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 3, y - 2, y - 1, y, y + 1];
  }, []);

  const closingCacheKey = useMemo(() => {
    const roleScope = isB2bRole ? `b2b_${currentUser?.id || "self"}` : `adm_${selectedPartnerId || "first"}`;
    const periodKey = periodMode === "custom" ? `${fromDate}_${toDate}` : `${year}_${month}`;
    return `lis_b2b_closing_${roleScope}_${periodKey}_${debouncedSearch || "all"}`;
  }, [isB2bRole, currentUser?.id, selectedPartnerId, periodMode, fromDate, toDate, year, month, debouncedSearch]);

  // Hydrate cached closing snapshot immediately (<5ms) when switching tabs/periods
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const cached = sessionStorage.getItem(closingCacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.status === "success") {
          setStatement(parsed);
          setLoading(false);
        }
      }
    } catch {}
  }, [closingCacheKey]);

  const fetchStatement = useCallback(async (forceRefresh = false) => {
    const seq = ++requestSeqRef.current;
    const hasWarm = typeof window !== "undefined" && Boolean(sessionStorage.getItem(closingCacheKey));
    if (!hasWarm && !statement) {
      setLoading(true);
    } else {
      setIsRefreshing(true);
    }
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
      const params = new URLSearchParams({ timezone: tz });
      if (periodMode === "custom" && fromDate && toDate) {
        params.set("from_date", fromDate);
        params.set("to_date", toDate);
      } else {
        params.set("month", String(month));
        params.set("year", String(year));
      }
      if (!isB2bRole && selectedPartnerId) {
        params.set("b2b_user_id", selectedPartnerId);
      }
      if (debouncedSearch) {
        params.set("search", debouncedSearch);
      }

      const res = await fetchFromLaravel(`/b2b/closing-statement?${params.toString()}`, {
        skipCache: forceRefresh,
        timeoutMs: 25000,
      });

      if (seq !== requestSeqRef.current) return;

      if (res && res.status === "success") {
        setStatement(res);
        try {
          sessionStorage.setItem(closingCacheKey, JSON.stringify(res));
        } catch {}
        if (!isB2bRole && !selectedPartnerId && res.partner?.id) {
          setSelectedPartnerId(String(res.partner.id));
        }
      } else {
        toast.error("Failed to load", res?.message || "Could not load B2B monthly closing statement.");
      }
    } catch (err: any) {
      if (seq !== requestSeqRef.current) return;
      toast.error("Error", err?.message || "Failed to fetch closing statement.");
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [closingCacheKey, periodMode, month, year, fromDate, toDate, isB2bRole, selectedPartnerId, debouncedSearch, toast]);

  useEffect(() => {
    fetchStatement(false);
  }, [fetchStatement]);

  const togglePatientHistory = (id: string) => {
    setExpandedPatients((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDownloadCsv = () => {
    if (!statement || !statement.partner) {
      toast.warning("No Data", "Select a B2B partner with closing records to export.");
      return;
    }
    const csv = buildB2bClosingCsv(statement);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = `${statement.partner.name}_${statement.period.label}`.replace(/[^a-zA-Z0-9]+/g, "_");
    link.href = url;
    link.download = `B2B_Closing_${slug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintClosing = () => {
    if (!statement || !statement.partner) {
      toast.warning("No Data", "Load a B2B partner closing statement before printing.");
      return;
    }
    const title = `B2B Monthly Closing - ${statement.partner.name} (${statement.period.label})`;
    printInvoiceElement(printableRef.current, title);
  };

  const handleRecordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isB2bRole || !statement?.partner?.id) return;
    const amt = Number(settleAmount);
    if (!amt || amt < 1) {
      toast.error("Invalid Amount", "Enter a valid settlement amount (minimum ₹1).");
      return;
    }

    setIsSettling(true);
    try {
      const res = await fetchFromLaravel("/b2b/wallet/manual-adjustment", {
        method: "POST",
        body: JSON.stringify({
          b2b_user_id: statement.partner.id,
          amount: amt,
          type: settleType,
          payment_method: settleMethod,
          reference_id: settleRef.trim() || undefined,
          notes: settleNotes.trim() || `Closing Settlement (${statement.period.label})`,
        }),
      });
      if (res && res.status === "success") {
        toast.success("Settlement Recorded", res.message || "Closing balance updated.");
        setSettleAmount("");
        setSettleRef("");
        setSettleNotes("");
        setShowSettlementForm(false);
        fetchStatement(true);
      } else {
        toast.error("Settlement Failed", res?.error || res?.message || "Could not record closing adjustment.");
      }
    } catch (err: any) {
      toast.error("Settlement Failed", err?.message || "Network error recording settlement.");
    } finally {
      setIsSettling(false);
    }
  };

  const sum = statement?.closing_summary;
  const partner = statement?.partner;
  const partnersList = statement?.partners || [];
  const patients = statement?.patients || [];
  const walletTxns = statement?.wallet_transactions || [];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* ── Filter & Action Toolbar ── */}
      <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-end gap-3 flex-1">
            {/* Admin Partner Dropdown */}
            {!isB2bRole && (
              <div className="space-y-1 min-w-[220px]">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-primary" />
                  <span>B2B Partner</span>
                </label>
                <select
                  value={selectedPartnerId}
                  onChange={(e) => setSelectedPartnerId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs font-semibold text-foreground focus:border-primary outline-none"
                >
                  {partnersList.length === 0 ? (
                    <option value="">No B2B Partners Found</option>
                  ) : (
                    partnersList.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} ({p.rate_list_name || p.rate_tier || "HIGH"})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            {/* Period Mode Toggle */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3 text-primary" />
                <span>Closing Period</span>
              </label>
              <div className="inline-flex h-10 p-1 rounded-xl border border-border bg-muted/40">
                <button
                  type="button"
                  onClick={() => setPeriodMode("monthly")}
                  className={`px-3 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    periodMode === "monthly" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Month-Wise
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodMode("custom")}
                  className={`px-3 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    periodMode === "custom" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Custom Range
                </button>
              </div>
            </div>

            {periodMode === "monthly" ? (
              <>
                <div className="space-y-1 min-w-[130px]">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Month</label>
                  <select
                    value={month}
                    onChange={(e) => setMonth(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs font-semibold text-foreground focus:border-primary outline-none"
                  >
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1 min-w-[100px]">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Year</label>
                  <select
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs font-semibold text-foreground focus:border-primary outline-none"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">From</label>
                  <Input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="h-10 text-xs font-mono rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">To</label>
                  <Input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="h-10 text-xs font-mono rounded-xl"
                  />
                </div>
              </>
            )}

            {/* Search */}
            <div className="space-y-1 flex-1 min-w-[200px]">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Search Patient / Bill</label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Name, PID, Phone, Barcode, Test..."
                  className="h-10 pl-8 text-xs rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchStatement(true)}
              disabled={loading || isRefreshing}
              className="h-10 rounded-xl text-xs font-bold gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading || isRefreshing ? "animate-spin text-primary" : ""}`} />
              <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadCsv}
              disabled={!partner || loading}
              className="h-10 rounded-xl text-xs font-bold gap-1.5"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Export CSV</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrintClosing}
              disabled={!partner || loading}
              className="h-10 rounded-xl text-xs font-bold gap-1.5"
            >
              <Printer className="h-3.5 w-3.5 text-primary" />
              <span>Print / PDF</span>
            </Button>

            {!isB2bRole && partner && (
              <Button
                type="button"
                size="sm"
                onClick={() => setShowSettlementForm((v) => !v)}
                className="h-10 rounded-lg text-xs font-bold gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Record Payment</span>
              </Button>
            )}
          </div>
        </div>

        {/* Admin Inline Settlement Panel */}
        {!isB2bRole && showSettlementForm && partner && (
          <form
            onSubmit={handleRecordSettlement}
            className="pt-3 border-t border-border/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end bg-muted/20 p-3 rounded-xl"
          >
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase text-muted-foreground">Adjustment Type</label>
              <select
                value={settleType}
                onChange={(e) => setSettleType(e.target.value as "CREDIT" | "DEBIT")}
                className="w-full h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold"
              >
                <option value="CREDIT">Payment Received (+ Credit)</option>
                <option value="DEBIT">Manual Charge (- Debit)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase text-muted-foreground">Amount (₹)</label>
              <Input
                type="number"
                min="1"
                step="0.01"
                required
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase text-muted-foreground">Mode</label>
              <select
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold"
              >
                <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
                <option value="MANUAL_ADJUSTMENT">Manual Adjustment</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase text-muted-foreground">UTR / Ref #</label>
              <Input
                value={settleRef}
                onChange={(e) => setSettleRef(e.target.value)}
                placeholder="Optional reference"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase text-muted-foreground">Remarks</label>
              <Input
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                placeholder={`Closing (${statement?.period?.label || ""})`}
                className="h-9 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" disabled={isSettling} className="h-9 flex-1 text-xs font-bold rounded-lg">
                {isSettling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save Entry"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowSettlementForm(false)}
                className="h-9 px-2 rounded-lg"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* ── Partner Header Banner ── */}
      {partner && (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0 font-bold">
              {partner.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="text-sm font-bold text-foreground flex flex-wrap items-center gap-2">
                <span>{partner.name}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary uppercase">
                  {partner.rate_list_name || `Tier: ${partner.rate_tier || "HIGH"}`}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                Closing Period: <strong className="text-foreground">{statement?.period?.label}</strong>
                {partner.phone ? ` · ${partner.phone}` : ""}
                {partner.email ? ` · ${partner.email}` : ""}
              </div>
            </div>
          </div>
          <div className="text-xs sm:text-right">
            <div className="text-muted-foreground">Current Live Wallet Balance</div>
            <div className={`font-mono text-base font-extrabold ${partner.wallet_balance < 0 ? "text-rose-600" : "text-emerald-600 dark:text-emerald-400"}`}>
              {formatInrAmount(partner.wallet_balance)}
            </div>
          </div>
        </div>
      )}

      {/* ── KPI Summary Grid (5 Focused Cards) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Patients</div>
          <div className="font-mono text-lg font-extrabold text-foreground mt-1">
            {loading ? "—" : (sum?.total_patients || 0)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {sum?.total_tests || 0} investigations
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Month B2B Sales</div>
          <div className="font-mono text-lg font-extrabold text-primary mt-1">
            {loading ? "—" : formatInrAmount(sum?.total_b2b_sales)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            MRP {formatInrAmount(sum?.total_mrp_sales)}
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Payments & Credits</div>
          <div className="font-mono text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {loading ? "—" : formatInrAmount(sum?.total_payments_received)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            Wallet {formatInrAmount(sum?.wallet_credits)} · Bill {formatInrAmount(sum?.direct_bill_payments)}
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Patient Paid / Due</div>
          <div className="font-mono text-lg font-extrabold text-foreground mt-1">
            {loading ? "—" : formatInrAmount(sum?.total_patient_paid)}
          </div>
          <div className={`text-[11px] font-semibold mt-0.5 ${(sum?.total_patient_due || 0) > 0 ? "text-rose-600" : "text-emerald-600"}`}>
            Pending Due: {formatInrAmount(sum?.total_patient_due)}
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Closing Wallet</div>
          <div className={`font-mono text-lg font-extrabold mt-1 ${(sum?.closing_wallet_balance || 0) < 0 ? "text-rose-600" : "text-foreground"}`}>
            {loading ? "—" : formatInrAmount(sum?.closing_wallet_balance)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            Debits {formatInrAmount(sum?.wallet_debits)} · Refunds {formatInrAmount(sum?.wallet_refunds)}
          </div>
        </div>
      </div>

      {/* ── Sub-Tabs: Patient History vs Wallet Passbook ── */}
      <div className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
        <div className="px-4 pt-3 border-b border-border/70 flex flex-wrap items-center justify-between gap-2 bg-muted/20">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSubTab("patients")}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "patients"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Patient Sales &amp; Payment History ({patients.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("wallet")}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "wallet"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Wallet &amp; Closing Passbook ({walletTxns.length})</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>Loading B2B closing statement...</span>
          </div>
        ) : activeSubTab === "patients" ? (
          patients.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No patient bookings found for this B2B partner in the selected period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/40 border-b border-border/70 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="py-3 px-4 font-bold">Patient &amp; Date</th>
                    <th className="py-3 px-4 font-bold">Tests</th>
                    <th className="py-3 px-4 font-bold text-right">MRP</th>
                    <th className="py-3 px-4 font-bold text-right">B2B Payable</th>
                    <th className="py-3 px-4 font-bold text-right">Paid</th>
                    <th className="py-3 px-4 font-bold text-right">Due</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold">Payment History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {patients.map((pat: B2bClosingPatientRow) => {
                    const isExpanded = Boolean(expandedPatients[pat.id]);
                    const historyCount = pat.payment_history?.length || 0;
                    return (
                      <React.Fragment key={pat.id}>
                        <tr className="hover:bg-muted/25 transition-colors">
                          <td className="py-3 px-4 align-top">
                            <div className="font-bold text-foreground">{pat.name}</div>
                            <div className="text-[11px] text-muted-foreground font-mono">
                              {pat.custom_id}
                              {pat.bill_custom_id ? ` · ${pat.bill_custom_id}` : ""}
                            </div>
                            <div className="text-[11px] text-muted-foreground">{pat.date_formatted || pat.created_at}</div>
                          </td>
                          <td className="py-3 px-4 align-top max-w-[240px]">
                            <div className="text-foreground font-medium line-clamp-2" title={pat.tests.join(", ")}>
                              {pat.tests.length > 0 ? pat.tests.join(", ") : "—"}
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">{pat.tests_count} test(s)</div>
                          </td>
                          <td className="py-3 px-4 align-top text-right font-mono text-muted-foreground">
                            {formatInrAmount(pat.mrp_amount)}
                          </td>
                          <td className="py-3 px-4 align-top text-right font-mono font-bold text-foreground">
                            {formatInrAmount(pat.b2b_amount)}
                          </td>
                          <td className="py-3 px-4 align-top text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatInrAmount(pat.paid_amount)}
                          </td>
                          <td className={`py-3 px-4 align-top text-right font-mono font-semibold ${pat.due_amount > 0 ? "text-rose-600" : "text-muted-foreground"}`}>
                            {formatInrAmount(pat.due_amount)}
                          </td>
                          <td className="py-3 px-4 align-top">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${pat.payment_status === "PAID"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : pat.payment_status === "PARTIAL"
                                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                    : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {pat.payment_status}
                            </span>
                          </td>
                          <td className="py-3 px-4 align-top">
                            {historyCount === 0 ? (
                              <span className="text-[11px] text-muted-foreground italic">No payment logs</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => togglePatientHistory(pat.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-background hover:bg-muted text-[11px] font-semibold cursor-pointer"
                              >
                                {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                <span>{historyCount} entry(ies)</span>
                              </button>
                            )}
                          </td>
                        </tr>
                        {isExpanded && historyCount > 0 && (
                          <tr className="bg-muted/20">
                            <td colSpan={8} className="px-6 py-3">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                                Patient Payment History ({pat.name})
                              </div>
                              <div className="space-y-1.5">
                                {pat.payment_history.map((ev, idx) => (
                                  <div
                                    key={`${pat.id}-ev-${idx}`}
                                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/60 bg-card text-xs"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-primary/10 text-primary">
                                        {ev.method}
                                      </span>
                                      <span className="font-mono text-[11px] text-muted-foreground">{ev.transaction_id}</span>
                                      <span className="text-foreground">{ev.description}</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="text-[11px] text-muted-foreground">{ev.date_formatted || ev.created_at}</span>
                                      <span className={`font-mono font-bold ${ev.type === "REFUND" ? "text-emerald-600" : "text-foreground"}`}>
                                        {ev.type === "REFUND" ? "+" : ""}{formatInrAmount(ev.amount)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : walletTxns.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            No wallet recharges or settlement transactions found for the selected period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/40 border-b border-border/70 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-4 font-bold">Transaction ID</th>
                  <th className="py-3 px-4 font-bold">Type</th>
                  <th className="py-3 px-4 font-bold">Mode</th>
                  <th className="py-3 px-4 font-bold">Description</th>
                  <th className="py-3 px-4 font-bold text-right">Amount</th>
                  <th className="py-3 px-4 font-bold text-right">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {walletTxns.map((txn) => {
                  const isCredit = txn.type === "CREDIT";
                  return (
                    <tr key={txn.id} className="hover:bg-muted/25">
                      <td className="py-2.5 px-4 text-muted-foreground whitespace-nowrap">{txn.date_formatted || txn.created_at}</td>
                      <td className="py-2.5 px-4 font-mono text-[11px]">{txn.transaction_id}</td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${isCredit ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {isCredit ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                          {txn.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-semibold">{txn.payment_method || "WALLET"}</td>
                      <td className="py-2.5 px-4">{txn.description || "—"}</td>
                      <td className={`py-2.5 px-4 text-right font-mono font-bold ${isCredit ? "text-emerald-600" : "text-rose-600"}`}>
                        {isCredit ? "+" : "-"}{formatInrAmount(txn.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono">
                        {txn.balance_after !== null && txn.balance_after !== undefined ? formatInrAmount(txn.balance_after) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Off-screen Print-Ready A4 Statement (Monthly B2B Sales + Patients Only) ── */}
      <div className="hidden">
        <div ref={printableRef} className="p-8 bg-white text-black text-xs font-sans">
          <div className="border-b-2 border-zinc-800 pb-3 mb-4 flex justify-between items-start">
            <div>
              <h1 className="text-lg font-bold uppercase">{labInfo?.name || "OnePath Pathology Laboratory"}</h1>
              {labInfo?.address && <p className="text-[11px] text-zinc-600">{labInfo.address}</p>}
              {(labInfo?.phone || labInfo?.email) && (
                <p className="text-[11px] text-zinc-600">
                  {[labInfo?.phone, labInfo?.email].filter(Boolean).join(" | ")}
                </p>
              )}
            </div>
            <div className="text-right">
              <div className="text-sm font-bold uppercase">Monthly B2B Sales Statement</div>
              <div className="text-[11px] text-zinc-700">Period: {statement?.period?.label}</div>
              <div className="text-[11px] text-zinc-500">Generated: {new Date().toLocaleDateString("en-IN")}</div>
            </div>
          </div>

          <div className="mb-4 p-3 border border-zinc-300 rounded bg-zinc-50 flex justify-between items-center">
            <div>
              <div className="font-bold text-sm">B2B Partner: {partner?.name}</div>
              <div className="text-[11px] text-zinc-600">
                {partner?.phone ? `Phone: ${partner.phone}` : ""}
                {partner?.email ? `${partner?.phone ? " | " : ""}${partner.email}` : ""}
              </div>
            </div>
            <div className="text-right">
              <div>Total Patients: <strong>{sum?.total_patients || 0}</strong></div>
              <div>Monthly B2B Sales: <strong>{formatInrAmount(sum?.total_b2b_sales)}</strong></div>
            </div>
          </div>

          <h2 className="font-bold uppercase text-xs mb-2">Monthly B2B Patient Sales &amp; Payment History</h2>
          <table className="w-full border-collapse border border-zinc-300 text-[10px]">
            <thead>
              <tr className="bg-zinc-100">
                <th className="border border-zinc-300 p-1 text-left">#</th>
                <th className="border border-zinc-300 p-1 text-left">Date</th>
                <th className="border border-zinc-300 p-1 text-left">Patient</th>
                <th className="border border-zinc-300 p-1 text-left">Tests</th>
                <th className="border border-zinc-300 p-1 text-right">B2B Sales</th>
                <th className="border border-zinc-300 p-1 text-right">Paid</th>
                <th className="border border-zinc-300 p-1 text-right">Due</th>
                <th className="border border-zinc-300 p-1 text-left">Payment History</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((pat, i) => (
                <tr key={`print-${pat.id}`}>
                  <td className="border border-zinc-300 p-1">{i + 1}</td>
                  <td className="border border-zinc-300 p-1">{pat.date_formatted || pat.created_at}</td>
                  <td className="border border-zinc-300 p-1">
                    <strong>{pat.name}</strong> ({pat.custom_id})
                  </td>
                  <td className="border border-zinc-300 p-1">{pat.tests.join(", ")}</td>
                  <td className="border border-zinc-300 p-1 text-right font-semibold">{formatInrAmount(pat.b2b_amount)}</td>
                  <td className="border border-zinc-300 p-1 text-right">{formatInrAmount(pat.paid_amount)}</td>
                  <td className="border border-zinc-300 p-1 text-right">{formatInrAmount(pat.due_amount)}</td>
                  <td className="border border-zinc-300 p-1">
                    {pat.payment_history.length === 0
                      ? pat.payment_status
                      : pat.payment_history.map((h) => `${h.method} ₹${h.amount.toFixed(2)} (${h.transaction_id})`).join("; ")}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-zinc-100 font-bold">
                <td className="border border-zinc-300 p-1.5" colSpan={4}>
                  TOTAL ({patients.length} Patient{patients.length === 1 ? "" : "s"})
                </td>
                <td className="border border-zinc-300 p-1.5 text-right">{formatInrAmount(sum?.total_b2b_sales)}</td>
                <td className="border border-zinc-300 p-1.5 text-right">{formatInrAmount(sum?.total_patient_paid)}</td>
                <td className="border border-zinc-300 p-1.5 text-right">{formatInrAmount(sum?.total_patient_due)}</td>
                <td className="border border-zinc-300 p-1.5"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
