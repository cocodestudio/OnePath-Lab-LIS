"use client";

import React from "react";
import DangerTriangleLinear from "@icons-d2/react/icons/danger-triangle-linear";
import InfoCircleLinear from "@icons-d2/react/icons/info-circle-linear";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Accessible confirmation dialog that replaces native window.confirm() across clinical actions.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const isDestructive = variant === "destructive";

  const handleConfirm = async () => {
    if (loading) return;
    await onConfirm();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!loading) onOpenChange(next); }}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border ${
                isDestructive
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : "border-primary/25 bg-primary/10 text-primary"
              }`}
            >
              {isDestructive ? (
                <DangerTriangleLinear strokeWidth={1.5} aria-hidden="true" className="h-5 w-5" />
              ) : (
                <InfoCircleLinear strokeWidth={1.5} aria-hidden="true" className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <DialogTitle className="text-base sm:text-lg pr-6">{title}</DialogTitle>
              {description && (
                <DialogDescription className="text-sm leading-relaxed">
                  {description}
                </DialogDescription>
              )}
            </div>
          </div>
        </DialogHeader>

        <DialogFooter className="gap-2 sm:gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDestructive ? "destructive" : "default"}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? "Processing..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
