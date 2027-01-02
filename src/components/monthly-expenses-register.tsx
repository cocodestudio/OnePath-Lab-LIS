"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Eye from "@icons-d2/react/icons/eye-linear";
import Download from "@icons-d2/react/icons/download-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import Building2 from "@icons-d2/react/icons/buildings-2-linear";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import MapPin from "@icons-d2/react/icons/map-point-linear";
import Calendar from "@icons-d2/react/icons/calendar-linear";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import { printInvoiceElement } from "@/lib/print-invoice";
import {
  normalizeMonthlyBusinessRows,
  computeMonthlyBusinessSummary,
  buildMonthlyBusinessCsv,
} from "@/lib/monthly-business-report";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

export interface MonthlyExpensesRegisterProps {
  initialMonth?: number;
  initialYear?: number;
}

export function MonthlyExpensesRegister({
  initialMonth,
  initialYear,
}: MonthlyExpensesRegisterProps) {
  const toast = useToast();
  const printableRef = useRef<HTMLDivElement>(null);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth || currentMonth);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear || currentYear);
  const [selectedScope, setSelectedScope] = useState<string>("main_lab");
  const [collectionCenters, setCollectionCenters] = useState<any[]>([]);
  const [data, setData] = useState<any>(null);
  const [labInfo, setLabInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const requestIdRef = useRef(0);

  // User & Role detection (Hydrated safely after mount)
  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    const u = getStoredUser();
    if (u) setCurrentUser(u);
  }, []);
  const userRole = String(currentUser?.role || "").toUpperCase();
  const isCollectionCenter = userRole === "COLLECTION_CENTER" || userRole === "COLLECTION_CENTRE";

  // Fetch active collection centres for admin dropdown
  useEffect(() => {
    fetchFromLaravel("/collection-centers")
      .then((res) => {
        if (Array.isArray(res)) {
          const active = res.filter((c: any) => {
            const role = String(c.role || "").toUpperCase();
            const status = String(c.status || "").toLowerCase();
            return (
              (role === "COLLECTION_CENTER" || role === "COLLECTION_CENTRE") &&
              status !== "inactive" &&
              status !== "suspended"
            );
          });
          setCollectionCenters(active);
        }
      })
      .catch((err) => console.warn("Could not fetch collection centers for monthly report:", err));
  }, []);

  const selectedCenterObj = useMemo(() => {
    if (selectedScope === "main_lab") return null;
    const id = selectedScope.startsWith("cc_") ? selectedScope.slice(3) : selectedScope;
    return collectionCenters.find((c) => String(c.id) === String(id)) || null;
  }, [selectedScope, collectionCenters]);

  // Available year list: current year ± 3 years
  const availableYears = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear - 3; y <= currentYear + 2; y++) {
      list.push(y);
    }
    return list;
  }, [currentYear]);

  // Load monthly register from backend
  const fetchRegister = async (m = selectedMonth, y = selectedYear, sc = selectedScope) => {
    const reqId = ++requestIdRef.current;
    try {
      setLoading(true);
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
      const res = await fetchFromLaravel(
        `/finance/monthly-expenses?year=${y}&month=${m}&scope=${encodeURIComponent(sc)}&timezone=${encodeURIComponent(tz)}`,
        { skipCache: true, timeoutMs: 25000 }
      );

      if (reqId !== requestIdRef.current) return;

      if (res && (res.status === "success" || Array.isArray(res.rows))) {
        setData(res);
        setHasFetched(true);
      } else {
        toast.error("Failed to load", res?.message || "Could not fetch monthly expenses.");
      }
    } catch (err: any) {
      if (reqId !== requestIdRef.current) return;
      console.error("Error fetching monthly expenses register:", err);
      toast.error("Error", "Failed to retrieve monthly financial register from server.");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchRegister(selectedMonth, selectedYear, selectedScope);
    fetchFromLaravel("/lab?compact=1", { cacheTtlMs: 300000 }).then((res) => {
      if (res) setLabInfo(res);
    }).catch(() => {});
  }, []);

  const handleMonthChange = (val: number) => {
    setSelectedMonth(val);
    fetchRegister(val, selectedYear, selectedScope);
  };

  const handleYearChange = (val: number) => {
    setSelectedYear(val);
    fetchRegister(selectedMonth, val, selectedScope);
  };

  const handleScopeChange = (val: string) => {
    setSelectedScope(val);
    fetchRegister(selectedMonth, selectedYear, val);
  };

  const handleShowClick = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRegister(selectedMonth, selectedYear, selectedScope);
  };

  // Normalize daily rows separating same-day billed sales vs prior-day back-dues collected
  const salesRows = useMemo(() => {
    return normalizeMonthlyBusinessRows(data?.rows);
  }, [data]);

  const reportSummary = useMemo(() => {
    return computeMonthlyBusinessSummary(salesRows, data?.summary);
  }, [data, salesRows]);

  // Format currency in Indian numbering system
  const formatINR = (val: number | undefined | null) => {
    const num = Number(val || 0);
    return "₹" + num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Clean CSV Export
  const handleDownloadCSV = () => {
    if (salesRows.length === 0) {
      toast.warning("No Data", "No monthly sales data available to export.");
      return;
    }

    const periodLabel = `${data?.month_name || selectedMonthName} ${data?.year || selectedYear}`;
    const csvContent = buildMonthlyBusinessCsv(salesRows, reportSummary, periodLabel);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const scopeSuffix = selectedScope === "main_lab" ? "MainLab" : (selectedCenterObj?.name ? selectedCenterObj.name.replace(/[^a-zA-Z0-9]/g, "_") : selectedScope);
    link.setAttribute("download", `Monthly_Business_${scopeSuffix}_${data.month_name || selectedMonth}_${data.year || selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("CSV Downloaded", "Monthly register exported successfully.");
  };

  // Isolated print of only the statement and table
  const handlePrint = () => {
    if (printableRef.current) {
      const scopeSuffix = selectedScope === "main_lab" ? "MainLab" : (selectedCenterObj?.name ? selectedCenterObj.name.replace(/[^a-zA-Z0-9]/g, "_") : selectedScope);
      printInvoiceElement(
        printableRef.current,
        `Monthly_Business_${scopeSuffix}_${data?.month_name || selectedMonth}_${data?.year || selectedYear}`
      );
    } else {
      window.print();
    }
  };

  const selectedMonthName = MONTHS.find((m) => m.value === selectedMonth)?.label || "Selected Month";

  return (
    <div className="space-y-4 animate-fade-in text-foreground">
      {/* ── Collection Centre Scoping Pill (If logged in as CC) ── */}
      {isCollectionCenter && (
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
          <Building2 className="w-4 h-4 shrink-0" />
          <span>Collection Centre Business: <strong className="font-bold">{currentUser?.name || "Your Centre"}</strong></span>
        </div>
      )}

      {/* ── Compact Month, Year & Scope Selector Toolbar ── */}
      <div className="bg-card border border-border/80 rounded-xl p-3 sm:p-4 shadow-xs">
        <form onSubmit={handleShowClick} className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Left: Month, Year, and Center Scope Selectors */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
              {/* Month Dropdown */}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap shrink-0">Month:</span>
                <select
                  value={selectedMonth}
                  onChange={(e) => handleMonthChange(Number(e.target.value))}
                  className="w-full sm:w-auto h-9 px-2 sm:px-3 rounded-lg border border-border bg-background text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer shadow-2xs min-w-0"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year Dropdown */}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap shrink-0">Year:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => handleYearChange(Number(e.target.value))}
                  className="w-full sm:w-auto h-9 px-2 sm:px-3 rounded-lg border border-border bg-background text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer shadow-2xs min-w-0"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Scope / Collection Center Selector (Admin & Staff) */}
            {!isCollectionCenter && (
              <div className="flex items-center gap-1.5 w-full sm:w-[220px]">
                <Select value={selectedScope} onValueChange={handleScopeChange}>
                  <SelectTrigger
                    className={`h-9 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer select-none w-full ${
                      selectedScope === "main_lab"
                        ? "bg-primary/10 hover:bg-primary/15 text-primary border-primary/30"
                        : "bg-primary/10 hover:bg-primary/15 text-primary border-primary/30"
                    }`}
                    aria-label="Select Scope: Main Lab or Collection Centre"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      {selectedScope === "main_lab" ? (
                        <FlaskConical className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {selectedScope === "main_lab"
                          ? "Main Lab (In-House)"
                          : selectedCenterObj
                          ? (selectedCenterObj.name || selectedCenterObj.lab_name || "Collection Centre")
                          : "Main Lab (In-House)"}
                      </span>
                    </div>
                  </SelectTrigger>
                  <SelectContent align="end" className="w-64 max-h-80 p-1.5 rounded-lg border-border shadow-overlay">
                    <SelectItem value="main_lab" className="text-xs font-medium cursor-pointer py-2 rounded-md">
                      <div className="flex items-center gap-2">
                        <FlaskConical className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span className="font-semibold">Main Lab (In-House)</span>
                      </div>
                    </SelectItem>
                    {collectionCenters.length > 0 && (
                      <>
                        <div className="my-1.5 border-t border-border/70 px-2 pt-2 pb-1">
                          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Collection Centres</p>
                        </div>
                        {collectionCenters.map((cc) => (
                          <SelectItem key={String(cc.id)} value={`cc_${cc.id}`} className="text-xs font-medium cursor-pointer py-1.5 rounded-md">
                            <div className="flex items-center gap-2 truncate">
                              <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span className="truncate">{cc.name || cc.lab_name || "Collection Centre"}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Right: Action Buttons in clean sequence: Show -> Print -> Export CSV */}
          <div className={`${hasFetched && data ? 'grid grid-cols-3' : 'flex'} gap-2 sm:flex sm:items-center sm:gap-2 w-full lg:w-auto shrink-0 justify-end`}>
            {/* Show Button */}
            <button
              type="submit"
              disabled={loading}
              className="h-9 px-3 sm:px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-all w-full sm:w-auto whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{loading ? "Loading..." : "Show"}</span>
            </button>

            {/* Print & Export CSV (Sequenced cleanly) */}
            {hasFetched && data && (
              <>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="h-9 px-2.5 sm:px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors w-full sm:w-auto whitespace-nowrap"
                  title="Print statement"
                >
                  <Printer className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">Print</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCSV}
                  className="h-9 px-2.5 sm:px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors w-full sm:w-auto whitespace-nowrap"
                  title="Export CSV"
                >
                  <Download className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">CSV</span>
                </button>
              </>
            )}
          </div>
        </form>
      </div>

      {/* ── Summary Metric Cards (Loaded or Shimmer) ── */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="p-3 sm:p-4 rounded-xl border border-border/80 bg-card shadow-xs animate-pulse space-y-2.5">
              <div className="h-3 w-24 bg-muted/80 rounded" />
              <div className="h-6 sm:h-7 w-28 bg-muted rounded" />
              <div className="h-2.5 w-16 bg-muted/60 rounded" />
            </div>
          ))}
        </div>
      ) : hasFetched && reportSummary ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
          {/* Total Billed Sale */}
          <div className="p-3 sm:p-4 rounded-xl border border-border/80 bg-card shadow-xs min-w-0">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block truncate">
              Total Billed Sale
            </span>
            <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-foreground mt-1 truncate">
              {formatINR(reportSummary.total_billed)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              {data?.month_name || selectedMonthName} {data?.year || selectedYear}
            </p>
          </div>

          {/* Same-Day Cash Sale */}
          <div className="p-3 sm:p-4 rounded-xl border border-border/80 bg-card shadow-xs min-w-0">
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block truncate">
              Cash Sale
            </span>
            <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 truncate">
              {formatINR(reportSummary.total_cash_sales)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              Same-day bills
            </p>
          </div>

          {/* Same-Day UPI Sale */}
          <div className="p-3 sm:p-4 rounded-xl border border-border/80 bg-card shadow-xs min-w-0">
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block truncate">
              UPI Sale
            </span>
            <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 truncate">
              {formatINR(reportSummary.total_upi_sales)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              Same-day QR / UPI
            </p>
          </div>

          {/* Pending Unpaid Dues */}
          <div className="p-3 sm:p-4 rounded-xl border border-border/80 bg-card shadow-xs min-w-0">
            <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider block truncate">
              Pending Dues
            </span>
            <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1 truncate">
              {formatINR(reportSummary.total_dues)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              Unpaid balance
            </p>
          </div>

          {/* Back Dues Collected */}
          <div className="p-3 sm:p-4 rounded-xl border border-border/80 bg-card shadow-xs min-w-0">
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider block truncate">
              Back Dues Collected
            </span>
            <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1 truncate">
              {formatINR(reportSummary.total_back_dues_collected)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              Prior bills recovered
            </p>
          </div>

          {/* Total Collected (Counter Cash + Bank UPI) */}
          <div className="p-3 sm:p-4 rounded-xl border border-border/80 bg-card shadow-xs min-w-0">
            <span className="text-[11px] font-semibold text-foreground uppercase tracking-wider block truncate">
              Total Collected
            </span>
            <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-foreground mt-1 truncate">
              {formatINR(reportSummary.final_total)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate tabular-nums">
              Cash {formatINR(reportSummary.total_cash)} • UPI {formatINR(reportSummary.total_upi)}
            </p>
          </div>
        </div>
      ) : null}

      {/* ── Printable Statement Container ── */}
      <div ref={printableRef} className="space-y-3">
        {/* Print-Only Header (Only visible when printing through printInvoiceElement) */}
        <div className="hidden print:block border-b border-black pb-3 mb-2">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-lg font-bold text-black">{labInfo?.name || "OnePath Diagnostic Laboratory"}</h2>
              <p className="text-xs text-gray-700">{labInfo?.address || "Main Diagnostic Center"}</p>
              {labInfo?.phone && <p className="text-xs text-gray-700">Phone: {labInfo.phone}</p>}
            </div>
            <div className="text-right">
              <h3 className="text-sm font-bold text-black uppercase tracking-wider">
                Monthly Business Report • {selectedScope === "main_lab" ? "Main Lab" : (selectedCenterObj?.name || "Collection Centre")}
              </h3>
              <p className="text-xs text-gray-800 font-semibold">Period: {data?.month_name || selectedMonthName} {data?.year || selectedYear}</p>
              <p className="text-[10px] text-gray-600">Generated on: {new Date().toLocaleDateString("en-IN")}</p>
            </div>
          </div>
        </div>

        {/* ── Daily Sales Register Table (Loaded or Shimmer) ── */}
        {loading ? (
          <div className="bg-card border border-border/80 rounded-xl shadow-xs overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                    <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Cash Sale</th>
                    <th className="py-2.5 px-2.5 text-right whitespace-nowrap">UPI Sale</th>
                    <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Dues</th>
                    <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Billed Sale</th>
                    <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Back Dues</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {[...Array(10)].map((_, idx) => (
                    <tr key={idx} className="animate-pulse bg-card">
                      <td className="py-3 px-3">
                        <div className="h-3.5 w-28 bg-muted/80 rounded" />
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        <div className="h-3.5 w-16 bg-muted/70 rounded ml-auto" />
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        <div className="h-3.5 w-14 bg-muted/70 rounded ml-auto" />
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        <div className="h-3.5 w-14 bg-muted/70 rounded ml-auto" />
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        <div className="h-3.5 w-16 bg-muted/80 rounded ml-auto" />
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        <div className="h-3.5 w-16 bg-muted/70 rounded ml-auto" />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="h-3.5 w-20 bg-muted/90 rounded ml-auto" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : hasFetched && salesRows.length > 0 ? (
          <>
            {/* Mobile Compact Card Register (Zero horizontal scroll on < 640px screens; hidden on print) */}
            <div className="space-y-2.5 sm:hidden print:hidden">
              {salesRows.map((row) => (
                <div
                  key={`mobile-${row.date || row.day}`}
                  className="bg-card border border-border/80 rounded-xl p-3 shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <div className="text-xs font-semibold text-foreground">
                      {row.formatted_date || row.date}
                      {row.day_name && (
                        <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                          ({row.day_name.slice(0, 3)})
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground block">
                        Collected
                      </span>
                      <span className="text-xs font-bold font-mono tabular-nums text-foreground">
                        {formatINR(row.total_collected)}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="min-w-0">
                      <span className="text-muted-foreground block truncate">Cash Sale</span>
                      <span className={`font-mono tabular-nums font-semibold ${row.cash_sales > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground/60"}`}>
                        {formatINR(row.cash_sales)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-muted-foreground block truncate">UPI Sale</span>
                      <span className={`font-mono tabular-nums font-semibold ${row.upi_sales > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground/60"}`}>
                        {formatINR(row.upi_sales)}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="text-muted-foreground block truncate">Dues</span>
                      <span className={`font-mono tabular-nums font-semibold ${row.dues > 0 ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground/60"}`}>
                        {formatINR(row.dues)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-muted-foreground block truncate">Billed Sale</span>
                      <span className="font-mono tabular-nums font-semibold text-foreground">
                        {formatINR(row.billed_total)}
                      </span>
                    </div>
                    <div className="min-w-0 col-span-2 text-right">
                      <span className="text-muted-foreground block truncate">Back Dues Collected</span>
                      <span className={`font-mono tabular-nums font-semibold ${row.back_dues_collected > 0 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground/60"}`}>
                        {formatINR(row.back_dues_collected)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Mobile Sub Total Card */}
              <div className="bg-muted/60 border border-border rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between border-b border-border/70 pb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    Sub Total / Final Total
                  </span>
                  <span className="text-xs font-bold font-mono tabular-nums text-foreground">
                    {formatINR(reportSummary?.final_total)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <span className="text-muted-foreground block">Cash Sale</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                      {formatINR(reportSummary?.total_cash_sales)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">UPI Sale</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                      {formatINR(reportSummary?.total_upi_sales)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-muted-foreground block">Dues</span>
                    <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                      {formatINR(reportSummary?.total_dues)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Billed Sale</span>
                    <span className="font-mono tabular-nums font-bold text-foreground">
                      {formatINR(reportSummary?.total_billed)}
                    </span>
                  </div>
                  <div className="col-span-2 text-right">
                    <span className="text-muted-foreground block">Back Dues Collected</span>
                    <span className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                      {formatINR(reportSummary?.total_back_dues_collected)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tablet / Desktop Table Register (Cleanly fits PC viewports; always shown when printing) */}
            <div className="hidden sm:block print:block bg-card border border-border/80 rounded-xl shadow-xs overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Cash Sale (₹)</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">UPI Sale (₹)</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Dues (₹)</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Billed Sale (₹)</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Back Dues (₹)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Collected (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {salesRows.map((row) => {
                      const backDueTitle = row.back_dues_collected > 0
                        ? `Back dues recovered — Cash: ${formatINR(row.back_dues_cash)}, UPI: ${formatINR(row.back_dues_upi)}`
                        : "No prior-day dues recovered on this date";
                      const collectedTitle = `Counter Total — Cash: ${formatINR(row.cash)}, UPI: ${formatINR(row.upi)}`;

                      return (
                        <tr
                          key={row.date || row.day}
                          className="hover:bg-muted/40 transition-colors bg-card"
                        >
                          {/* Date: single line */}
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="font-semibold text-foreground">
                              {row.formatted_date || row.date}
                            </span>
                            {row.day_name && (
                              <span className="ml-1.5 text-[10px] text-muted-foreground font-normal">
                                ({row.day_name.slice(0, 3)})
                              </span>
                            )}
                          </td>

                          {/* Same-day Cash Sale */}
                          <td className="py-2 px-2.5 text-right whitespace-nowrap font-mono tabular-nums font-medium">
                            {row.cash_sales > 0 ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                {formatINR(row.cash_sales)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/50">₹0.00</span>
                            )}
                          </td>

                          {/* Same-day UPI Sale */}
                          <td className="py-2 px-2.5 text-right whitespace-nowrap font-mono tabular-nums font-medium">
                            {row.upi_sales > 0 ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                {formatINR(row.upi_sales)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/50">₹0.00</span>
                            )}
                          </td>

                          {/* Pending Dues */}
                          <td className="py-2 px-2.5 text-right whitespace-nowrap font-mono tabular-nums font-medium">
                            {row.dues > 0 ? (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                {formatINR(row.dues)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/50">₹0.00</span>
                            )}
                          </td>

                          {/* Total Billed Sale */}
                          <td className="py-2 px-2.5 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-foreground">
                            {row.billed_total > 0 ? (
                              <span>{formatINR(row.billed_total)}</span>
                            ) : (
                              <span className="text-muted-foreground/50 font-normal">₹0.00</span>
                            )}
                          </td>

                          {/* Back Dues Collected */}
                          <td
                            className="py-2 px-2.5 text-right whitespace-nowrap font-mono tabular-nums font-medium"
                            title={backDueTitle}
                          >
                            {row.back_dues_collected > 0 ? (
                              <span className="text-amber-700 dark:text-amber-400 font-semibold">
                                {formatINR(row.back_dues_collected)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/50">₹0.00</span>
                            )}
                          </td>

                          {/* Total Collected (Same-Day Cash+UPI + Back Dues) */}
                          <td
                            className="py-2 px-3 text-right whitespace-nowrap font-mono tabular-nums font-bold text-foreground"
                            title={collectedTitle}
                          >
                            {row.total_collected > 0 ? (
                              <span>{formatINR(row.total_collected)}</span>
                            ) : (
                              <span className="text-muted-foreground/50 font-normal">₹0.00</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  {/* ── Sub Total / Final Total Footer Row ── */}
                  <tfoot>
                    <tr className="bg-muted/70 border-t-2 border-border text-foreground font-bold text-xs">
                      <td className="py-2.5 px-3 whitespace-nowrap uppercase tracking-wider text-[11px]">
                        Sub Total / Final Total
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                        {formatINR(reportSummary?.total_cash_sales)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                        {formatINR(reportSummary?.total_upi_sales)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap font-mono tabular-nums text-rose-600 dark:text-rose-400 font-bold">
                        {formatINR(reportSummary?.total_dues)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap font-mono tabular-nums text-foreground font-bold">
                        {formatINR(reportSummary?.total_billed)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap font-mono tabular-nums text-amber-700 dark:text-amber-400 font-bold">
                        {formatINR(reportSummary?.total_back_dues_collected)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono tabular-nums text-foreground font-extrabold text-xs sm:text-sm">
                        {formatINR(reportSummary?.final_total)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </>
        ) : hasFetched ? (
          <div className="bg-card border border-border/80 rounded-xl p-10 text-center shadow-xs">
            <AlertCircle className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
            <h3 className="text-sm font-bold text-foreground">No Records Found</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              No sales or payments found for {selectedMonthName} {selectedYear}.
            </p>
          </div>
        ) : (
          <div className="bg-card border border-border/80 rounded-xl p-10 text-center shadow-xs">
            <Calendar className="h-6 w-6 text-primary mx-auto mb-2" />
            <h3 className="text-sm font-bold text-foreground">Select Month &amp; Year</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select a month and year above and click &quot;Show&quot;.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
