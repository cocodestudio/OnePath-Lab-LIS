"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import ArrowRight from "@icons-d2/react/icons/arrow-right-linear";
import Wallet from "@icons-d2/react/icons/wallet-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import Barcode from "@icons-d2/react/icons/barcode-linear";
import Boxes from "@icons-d2/react/icons/box-linear";
import { fetchFromLaravel } from "@/lib/api-client";
import { hasModuleAccess, isModuleScopedUser } from "@/lib/rbac-modules";

interface Props {
  user: any;
}

export function B2BOverviewShimmer() {
  return (
    <div className="space-y-6 animate-fade-in select-none" aria-busy="true" aria-label="Loading B2B Overview">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border/70 pb-4">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-lg shimmer-gradient" />
          <div className="h-4 w-80 rounded shimmer-gradient" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-24 rounded-md shimmer-gradient" />
          <div className="h-9 w-36 rounded-md shimmer-gradient" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-card border border-border rounded-xl p-5 min-h-[124px] space-y-3">
            <div className="h-3.5 w-28 rounded shimmer-gradient" />
            <div className="h-8 w-24 rounded shimmer-gradient" />
            <div className="h-3 w-36 rounded shimmer-gradient" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5 min-h-[260px] space-y-3">
          <div className="h-4 w-40 rounded shimmer-gradient" />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-10 w-full rounded shimmer-gradient" />
          ))}
        </div>
        <div className="bg-card border border-border rounded-xl p-5 min-h-[260px] space-y-3">
          <div className="h-4 w-36 rounded shimmer-gradient" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 w-full rounded shimmer-gradient" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function B2BOverview({ user }: Props) {
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState<any>(null);

  const scoped = isModuleScopedUser(user);
  const canAddPatient = !scoped || hasModuleAccess(user, "mod_add_patient");
  const canWallet = !scoped || hasModuleAccess(user, "mod_wallet");
  const canReports = !scoped || hasModuleAccess(user, "mod_reports");
  const canTodaySamples = !scoped || hasModuleAccess(user, "mod_today_samples");
  const canExceptions = !scoped || hasModuleAccess(user, "mod_sample_exceptions");
  const canInventory = !scoped || hasModuleAccess(user, "mod_b2b_inventory");
  const canRates = !scoped || hasModuleAccess(user, "mod_ratelist");

  const loadData = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setInitialLoading(true);
      else setRefreshing(true);

      const res = await fetchFromLaravel("/b2b/portal-summary", { skipCache: true });
      if (res?.data) {
        setSummary(res.data);
      }
    } catch (err) {
      console.error("Error loading B2B portal summary:", err);
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(true);

    const handleSync = () => loadData(false);
    window.addEventListener("b2b_wallet_updated", handleSync);
    window.addEventListener("lis_cache_invalidated", handleSync);

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadData(false);
    }, 120000);

    return () => {
      window.removeEventListener("b2b_wallet_updated", handleSync);
      window.removeEventListener("lis_cache_invalidated", handleSync);
      clearInterval(interval);
    };
  }, [loadData]);

  if (initialLoading && !summary) {
    return <B2BOverviewShimmer />;
  }

  const counts = summary?.counts || {
    today: 0,
    month: 0,
    total: 0,
    complete: 0,
    partial: 0,
    pending: 0,
    sample_pending: 0,
    rejected: 0,
    clinical_open: 0,
    stock_pending: 0,
  };
  const wallet = summary?.wallet || null;
  const locks = summary?.locks || {};
  const partnerInfo = summary?.partner || {};
  const dailyBookings: any[] = Array.isArray(summary?.daily_bookings) ? summary.daily_bookings : [];
  const pendingBarcodes: any[] = Array.isArray(summary?.pending_barcodes) ? summary.pending_barcodes : [];

  const maxDailyCount = Math.max(1, ...dailyBookings.map((d) => Number(d.bookings || 0)));
  const hasAnyLock = Boolean(
    locks.booking_lock ||
      locks.credit_booking_lock ||
      locks.report_lock ||
      (wallet && Number(wallet.wallet_balance || 0) < 0)
  );

  const quickActions = [
    canExceptions && {
      title: "Sample Exceptions",
      desc: "Add tests or resend cancelled tubes",
      href: "/dashboard/b2b/exceptions",
      icon: AlertTriangle,
    },
    canInventory && {
      title: "Consumables & Stock",
      desc: counts.stock_pending > 0 ? `${counts.stock_pending} pending request(s)` : "Order vials, bags & letterpads",
      href: "/dashboard/b2b/inventory",
      icon: Boxes,
    },
    canRates && {
      title: "Rate List & Tariffs",
      desc: "Check B2B pricing & sample reports",
      href: "/dashboard/ratelist",
      icon: FlaskConical,
    },
  ].filter(Boolean) as Array<{ title: string; desc: string; href: string; icon: any }>;

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Top Partner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">
              {partnerInfo.lab_name || user?.lab_name || user?.name || "Partner Workspace"}
            </h1>
            {partnerInfo.center_code && (
              <span className="px-2 py-0.5 rounded bg-muted border border-border text-[11px] font-mono font-semibold text-foreground">
                {partnerInfo.center_code}
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {partnerInfo.b2b_tier || "STANDARD"} · Tier {partnerInfo.rate_tier || "HIGH"}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Daily bookings, specimen barcoding queue, and report dispatch status for {user?.email || "your center"}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadData(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3.5 rounded-md border border-border bg-card text-foreground text-xs font-semibold hover:bg-accent transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-primary" : ""}`} />
            <span>{refreshing ? "Syncing..." : "Refresh"}</span>
          </button>
          {canAddPatient && (
            <Link
              href="/dashboard/patients/register"
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-4 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-colors"
            >
              <PlusCircle className="h-4 w-4" />
              <span>New Booking</span>
            </Link>
          )}
        </div>
      </div>

      {/* Active Account Lock / Credit Alerts */}
      {hasAnyLock && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div className="text-xs space-y-1">
              <p className="font-bold text-foreground">Account Restriction Active</p>
              <p className="text-muted-foreground leading-snug">
                {[
                  locks.booking_lock && "New bookings locked by Central Lab",
                  locks.credit_booking_lock && "Credit bookings disabled (positive balance required)",
                  locks.report_lock && "Report download/print locked",
                  wallet && Number(wallet.wallet_balance || 0) < 0 && `Wallet overdue: ₹${Math.abs(Number(wallet.wallet_balance)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
          {canWallet && (
            <Link
              href="/dashboard/wallet"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold shrink-0"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Manage Wallet</span>
            </Link>
          )}
        </div>
      )}

      {/* Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Today&apos;s Bookings</span>
            <FlaskConical className="h-4 w-4 text-primary" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-foreground mt-2 tabular-nums">{counts.today}</p>
          <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/60 flex items-center justify-between tabular-nums">
            <span>This Month:</span>
            <span className="font-semibold text-foreground">{counts.month} cases</span>
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">In Processing &amp; Sample Due</span>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-foreground mt-2 tabular-nums">
            {counts.pending + counts.sample_pending}
          </p>
          <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/60 flex items-center justify-between tabular-nums">
            <span>Sample Pending:</span>
            <span className="font-semibold text-amber-700 dark:text-amber-400">{counts.sample_pending}</span>
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Reports Finalized</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-foreground mt-2 tabular-nums">{counts.complete}</p>
          <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/60 flex items-center justify-between tabular-nums">
            <span>Partial Ready:</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">{counts.partial}</span>
          </p>
        </div>

        {canWallet && wallet ? (
          <Link
            href="/dashboard/wallet"
            className="bg-card border border-primary/35 hover:border-primary/70 rounded-xl p-4 sm:p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary">Wallet &amp; Credit</span>
              <Wallet className="h-4 w-4 text-primary" />
            </div>
            <p className={`text-2xl sm:text-3xl font-bold mt-2 tabular-nums ${Number(wallet.wallet_balance) < 0 ? "text-rose-600" : "text-foreground"}`}>
              ₹{Number(wallet.wallet_balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/60 flex items-center justify-between tabular-nums">
              <span>Credit Limit: ₹{Number(wallet.credit_limit || 0).toLocaleString("en-IN")}</span>
              <span className="font-semibold text-primary">Passbook &rarr;</span>
            </p>
          </Link>
        ) : (
          <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Total Cases</span>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-foreground mt-2 tabular-nums">{counts.total}</p>
            <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/60 flex items-center justify-between tabular-nums">
              <span>Rejected / Repeat:</span>
              <span className="font-semibold text-rose-600">{counts.rejected}</span>
            </p>
          </div>
        )}
      </div>

      {/* Main Operations Split: 5-Day Bookings Matrix + Pending Barcodes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 5-Day Daily Bookings Matrix */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">5-Day Daily Bookings Breakdown</h2>
              <p className="text-xs text-muted-foreground">Day-wise sample volume, report readiness, and billed value</p>
            </div>
            {canReports && (
              <Link href="/dashboard/reports" className="text-xs font-semibold text-primary hover:underline shrink-0">
                Open Reports &rarr;
              </Link>
            )}
          </div>

          <div className="space-y-3">
            {dailyBookings.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">No booking volume recorded in the past 5 days.</p>
            ) : (
              dailyBookings.map((day) => {
                const count = Number(day.bookings || 0);
                const complete = Number(day.completed || 0);
                const pct = Math.round((count / maxDailyCount) * 100);
                const completePct = count > 0 ? Math.round((complete / count) * 100) : 0;
                return (
                  <div key={day.date} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-foreground w-20 shrink-0">{day.label}</span>
                        <span className="text-[11px] text-muted-foreground font-mono hidden sm:inline">{day.weekday}</span>
                      </div>
                      <div className="flex items-center gap-4 shrink-0 tabular-nums font-mono">
                        <span className="text-muted-foreground">
                          <strong className="text-foreground">{count}</strong> booked
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {complete} ready ({completePct}%)
                        </span>
                        <span className="font-semibold text-foreground w-20 text-right">
                          ₹{Number(day.amount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden flex">
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{ width: `${Math.max(count > 0 ? 4 : 0, Math.round((complete / maxDailyCount) * 100))}%` }}
                      />
                      <div
                        className="h-full bg-amber-500/80 transition-all"
                        style={{ width: `${Math.max(0, pct - Math.round((complete / maxDailyCount) * 100))}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Pending & Critical Sample Barcodes */}
        <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                <Barcode className="h-4 w-4 text-primary" />
                <span>Pending Barcodes</span>
              </h2>
              <p className="text-xs text-muted-foreground">Samples awaiting receipt at central lab</p>
            </div>
            {canTodaySamples && (
              <Link href="/dashboard/today-samples" className="text-xs font-semibold text-primary hover:underline shrink-0">
                View All
              </Link>
            )}
          </div>

          <div className="flex-1 space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
            {pendingBarcodes.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground space-y-1">
                <CheckCircle2 className="h-6 w-6 mx-auto text-emerald-600 opacity-75" />
                <p className="font-medium text-foreground">All samples dispatched &amp; logged</p>
                <p>No pending specimen barcodes right now.</p>
              </div>
            ) : (
              pendingBarcodes.map((item) => (
                <div
                  key={item.report_id}
                  className="p-2.5 rounded-lg border border-border bg-muted/20 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{item.patient_name}</p>
                    <p className="text-[11px] font-mono text-muted-foreground truncate">
                      {item.custom_id} · {item.barcode}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-semibold shrink-0">
                    {item.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* RBAC-Gated Quick Actions Strip */}
      {quickActions.length > 0 && (
        <div
          className={`grid gap-4 ${
            quickActions.length === 1
              ? "grid-cols-1"
              : quickActions.length === 2
                ? "grid-cols-1 sm:grid-cols-2"
                : "grid-cols-1 sm:grid-cols-3"
          }`}
        >
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.href}
                href={act.href}
                className="p-4 rounded-xl bg-card border border-border hover:border-primary/50 transition-colors flex items-center gap-3.5 group"
              >
                <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center text-primary shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-foreground truncate">{act.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">{act.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
