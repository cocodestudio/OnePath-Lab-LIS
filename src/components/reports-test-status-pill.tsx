"use client";

import React from "react";
import type { ClinicalTestStatus } from "@/lib/report-test-status";

interface ReportsTestStatusPillProps {
  status: ClinicalTestStatus | string;
  hasAbnormal?: boolean;
  compact?: boolean;
}

export function ReportsTestStatusPill({ status, hasAbnormal = false, compact = false }: ReportsTestStatusPillProps) {
  const norm = String(status || "NEW").toUpperCase();
  const base = compact
    ? "inline-flex items-center gap-1 whitespace-nowrap px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border"
    : "inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide border";

  const statusBadge =
    norm === "APPROVED" || norm === "COMPLETED" ? (
      <span className={`${base} bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25`}>
        <span>APPROVED</span>
      </span>
    ) : norm === "FINAL" ? (
      <span className={`${base} bg-blue-500/12 text-blue-700 dark:text-blue-400 border-blue-500/25`}>
        <span>FINAL</span>
      </span>
    ) : norm === "IN_PROGRESS" ? (
      <span className={`${base} bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30`}>
        <span>IN PROGRESS</span>
      </span>
    ) : (
      <span className={`${base} bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25`}>
        <span>NEW</span>
      </span>
    );

  if (!hasAbnormal) return statusBadge;

  return (
    <span className="inline-flex items-center gap-1 flex-wrap">
      {statusBadge}
      <span
        className={`${base} bg-destructive/10 text-destructive border-destructive/25`}
        title="Contains abnormal value(s)"
      >
        Abnormal
      </span>
    </span>
  );
}
