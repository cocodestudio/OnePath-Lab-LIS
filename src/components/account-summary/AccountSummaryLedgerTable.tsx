"use client";

import React from "react";
import Download from "@icons-d2/react/icons/download-linear";
import Search from "@icons-d2/react/icons/magnifier-linear";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import {
  type AccountSummaryMetrics,
  type AccountSummaryRow,
  formatInrCurrency,
  formatInrNumber,
} from "@/lib/account-summary-export";

interface AccountSummaryLedgerTableProps {
  rows: AccountSummaryRow[];
  summary: AccountSummaryMetrics;
  pagination: {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  };
  searchText: string;
  onSearchTextChange: (val: string) => void;
  onPageChange: (page: number) => void;
  onDownloadCsv: () => void;
  exporting: boolean;
  loading: boolean;
}

function StatusText({ status, mode }: { status: string; mode?: string }) {
  const s = String(status || "").toUpperCase();
  let dotColor = "bg-sky-600";
  let textColor = "text-sky-700 dark:text-sky-400";

  if (s === "PAID" || s === "CREDIT") {
    dotColor = "bg-emerald-600";
    textColor = "text-emerald-700 dark:text-emerald-400";
  } else if (s === "UNPAID" || s === "DEBIT") {
    dotColor = "bg-rose-600";
    textColor = "text-rose-600 dark:text-rose-400";
  } else if (s === "PARTIAL") {
    dotColor = "bg-amber-600";
    textColor = "text-amber-700 dark:text-amber-400";
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className={`h-1.5 w-1.5 rounded-sm shrink-0 ${dotColor}`} />
      <span className={`text-xs font-medium ${textColor}`}>{s || "INFO"}</span>
      {mode && <span className="text-xs text-muted-foreground">· {mode}</span>}
    </span>
  );
}

