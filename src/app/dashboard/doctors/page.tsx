"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import Stethoscope from "@icons-d2/react/icons/stethoscope-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import TrendingUp from "@icons-d2/react/vadivam/icons/trending-up";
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
import Building2 from "@icons-d2/react/icons/buildings-2-linear";
import Phone from "@icons-d2/react/icons/phone-linear";
import Mail from "@icons-d2/react/icons/letter-linear";
import Wallet from "@icons-d2/react/icons/wallet-linear";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";
import ArrowRight from "@icons-d2/react/icons/arrow-right-linear";
import X from "@icons-d2/react/icons/close-linear";
import Filter from "@icons-d2/react/icons/filter-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import Percent from "@icons-d2/react/vadivam/icons/percent";
import IndianRupee from "@icons-d2/react/vadivam/icons/indian-rupee";
import Eye from "@icons-d2/react/icons/eye-linear";
import SlidersHorizontal from "@icons-d2/react/icons/tuning-2-linear";
import Award from "@icons-d2/react/vadivam/icons/award";
import ArrowUpRight from "@icons-d2/react/icons/arrow-right-up-linear";
import BadgePercent from "@icons-d2/react/vadivam/icons/badge-percent";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import Download from "@icons-d2/react/icons/download-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import ExternalLink from "@icons-d2/react/vadivam/icons/external-link";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import Package from "@icons-d2/react/vadivam/icons/package";
import MapPin from "@icons-d2/react/icons/map-point-linear";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { downloadDoctorStatementCsv } from "@/lib/download-doctor-statement";

interface DoctorStat {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  specialty?: string | null;
  clinic_hospital?: string | null;
  address?: string | null;
  default_commission_percent: number;
  custom_commission_percent?: number | null;
  is_using_global_rate?: boolean;
  test_commissions?: Record<string, any>;
  is_active: boolean;
  is_registered: boolean;
  patient_count: number;
  bills_count: number;
  gross_sales: number;
  discount_total: number;
  net_sales: number;
  paid_total: number;
  due_balance: number;
  commission_percent: number;
  doctor_commission: number;
  lab_net_share: number;
}

