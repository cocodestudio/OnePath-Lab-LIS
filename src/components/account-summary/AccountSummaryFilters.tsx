"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import Search from "@icons-d2/react/icons/magnifier-linear";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import Check from "@icons-d2/react/icons/check-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type AccountDirectoryItem,
  type AccountLedgerType,
  LEDGER_TYPE_OPTIONS,
  formatInrCurrency,
} from "@/lib/account-summary-export";
import { getTodayStr, getYesterdayStr, getStartOfMonthStr } from "@/lib/date-utils";

interface AccountSummaryFiltersProps {
  accounts: AccountDirectoryItem[];
  loadingAccounts: boolean;
  selectedAccountKey: string;
  onSelectAccountKey: (key: string) => void;
  startDate: string;
  onStartDateChange: (val: string) => void;
  endDate: string;
  onEndDateChange: (val: string) => void;
  ledgerType: AccountLedgerType;
  onLedgerTypeChange: (val: AccountLedgerType) => void;
  loading: boolean;
  onSearch: () => void;
  onRefreshAccounts: () => void;
}

function getRoleTextColor(role: string): string {
  switch (role) {
    case "B2B":
      return "text-amber-700 dark:text-amber-400";
    case "COLLECTION_CENTER":
    case "COLLECTION_CENTRE":
      return "text-sky-700 dark:text-sky-400";
    case "RECEPTIONIST":
      return "text-violet-700 dark:text-violet-400";
    case "MAIN_LAB":
    case "ADMIN":
    case "LAB_ADMIN":
    case "OWNER":
    case "PATHOLOGIST":
      return "text-emerald-700 dark:text-emerald-400";
    default:
      return "text-muted-foreground";
  }
}

