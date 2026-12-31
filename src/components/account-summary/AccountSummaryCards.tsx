"use client";

import React from "react";
import {
  type AccountDirectoryItem,
  type AccountSummaryMetrics,
  formatInrCurrency,
} from "@/lib/account-summary-export";

interface AccountSummaryCardsProps {
  selectedAccount: AccountDirectoryItem;
  periodLabel: string;
  ledgerType: string;
  summary: AccountSummaryMetrics;
}

export function AccountSummaryCards({
  selectedAccount,
  summary,
}: AccountSummaryCardsProps) {
  const isClosingNegative = summary.closing_balance < 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="rounded-lg bg-card border border-border p-4 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Booking / Billed</p>
        <p className="text-xl font-semibold font-mono tabular-nums text-foreground">
          {formatInrCurrency(summary.booking_amount)}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {summary.bill_count} bills · Discount {formatInrCurrency(summary.discount_amount)}
        </p>
      </div>

      <div className="rounded-lg bg-card border border-border p-4 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Paid &amp; Credits</p>
        <p className="text-xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
          {formatInrCurrency(summary.total_credit)}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {summary.paid_count} paid · Deposits {formatInrCurrency(summary.deposit_amount)}
        </p>
      </div>

      <div className="rounded-lg bg-card border border-border p-4 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Unpaid / Pending Due</p>
        <p
          className={`text-xl font-semibold font-mono tabular-nums ${
            summary.due_amount > 0 ? "text-rose-600 dark:text-rose-400" : "text-foreground"
          }`}
        >
          {formatInrCurrency(summary.due_amount)}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {summary.unpaid_count} unpaid · {summary.partial_count} partial
        </p>
      </div>

      <div className="rounded-lg bg-card border border-border p-4 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          Closing Balance ({selectedAccount.code})
        </p>
        <p
          className={`text-xl font-semibold font-mono tabular-nums ${
            isClosingNegative
              ? "text-rose-600 dark:text-rose-400"
              : "text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {formatInrCurrency(summary.closing_balance)}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          Opening {formatInrCurrency(summary.opening_balance)}
        </p>
      </div>
    </div>
  );
}