export function AccountSummaryLedgerTable({
  rows,
  summary,
  pagination,
  searchText,
  onSearchTextChange,
  onPageChange,
  onDownloadCsv,
  exporting,
  loading,
}: AccountSummaryLedgerTableProps) {
  const startRow = pagination.total === 0 ? 0 : (pagination.current_page - 1) * pagination.per_page + 1;
  const endRow = Math.min(pagination.total, pagination.current_page * pagination.per_page);

  return (
    <div className="rounded-lg bg-card border border-border overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h3 className="text-sm font-semibold text-foreground">
            Ledger Transactions
          </h3>
          <span className="text-xs font-mono text-muted-foreground tabular-nums">
            {pagination.total} records
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 sm:w-60">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => onSearchTextChange(e.target.value)}
              placeholder="Search"
              className="w-full h-9 pl-9 pr-3 rounded-md border border-input bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDownloadCsv}
              disabled={exporting || pagination.total === 0}
              className="flex-1 sm:flex-initial h-9 px-3.5 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>Download CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop & Tablet Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-muted/50 border-b border-border text-xs font-medium text-muted-foreground">
              <th className="px-3 py-2.5 whitespace-nowrap">#</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Date</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Code</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Centre</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Reference</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Patient</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Mobile</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Age/Sex</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Doctor</th>
              <th className="px-3 py-2.5 min-w-[180px]">Tests</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Barcode</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Bill</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Debit</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Credit</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Due</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Open Bal</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Close Bal</th>
              <th className="px-3 py-2.5 min-w-[160px]">Remarks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={19} className="px-4 py-12 text-center text-muted-foreground">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span>Loading ledger</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={19} className="px-4 py-12 text-center text-muted-foreground">
                  No matching transactions found for this account and date range
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={`${row.s_no}-${row.reference}`} className="hover:bg-muted/30 transition-colors">
                  <td className="px-3 py-2.5 font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                    {row.s_no}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-medium text-foreground tabular-nums">{row.date_formatted}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">{row.datetime_formatted}</div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="px-1.5 py-0.5 rounded bg-muted font-mono text-xs font-medium text-foreground border border-border">
                      {row.code}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 max-w-[170px] truncate text-foreground" title={row.centre_name}>
                    {row.centre_name}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-foreground whitespace-nowrap">
                    {row.reference}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-foreground whitespace-nowrap">
                    {row.patient_name}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                    {row.mobile}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">
                    {row.age_sex}
                  </td>
                  <td className="px-3 py-2.5 max-w-[150px] truncate text-foreground" title={row.doctor_name}>
                    {row.doctor_name}
                  </td>
                  <td className="px-3 py-2.5 max-w-[220px] truncate text-muted-foreground" title={row.test_list}>
                    {row.test_list}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground whitespace-nowrap">
                    {row.barcode_id}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground whitespace-nowrap">
                    {formatInrNumber(row.bill_amount)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap">
                    {row.debit > 0 ? `-${formatInrNumber(row.debit)}` : "-"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {row.credit > 0 ? `+${formatInrNumber(row.credit)}` : "-"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {row.due_amount > 0 ? (
                      <span className="text-rose-600 dark:text-rose-400 font-medium">
                        {formatInrNumber(row.due_amount)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">0.00</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <StatusText status={row.status} mode={row.payment_mode} />
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                      row.opening_balance < 0 ? "text-rose-600 dark:text-rose-400" : "text-foreground"
                    }`}
                  >
                    {formatInrNumber(row.opening_balance)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                      row.closing_balance < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {formatInrNumber(row.closing_balance)}
                  </td>
                  <td className="px-3 py-2.5 max-w-[200px] truncate text-muted-foreground" title={row.remarks}>
                    {row.remarks}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile View */}
      <div className="md:hidden divide-y divide-border/70">
        {loading && rows.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin inline mr-2 text-primary" />
            Loading ledger
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            No matching transactions found for this account and date range
          </div>
        ) : (
          rows.map((row) => (
            <div key={`mob-${row.s_no}-${row.reference}`} className="p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-muted-foreground tabular-nums">#{row.s_no}</span>
                    <span className="px-1.5 py-0.5 rounded bg-muted font-mono font-medium border border-border">
                      {row.code}
                    </span>
                    <span className="font-mono font-medium text-foreground">{row.reference}</span>
                  </div>
                  <p className="font-semibold text-sm text-foreground truncate">{row.patient_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.datetime_formatted} · {row.centre_name}
                  </p>
                </div>
                <StatusText status={row.status} />
              </div>

              {row.event_type === "BILL" && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs bg-muted/30 rounded-md p-2.5">
                  <div>
                    <span className="text-muted-foreground">Mobile: </span>
                    <span className="font-mono text-foreground">{row.mobile}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Age/Sex: </span>
                    <span className="text-foreground">{row.age_sex}</span>
                  </div>
                  <div className="col-span-2 truncate">
                    <span className="text-muted-foreground">Doctor: </span>
                    <span className="text-foreground">{row.doctor_name}</span>
                  </div>
                  <div className="col-span-2 line-clamp-2">
                    <span className="text-muted-foreground">Tests: </span>
                    <span className="text-foreground">{row.test_list}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded border border-border px-2.5 py-1.5">
                  <div className="text-xs text-muted-foreground">Debit</div>
                  <div className="font-mono font-medium tabular-nums text-rose-600 dark:text-rose-400">
                    {row.debit > 0 ? `-${formatInrNumber(row.debit)}` : "0.00"}
                  </div>
                </div>
                <div className="rounded border border-border px-2.5 py-1.5">
                  <div className="text-xs text-muted-foreground">Credit</div>
                  <div className="font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                    {row.credit > 0 ? `+${formatInrNumber(row.credit)}` : "0.00"}
                  </div>
                </div>
                <div className="rounded border border-border px-2.5 py-1.5">
                  <div className="text-xs text-muted-foreground">Close Bal</div>
                  <div
                    className={`font-mono font-medium tabular-nums ${
                      row.closing_balance < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-foreground"
                    }`}
                  >
                    {formatInrNumber(row.closing_balance)}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      <div className="px-4 py-3 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-muted-foreground">
        <div className="tabular-nums">
          Showing <span className="font-medium text-foreground">{startRow}</span> to{" "}
          <span className="font-medium text-foreground">{endRow}</span> of{" "}
          <span className="font-medium text-foreground">{pagination.total}</span> entries
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pagination.current_page <= 1 || loading}
            onClick={() => onPageChange(pagination.current_page - 1)}
            className="h-8 px-2.5 rounded border border-border bg-background hover:bg-muted disabled:opacity-40 inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Prev</span>
          </button>
          <span className="px-2 font-medium text-foreground tabular-nums whitespace-nowrap">
            Page {pagination.current_page} of {pagination.last_page}
          </span>
          <button
            type="button"
            disabled={pagination.current_page >= pagination.last_page || loading}
            onClick={() => onPageChange(pagination.current_page + 1)}
            className="h-8 px-2.5 rounded border border-border bg-background hover:bg-muted disabled:opacity-40 inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Net Business Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-4 border-t border-border bg-muted/40 text-xs divide-y sm:divide-y-0 sm:divide-x divide-border">
        <div className="px-4 py-3 font-semibold text-foreground flex items-center justify-between sm:justify-start">
          <span>Net Business</span>
          <span className="sm:hidden font-mono tabular-nums">{formatInrCurrency(summary.net_business)}</span>
        </div>
        <div className="px-4 py-3 flex items-center justify-between">
          <span className="text-muted-foreground">Total Debit</span>
          <span className="font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
            -{formatInrNumber(summary.total_debit)}
          </span>
        </div>
        <div className="px-4 py-3 flex items-center justify-between">
          <span className="text-muted-foreground">Total Credit</span>
          <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            +{formatInrNumber(summary.total_credit)}
          </span>
        </div>
        <div className="px-4 py-3 flex items-center justify-between">
          <span className="text-muted-foreground">Net / Due</span>
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {formatInrCurrency(summary.net_business)} · Due {formatInrNumber(summary.due_amount)}
          </span>
        </div>
      </div>
    </div>
  );
}