export function AccountSummaryFilters({
  accounts,
  loadingAccounts,
  selectedAccountKey,
  onSelectAccountKey,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  ledgerType,
  onLedgerTypeChange,
  loading,
  onSearch,
  onRefreshAccounts,
}: AccountSummaryFiltersProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [accountQuery, setAccountQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.account_key === selectedAccountKey) || accounts[0] || null,
    [accounts, selectedAccountKey]
  );

  const filteredAccounts = useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) => {
      const hay = [
        a.code,
        a.name,
        a.centre_name,
        a.role,
        a.role_label,
        a.rbac_scope,
        a.email || "",
        a.phone || "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [accounts, accountQuery]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onKey);
    setTimeout(() => searchInputRef.current?.focus(), 20);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [dropdownOpen]);

  const applyPreset = (preset: "today" | "yesterday" | "this_month" | "last_month") => {
    const today = getTodayStr();
    if (preset === "today") {
      onStartDateChange(today);
      onEndDateChange(today);
      return;
    }
    if (preset === "yesterday") {
      const y = getYesterdayStr();
      onStartDateChange(y);
      onEndDateChange(y);
      return;
    }
    if (preset === "this_month") {
      onStartDateChange(getStartOfMonthStr());
      onEndDateChange(today);
      return;
    }
    const now = new Date();
    const firstLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    onStartDateChange(fmt(firstLastMonth));
    onEndDateChange(fmt(lastLastMonth));
  };

  return (
    <div className="rounded-lg bg-card border border-border p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/70">
        <div className="flex items-baseline gap-3">
          <h2 className="text-sm font-semibold text-foreground">
            Ledger Filters
          </h2>
          <span className="text-xs font-mono text-muted-foreground tabular-nums">
            {accounts.length} accounts
          </span>
        </div>

        {/* Date Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "today", label: "Today" },
            { id: "yesterday", label: "Yesterday" },
            { id: "this_month", label: "This Month" },
            { id: "last_month", label: "Last Month" },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id as "today" | "yesterday" | "this_month" | "last_month")}
              className="h-7 px-2.5 rounded border border-border bg-background hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer whitespace-nowrap"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
        {/* Account & RBAC Code Selector */}
        <div className="sm:col-span-2 lg:col-span-4 space-y-1.5 relative" ref={dropdownRef}>
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-foreground">
              Account / RBAC Code
            </label>
            <button
              type="button"
              onClick={onRefreshAccounts}
              disabled={loadingAccounts}
              title="Refresh accounts"
              className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingAccounts ? "animate-spin" : ""}`} />
              <span>Sync</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDropdownOpen((o) => !o)}
            className="w-full h-10 px-3 rounded-md border border-input bg-background hover:border-foreground/30 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <div className="min-w-0 flex items-center gap-2 flex-1">
              {selectedAccount ? (
                <>
                  <span className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs font-medium border border-border shrink-0 whitespace-nowrap">
                    {selectedAccount.code}
                  </span>
                  <span className="text-sm font-medium text-foreground truncate">
                    {selectedAccount.name}
                  </span>
                </>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {loadingAccounts ? "Loading accounts" : "Select account"}
                </span>
              )}
            </div>
            <ChevronDown
              className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-lg border border-border bg-card shadow-lg overflow-hidden">
              <div className="p-2 border-b border-border/70 bg-muted/30">
                <div className="relative">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={accountQuery}
                    onChange={(e) => setAccountQuery(e.target.value)}
                    placeholder="Search code, name, or role"
                    className="w-full h-8 pl-8 pr-3 text-xs rounded border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-border/50">
                {filteredAccounts.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No matching account found
                  </div>
                ) : (
                  filteredAccounts.map((acc) => {
                    const isSelected = acc.account_key === selectedAccountKey;
                    return (
                      <button
                        key={acc.account_key}
                        type="button"
                        onClick={() => {
                          onSelectAccountKey(acc.account_key);
                          setDropdownOpen(false);
                          setAccountQuery("");
                        }}
                        className={`w-full px-3 py-2.5 text-left flex items-start justify-between gap-3 hover:bg-muted/60 transition-colors cursor-pointer ${
                          isSelected ? "bg-muted/50" : ""
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs font-medium border border-border shrink-0 whitespace-nowrap">
                              {acc.code}
                            </span>
                            <span className="text-sm font-medium text-foreground truncate">
                              {acc.name}
                            </span>
                            {acc.status === "suspended" && (
                              <span className="text-xs font-medium text-rose-600 dark:text-rose-400 shrink-0">
                                Suspended
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            <span className={`font-medium ${getRoleTextColor(acc.role)}`}>
                              {acc.role_label}
                            </span>
                            <span>·</span>
                            <span>{acc.rbac_scope}</span>
                            {acc.wallet_balance !== null && acc.wallet_balance !== undefined && acc.role === "B2B" && (
                              <>
                                <span>·</span>
                                <span className="font-mono text-foreground tabular-nums">
                                  Wallet {formatInrCurrency(acc.wallet_balance)}
                                </span>
                              </>
                            )}
                            {acc.email && (
                              <>
                                <span>·</span>
                                <span className="truncate">{acc.email}</span>
                              </>
                            )}
                          </div>
                        </div>
                        {isSelected && <Check className="h-4 w-4 text-primary shrink-0 mt-1" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Start Date */}
        <div className="space-y-1.5 lg:col-span-2">
          <label htmlFor="acc-summary-start" className="text-xs font-medium text-foreground block">
            Start Date
          </label>
          <input
            id="acc-summary-start"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {/* End Date */}
        <div className="space-y-1.5 lg:col-span-2">
          <label htmlFor="acc-summary-end" className="text-xs font-medium text-foreground block">
            End Date
          </label>
          <input
            id="acc-summary-end"
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {/* Ledger Type / Status */}
        <div className="space-y-1.5 lg:col-span-2">
          <label className="text-xs font-medium text-foreground block">
            Ledger Status
          </label>
          <Select value={ledgerType} onValueChange={(v) => onLedgerTypeChange(v as AccountLedgerType)}>
            <SelectTrigger className="w-full h-10 text-sm bg-background">
              <SelectValue placeholder="Select ledger type" />
            </SelectTrigger>
            <SelectContent>
              {LEDGER_TYPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* View Summary Action */}
        <div className="sm:col-span-2 lg:col-span-2">
          <button
            type="button"
            onClick={onSearch}
            disabled={loading}
            className="w-full h-10 px-4 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>Search</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