export default function DoctorsOverviewPage() {
  const toast = useToast();
  const [filter, setFilter] = useState<string>("this_month");
  const [caseType, setCaseType] = useState<"main_lab" | "outsource">("main_lab");
  const [collectionCenters, setCollectionCenters] = useState<any[]>([]);

  // Fetch Collection Centres for dynamic scope dropdown
  useEffect(() => {
    fetchFromLaravel("/collection-centers")
      .then((res) => {
        if (Array.isArray(res)) {
          const active = res.filter(
            (c: any) => {
              const role = String(c.role || "").toUpperCase();
              const status = String(c.status || "").toLowerCase();
              return (role === "COLLECTION_CENTER" || role === "COLLECTION_CENTRE") &&
                     status !== "inactive" && status !== "suspended";
            }
          );
          setCollectionCenters(active);
        }
      })
      .catch((err) => console.warn("Could not fetch collection centers:", err));
  }, []);

  // Initialize caseType from URL if present
  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const ct = urlParams.get("case_type");
      if (ct) setCaseType(ct as any);
    }
  }, []);
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const user = getStoredUser();
    if (user && (user.role === "B2B" || user.role === "COLLECTION_CENTER" || user.role === "COLLECTION_CENTRE")) {
      window.location.replace("/dashboard");
    }
  }, []);

  const [doctors, setDoctors] = useState<DoctorStat[]>([]);
  const [summary, setSummary] = useState({
    total_sales: 0,
    total_doctor_commission: 0,
    total_lab_revenue: 0,
    total_patients: 0,
    active_doctors: 0,
    total_registered_doctors: 0,
  });

  // Pagination for Doctor list
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Statement Download & Lab State
  const [labInfo, setLabInfo] = useState<any>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);

  // Fetch Lab Details for statement letterhead branding
  useEffect(() => {
    fetchFromLaravel("/lab?compact=1", { cacheTtlMs: 300000 })
      .then((res) => {
        if (res) setLabInfo(res);
      })
      .catch((err) => console.warn("Could not fetch lab info for statements:", err));
  }, []);

  // Statement Download Handler (PDF Direct 1-Click)
  const handleDownloadStatement = async (doc: DoctorStat) => {
    setDownloadingDocId(doc.id);
    try {
      const params = new URLSearchParams();
      params.append("filter", filter);
      params.append("case_type", caseType);
      if (filter === "custom" && customStart && customEnd) {
        params.append("start_date", customStart);
        params.append("end_date", customEnd);
      }
      params.append("doctor_name", doc.name);

      const docIdentifier = doc.id && !doc.id.startsWith("unreg_") ? doc.id : doc.name;
      const res = await fetchFromLaravel(`/doctors/${encodeURIComponent(docIdentifier)}/statement?${params.toString()}`, {
        skipCache: true,
      });

      if (!res || !res.success) {
        throw new Error(res?.message || res?.error || "Failed to retrieve doctor statement data");
      }

      const statementLab = {
        name: labInfo?.name || "OnePath Diagnostic Laboratory",
        tagline: labInfo?.tagline || "Advanced Pathology & Diagnostics",
        address: labInfo?.address || (labInfo?.city ? `${labInfo?.city}, ${labInfo?.state || ""}` : undefined),
        phone: labInfo?.phone,
        email: labInfo?.email,
        website: labInfo?.website,
      };

      downloadDoctorStatementCsv(res, statementLab);
      const isCC = (caseType as string).startsWith("cc_") || (caseType as string) === "collection_center" || (caseType as string) === "cc_all";
      const label = isCC ? "Collection Centre" : (caseType === "outsource" ? "Outsource" : "Main Lab");
      toast.success("CSV Statement Downloaded", `Referral CSV statement for ${doc.name} (${label}) downloaded.`);
    } catch (err: any) {
      console.error("Statement download failed:", err);
      toast.error("Download Failed", err.message || "Failed to generate doctor statement");
    } finally {
      setDownloadingDocId(null);
    }
  };

  // Fetch doctors overview data
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("filter", filter);
      params.append("case_type", caseType);
      if (filter === "custom" && customStart && customEnd) {
        params.append("start_date", customStart);
        params.append("end_date", customEnd);
      }
      if (search.trim()) {
        params.append("search", search.trim());
      }

      const res = await fetchFromLaravel(`/doctors?${params.toString()}`, { skipCache: true });
      if (res && res.success) {
        const fetched = Array.isArray(res.doctors) ? res.doctors.filter((d: any) => d.is_active !== false) : [];
        setDoctors(fetched);
        setSummary(res.summary || {
          total_sales: 0,
          total_doctor_commission: 0,
          total_lab_revenue: 0,
          total_patients: 0,
          active_doctors: 0,
          total_registered_doctors: 0,
        });
        setCurrentPage(1);
      } else {
        toast.error("Error", res?.message || "Failed to load doctor analytics");
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      console.error("Failed to load doctor referral data:", err);
      const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
      if (!isOffline) {
        toast.error("Error", err.message || "Failed to load doctor referral data");
      }
    } finally {
      setIsLoading(false);
    }
  }, [filter, caseType, customStart, customEnd, search, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filtered doctors list
  const filteredDoctors = useMemo(() => {
    if (!search.trim()) return doctors;
    const q = search.toLowerCase().trim();
    return doctors.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.specialty && d.specialty.toLowerCase().includes(q)) ||
        (d.clinic_hospital && d.clinic_hospital.toLowerCase().includes(q)) ||
        (d.phone && d.phone.includes(q))
    );
  }, [doctors, search]);

  // Paginated Doctors
  const totalPages = Math.max(1, Math.ceil(filteredDoctors.length / pageSize));
  const paginatedDoctors = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredDoctors.slice(start, start + pageSize);
  }, [filteredDoctors, currentPage, pageSize]);

  const labMarginPercent = summary.total_sales > 0
    ? Math.round((summary.total_lab_revenue / summary.total_sales) * 100)
    : 100;

  const activeCaseType = caseType as string;
  const isOutsource = activeCaseType === "outsource";
  const isCollectionCenter = activeCaseType.startsWith("cc_") || activeCaseType === "collection_center";

  const selectedCenter = useMemo(() => {
    if (!isCollectionCenter) return null;
    const id = activeCaseType.startsWith("cc_") ? activeCaseType.slice(3) : activeCaseType;
    return collectionCenters.find((c) => String(c.id) === String(id)) || null;
  }, [isCollectionCenter, activeCaseType, collectionCenters]);

  const scopeBadgeText = useMemo(() => {
    if (isOutsource) return "Outsource Scope";
    if (isCollectionCenter) {
      if (selectedCenter) {
        return selectedCenter.name || selectedCenter.lab_name || "Collection Centre";
      }
      return "Collection Centre";
    }
    return "Main Lab Scope";
  }, [isOutsource, isCollectionCenter, selectedCenter]);

  const scopeTriggerLabel = useMemo(() => {
    if (isOutsource) return "Outsource";
    if (isCollectionCenter) {
      if (selectedCenter) {
        return selectedCenter.name || selectedCenter.lab_name || "Collection Centre";
      }
      return "Collection Centre";
    }
    return "Main Lab";
  }, [isOutsource, isCollectionCenter, selectedCenter]);

  const scopeTriggerIcon = useMemo(() => {
    if (isOutsource) return <Package className="h-3.5 w-3.5 shrink-0" />;
    if (isCollectionCenter) return <Building2 className="h-3.5 w-3.5 shrink-0" />;
    return <FlaskConical className="h-3.5 w-3.5 shrink-0" />;
  }, [isOutsource, isCollectionCenter]);

  // Generate URL to doctor's patients page passing active period filter
  const getDoctorPatientsUrl = (doc: DoctorStat) => {
    const params = new URLSearchParams();
    params.set("doctor_id", doc.id);
    params.set("doctor_name", doc.name);
    params.set("filter", filter);
    params.set("case_type", caseType);
    if (filter === "custom" && customStart && customEnd) {
      params.set("start_date", customStart);
      params.set("end_date", customEnd);
    }
    return `/dashboard/doctors/patients?${params.toString()}`;
  };

  return (
    <div className="flex flex-col gap-5 max-w-[1600px] mx-auto pb-14">
      {/* ── Page Header (Unslopped, Consistent Clinical Chrome) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/70 pb-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
            isOutsource
              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
              : isCollectionCenter
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
              : "bg-primary/10 text-primary border-primary/20"
          }`}>
            {isCollectionCenter ? <Building2 className="h-5 w-5" /> : <Stethoscope className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground truncate">
                Doctor Referrals &amp; Revenue
              </h1>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-md border shrink-0 ${
                isOutsource
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
                  : isCollectionCenter
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                  : "bg-muted text-muted-foreground border-border"
              }`}>
                {scopeBadgeText}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 truncate">
              {isCollectionCenter
                ? selectedCenter
                  ? `Monitor ${selectedCenter.name || selectedCenter.lab_name} collection centre referral performance, doctor cuts, and hub sales`
                  : "Monitor collection centre referral performance, doctor cuts, and partner hub sales"
                : isOutsource
                ? "Monitor outsource cases referral performance, partner lab incentives, and commissions"
                : "Monitor in-house doctor sales performance, commission payouts, and net laboratory revenue"}
            </p>
          </div>
        </div>

        {/* ── Action Toolbar: Dropdown, Refresh & Manage ── */}
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-between sm:justify-end">
          {/* Main Lab vs Outsource vs Collection Centres Scope Selector */}
          <div className="flex-1 sm:flex-initial min-w-[150px] sm:w-[215px]">
            <Select
              value={caseType}
              onValueChange={(val) => {
                setCaseType(val as any);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger
                className={`h-9 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer select-none w-full ${
                  isOutsource
                    ? "bg-amber-500/10 hover:bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/30"
                    : isCollectionCenter
                    ? "bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/30"
                    : "bg-background hover:bg-muted text-foreground border-border"
                }`}
                aria-label="Select Referral Scope: Main Lab, Outsource, or Collection Centres"
              >
                <div className="flex items-center gap-1.5 truncate">
                  {scopeTriggerIcon}
                  <span className="truncate">{scopeTriggerLabel}</span>
                </div>
              </SelectTrigger>
              <SelectContent align="end" className="w-64 max-h-80 p-1.5 rounded-lg border-border shadow-md overflow-y-auto">
                <SelectItem value="main_lab" className="text-xs font-medium cursor-pointer py-2 rounded-md">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="font-medium">Main Lab (In-House)</span>
                  </div>
                </SelectItem>
                <SelectItem value="outsource" className="text-xs font-medium cursor-pointer py-2 rounded-md">
                  <div className="flex items-center gap-2">
                    <Package className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <span className="font-medium">Outsource Tests</span>
                  </div>
                </SelectItem>

                {/* Collection Centres Section (Only rendered if centres exist) */}
                {collectionCenters.length > 0 && (
                  <>
                    <div className="my-1 border-t border-border/70 px-2 pt-2 pb-1">
                      <p className="text-[11px] font-medium text-muted-foreground">Collection Centres</p>
                    </div>

                    {collectionCenters.map((cc) => (
                      <SelectItem key={String(cc.id)} value={`cc_${cc.id}`} className="text-xs font-medium cursor-pointer py-1.5 rounded-md">
                        <div className="flex items-center gap-2 truncate">
                          <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{cc.name || cc.lab_name || "Collection Centre"}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={isLoading}
            className="h-9 px-3 rounded-lg border-border hover:bg-muted text-xs font-medium shrink-0 cursor-pointer transition-colors gap-1.5"
            title="Refresh Doctor Referral Data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-primary" : "text-muted-foreground"}`} />
            <span className="inline">Refresh</span>
          </Button>

          {/* Manage & Discounts Button */}
          <Link href="/dashboard/doctors/manage" className="shrink-0">
            <Button
              size="sm"
              className="h-9 px-3 sm:px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-medium cursor-pointer text-xs gap-1.5 transition-colors"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Manage &amp; Discounts</span>
              <span className="sm:hidden">Manage</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Filter & Search Toolbar ── */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-card border border-border rounded-xl p-3">
        {/* Date Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none shrink-0">
          {[
            { label: "Today", value: "today" },
            { label: "Yesterday", value: "yesterday" },
            { label: "This Week", value: "this_week" },
            { label: "This Month", value: "this_month" },
            { label: "This Year", value: "this_year" },
            { label: "All Time", value: "all" },
            { label: "Custom", value: "custom" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setFilter(item.value);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filter === item.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Custom Date Pickers & Search Input */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
          {filter === "custom" && (
            <div className="flex items-center gap-1.5 bg-muted/40 p-1 rounded-lg border border-border justify-between sm:justify-start">
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-background border border-border rounded-md px-2 py-1 text-xs font-mono outline-none focus:border-primary text-foreground"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-background border border-border rounded-md px-2 py-1 text-xs font-mono outline-none focus:border-primary text-foreground"
              />
            </div>
          )}

          {/* Search Input */}
          <div className="relative w-full sm:w-72 md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder="Search doctor, specialty, clinic, phone"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              style={{ paddingLeft: "2.25rem", paddingRight: "2.25rem" }}
              className="h-9 text-xs rounded-lg bg-background border-border focus:border-primary w-full"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer p-0.5 rounded-md hover:bg-muted transition-colors"
                title="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── KPI Summary Strip (Quiet Clinical Hierarchy) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">Total Sales</span>
          <div className="mt-2">
            <div className="text-lg sm:text-xl font-semibold text-foreground font-mono tabular-nums">
              ₹{(summary.total_sales ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              Net billed from referrals
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">Doctor Share</span>
          <div className="mt-2">
            <div className="text-lg sm:text-xl font-semibold text-primary font-mono tabular-nums">
              ₹{(summary.total_doctor_commission ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              Clinician commission cut
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">Lab Net Share</span>
          <div className="mt-2">
            <div className="flex items-baseline gap-2">
              <div className="text-lg sm:text-xl font-semibold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                ₹{(summary.total_lab_revenue ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-1.5 py-0.5 rounded tabular-nums">
                {labMarginPercent}%
              </span>
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              Retained in laboratory
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">Patients</span>
          <div className="mt-2">
            <div className="text-lg sm:text-xl font-semibold text-foreground font-mono tabular-nums">
              {summary.total_patients}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              Referred registrations
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between col-span-2 sm:col-span-1">
          <span className="text-xs font-medium text-muted-foreground">Referring Doctors</span>
          <div className="mt-2">
            <div className="text-lg sm:text-xl font-semibold text-foreground font-mono tabular-nums">
              {summary.active_doctors}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              Active in this period
            </div>
          </div>
        </div>
      </div>

      {/* ── Doctors Breakdown Table (Fixed Non-Scrolling Desktop + Mobile Cards) ── */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 sm:px-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/20">
          <div>
            <h3 className="font-semibold text-sm sm:text-base text-foreground flex items-center gap-2">
              <span>Doctor Revenue Breakdown</span>
              <span className="text-xs font-mono font-normal text-muted-foreground tabular-nums">
                ({filteredDoctors.length} clinicians)
              </span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Itemized sales, commission shares, and downloadable referral statements
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-xs text-muted-foreground font-mono">
              Period: <span className="font-medium text-foreground capitalize">{filter.replace("_", " ")}</span>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-background border border-border rounded-md px-2 py-1 text-xs font-medium text-foreground outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>
        </div>

        {/* Desktop / Tablet Fixed Table (Zero horizontal scroll) */}
        <div className="hidden md:block w-full overflow-hidden">
          <table className="w-full table-fixed text-left border-collapse">
            <colgroup>
              <col className="w-[27%]" />
              <col className="w-[9%]" />
              <col className="w-[13%]" />
              <col className="w-[9%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[16%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                <th className="py-3 px-4 sm:px-6">Doctor Details</th>
                <th className="py-3 px-2 text-center">Patients</th>
                <th className="py-3 px-3 text-right">Total Sales</th>
                <th className="py-3 px-2 text-center">Comm. %</th>
                <th className="py-3 px-3 text-right">Doctor Cut</th>
                <th className="py-3 px-3 text-right">Lab Net</th>
                <th className="py-3 px-4 sm:px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Skeleton className="h-8 w-8 rounded-lg shrink-0" />
                        <div className="space-y-1.5 flex-1">
                          <Skeleton className="h-3.5 w-32 rounded" />
                          <Skeleton className="h-3 w-40 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Skeleton className="h-5 w-10 rounded-md mx-auto" />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Skeleton className="h-4 w-20 rounded ml-auto" />
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Skeleton className="h-5 w-12 rounded-md mx-auto" />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Skeleton className="h-4 w-16 rounded ml-auto" />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Skeleton className="h-4 w-16 rounded ml-auto" />
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Skeleton className="h-7 w-16 rounded-md" />
                        <Skeleton className="h-7 w-7 rounded-md" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : paginatedDoctors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <Stethoscope className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                    <p className="font-medium text-sm text-foreground">No referral doctors or sales found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Try selecting a broader date range or clear search filters.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedDoctors.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-3 px-4 overflow-hidden">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-semibold text-xs shrink-0 uppercase">
                          {doc.name.replace(/^(dr\.?|mr\.?|mrs\.?)\s+/i, "").slice(0, 2) || "DR"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-semibold text-foreground truncate" title={doc.name}>
                              {doc.name}
                            </span>
                            {doc.id === "self_referral" || doc.name.toLowerCase() === "self" ? (
                              <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium border border-emerald-500/20 shrink-0">
                                Direct Walk-in
                              </span>
                            ) : !doc.is_registered ? (
                              <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium border border-amber-500/20 shrink-0">
                                Historical
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {[doc.specialty, doc.clinic_hospital, doc.phone].filter(Boolean).join(" · ") || "Referring Clinician"}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-2 text-center">
                      <Link href={getDoctorPatientsUrl(doc)}>
                        <span
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors cursor-pointer tabular-nums"
                          title={`View all ${doc.patient_count} patients referred by ${doc.name}`}
                        >
                          <Users className="h-3 w-3 shrink-0" />
                          <span>{doc.patient_count}</span>
                        </span>
                      </Link>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="font-semibold text-foreground font-mono tabular-nums truncate">
                        ₹{(doc.net_sales ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      {(doc.discount_total ?? 0) > 0 && (
                        <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                          Disc: ₹{(doc.discount_total ?? 0).toFixed(0)}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-2 text-center">
                      <div className="inline-flex flex-col items-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-muted text-foreground font-mono border border-border tabular-nums">
                          {doc.commission_percent ?? 0}%
                        </span>
                        {doc.is_using_global_rate && (
                          <span className="text-[10px] text-muted-foreground mt-0.5">Global</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="font-semibold text-primary font-mono tabular-nums truncate">
                        ₹{(doc.doctor_commission ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="font-semibold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums truncate">
                        ₹{(doc.lab_net_share ?? Math.max(0, (doc.net_sales ?? 0) - (doc.doctor_commission ?? 0))).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={getDoctorPatientsUrl(doc)}>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2 text-xs font-medium rounded-md gap-1 border-border hover:bg-primary/10 hover:text-primary hover:border-primary/30 text-foreground cursor-pointer transition-colors"
                            title={`View patients referred by ${doc.name}`}
                          >
                            <Users className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="hidden xl:inline">Patients</span>
                          </Button>
                        </Link>

                        {doc.id !== "self_referral" && doc.name.toLowerCase() !== "self" && (
                          <Link href={`/dashboard/doctors/manage?selected_doctor=${encodeURIComponent(doc.name)}`}>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 px-2 text-xs font-medium rounded-md gap-1 border-border hover:bg-muted text-foreground cursor-pointer transition-colors"
                              title="Configure Rates & Discounts"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span className="hidden 2xl:inline">Rates</span>
                            </Button>
                          </Link>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownloadStatement(doc)}
                          disabled={Boolean(downloadingDocId)}
                          className={`h-8 w-8 p-0 rounded-md border-border hover:bg-primary/10 hover:text-primary hover:border-primary/30 text-foreground cursor-pointer transition-colors shrink-0 ${
                            downloadingDocId === doc.id ? "opacity-75 pointer-events-none" : ""
                          }`}
                          title="Download Doctor Referral CSV Statement"
                          aria-label={`Download CSV statement for ${doc.name}`}
                        >
                          {downloadingDocId === doc.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards View (< 768px) */}
        <div className="block md:hidden divide-y divide-border/60">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 space-y-2.5">
                <Skeleton className="h-4 w-40 rounded" />
                <Skeleton className="h-3 w-56 rounded" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ))
          ) : paginatedDoctors.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Stethoscope className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium text-foreground">No referral doctors or sales found</p>
            </div>
          ) : (
            paginatedDoctors.map((doc) => (
              <div key={doc.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-sm text-foreground truncate">{doc.name}</span>
                      {doc.id === "self_referral" || doc.name.toLowerCase() === "self" ? (
                        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium border border-emerald-500/20">
                          Direct Walk-in
                        </span>
                      ) : !doc.is_registered ? (
                        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium border border-amber-500/20">
                          Historical
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {[doc.specialty, doc.clinic_hospital, doc.phone].filter(Boolean).join(" · ") || "Referring Clinician"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadStatement(doc)}
                    disabled={Boolean(downloadingDocId)}
                    className="h-8 px-2.5 rounded-md border-border text-xs gap-1.5 shrink-0 cursor-pointer"
                    title="Download CSV Statement"
                  >
                    {downloadingDocId === doc.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>CSV</span>
                  </Button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                  <div className="bg-muted/30 p-2 rounded-lg border border-border/60">
                    <span className="text-[11px] text-muted-foreground block font-sans">Sales</span>
                    <span className="font-semibold text-foreground">₹{Math.round(doc.net_sales ?? 0)}</span>
                  </div>
                  <div className="bg-muted/30 p-2 rounded-lg border border-border/60">
                    <span className="text-[11px] text-muted-foreground block font-sans">Cut ({doc.commission_percent ?? 0}%)</span>
                    <span className="font-semibold text-primary">₹{Math.round(doc.doctor_commission ?? 0)}</span>
                  </div>
                  <div className="bg-emerald-500/10 p-2 rounded-lg border border-emerald-500/20">
                    <span className="text-[11px] text-muted-foreground block font-sans">Lab Net</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      ₹{Math.round(doc.lab_net_share ?? Math.max(0, (doc.net_sales ?? 0) - (doc.doctor_commission ?? 0)))}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link href={getDoctorPatientsUrl(doc)} className="flex-1">
                    <Button size="sm" variant="outline" className="w-full h-8 text-xs rounded-md gap-1.5 cursor-pointer">
                      <Users className="h-3.5 w-3.5 text-primary" />
                      <span>View Patients ({doc.patient_count})</span>
                    </Button>
                  </Link>
                  {doc.id !== "self_referral" && doc.name.toLowerCase() !== "self" && (
                    <Link href={`/dashboard/doctors/manage?selected_doctor=${encodeURIComponent(doc.name)}`} className="flex-1">
                      <Button size="sm" variant="outline" className="w-full h-8 text-xs rounded-md gap-1.5 cursor-pointer">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>Set Rates</span>
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* ── Table Pagination Bar ── */}
        {!isLoading && filteredDoctors.length > 0 && (
          <div className="p-3.5 px-4 sm:px-5 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <span className="text-muted-foreground tabular-nums">
              Showing <span className="font-medium text-foreground">{(currentPage - 1) * pageSize + 1}</span> to{" "}
              <span className="font-medium text-foreground">
                {Math.min(currentPage * pageSize, filteredDoctors.length)}
              </span>{" "}
              of <span className="font-medium text-foreground">{filteredDoctors.length}</span> doctors
            </span>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="h-8 px-2.5 rounded-md border-border text-xs cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Previous
              </Button>

              <div className="px-2 text-xs font-mono font-medium text-foreground tabular-nums">
                {currentPage} / {totalPages}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="h-8 px-2.5 rounded-md border-border text-xs cursor-pointer"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
