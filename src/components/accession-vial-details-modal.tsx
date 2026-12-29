"use client";

import React, { useState } from "react";
import Printer from "@icons-d2/react/icons/printer-linear";
import Copy from "@icons-d2/react/icons/copy-linear";
import Check from "@icons-d2/react/icons/check-linear";
import Barcode from "@icons-d2/react/icons/barcode-linear";
import Edit2 from "@icons-d2/react/icons/pen-linear";
import TestTube2 from "@icons-d2/react/vadivam/icons/test-tube";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BarcodeSVG } from "@/components/barcode-svg";
import {
  resolvePatientVialBarcodes,
  type VialBarcodeEntry,
} from "@/lib/accession-vial-utils";

interface AccessionVialDetailsModalProps {
  patient: any | null;
  open: boolean;
  onClose: () => void;
  onPrintSingleVial: (patient: any, entry: VialBarcodeEntry) => void;
  onPrintAllVials: (patient: any) => void;
  onEditBarcodes: (patient: any) => void;
}

export function AccessionVialDetailsModal({
  patient,
  open,
  onClose,
  onPrintSingleVial,
  onPrintAllVials,
  onEditBarcodes,
}: AccessionVialDetailsModalProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (!patient) return null;

  const rep = patient.reports?.[0];
  const pid =
    rep?.custom_id ||
    rep?.customId ||
    patient.custom_id ||
    patient.customId ||
    "-";
  const entries = resolvePatientVialBarcodes(patient);

  const handleCopyCode = (code: string) => {
    try {
      navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {}
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[88vh] flex flex-col p-0 overflow-hidden rounded-2xl">
        <DialogHeader className="px-5 pt-5 pb-3.5 border-b border-border bg-muted/20">
          <div className="flex items-start justify-between gap-3 pr-6">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 mt-0.5">
                <TestTube2 className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-foreground truncate">
                  Vial-Wise Barcode Breakdown
                </DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  <strong className="text-foreground">{patient.name}</strong> &bull;{" "}
                  <span className="font-mono">{pid}</span> &bull; {patient.age}y /{" "}
                  {patient.gender}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20 shrink-0">
              {entries.length} {entries.length === 1 ? "Vial" : "Vials"}
            </span>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-2">
              <Barcode className="h-7 w-7 text-muted-foreground mx-auto" />
              <p className="text-sm font-semibold text-foreground">
                No barcodes assigned yet
              </p>
              <p className="text-xs text-muted-foreground">
                Assign barcodes manually or click Print to auto-generate separate barcodes for each required vacutainer.
              </p>
            </div>
          ) : (
            entries.map((entry, idx) => (
              <div
                key={`${entry.vialKey}-${entry.barcode}-${idx}`}
                className="rounded-xl border border-border bg-card p-3.5 sm:p-4 shadow-2xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  {/* Left: Color-coded Vial Metadata */}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="h-3 w-3 rounded-full ring-2 ring-background shadow-2xs shrink-0"
                        style={{ backgroundColor: entry.capColor }}
                      />
                      <span className="text-sm font-bold text-foreground">
                        {entry.vialLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${entry.accentBg} ${entry.accentBorder} ${entry.accentText}`}
                      >
                        {entry.capLabel}
                      </span>
                    </div>

                    <div className="text-xs text-muted-foreground space-y-0.5">
                      <p>
                        <strong className="text-foreground/80">Specimen:</strong>{" "}
                        {entry.specimenType}
                      </p>
                      <p>
                        <strong className="text-foreground/80">Additive:</strong>{" "}
                        {entry.additive}
                      </p>
                      <p>
                        <strong className="text-foreground/80">Department:</strong>{" "}
                        {entry.department}
                      </p>
                    </div>
                  </div>

                  {/* Right: Vector Barcode Preview + Actions */}
                  <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                    <div className="px-3 py-2 rounded-lg bg-white border border-border/90 flex flex-col items-center">
                      <BarcodeSVG
                        value={entry.barcode}
                        width={1.15}
                        height={28}
                        fontSize={9.5}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopyCode(entry.barcode)}
                        className="h-7 px-2.5 text-[11px] font-semibold gap-1 cursor-pointer"
                      >
                        {copiedCode === entry.barcode ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>{entry.barcode}</span>
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onPrintSingleVial(patient, entry)}
                        className="h-7 px-2.5 text-[11px] font-semibold gap-1 text-primary border-primary/30 hover:bg-primary/10 cursor-pointer"
                      >
                        <Printer className="h-3 w-3" />
                        <span>Print</span>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Tests Assigned to this Vial */}
                <div className="pt-2 border-t border-border/60">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                    Tests in this Vial ({entry.tests.length})
                  </p>
                  {entry.tests.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {entry.tests.map((testName) => (
                        <span
                          key={testName}
                          className="px-2 py-0.5 rounded-md bg-muted border border-border text-[11px] font-medium text-foreground"
                        >
                          {testName}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground italic">
                      Linked specimen vial for this patient order
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <DialogFooter className="px-5 py-3.5 border-t border-border bg-muted/20 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onClose();
              onEditBarcodes(patient);
            }}
            className="gap-1.5 cursor-pointer mr-auto"
          >
            <Edit2 className="h-3.5 w-3.5" />
            <span>Edit Barcodes</span>
          </Button>
          <Button type="button" variant="outline" onClick={onClose} className="cursor-pointer">
            Close
          </Button>
          <Button
            type="button"
            onClick={() => onPrintAllVials(patient)}
            className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>
              {entries.length > 1
                ? `Print All Separately (${entries.length} Stickers)`
                : "Print Barcode Sticker"}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
