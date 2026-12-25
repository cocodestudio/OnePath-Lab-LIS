"use client";

import React from "react";
import FileTextLinear from "@icons-d2/react/icons/file-text-linear";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number | string; "aria-hidden"?: boolean | "true" | "false" }>;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Shared clinical empty-state panel with calm neutral framing and optional recovery action.
 */
export function EmptyState({
  title,
  description,
  icon: Icon = FileTextLinear,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-4 py-10 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
        <Icon strokeWidth={1.5} className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm sm:text-base font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
