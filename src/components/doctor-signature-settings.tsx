"use client";

import React from "react";
import PenTool from "@icons-d2/react/icons/pen-2-linear";
import Upload from "@icons-d2/react/icons/upload-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import Check from "@icons-d2/react/icons/check-linear";
import AlignLeft from "@icons-d2/react/icons/align-left-linear";
import AlignCenter from "@icons-d2/react/icons/align-horizontal-center-linear";
import AlignRight from "@icons-d2/react/icons/align-right-linear";
import Layers from "@icons-d2/react/icons/layers-linear";
import {
  ALL_SIGNATURE_DEPARTMENTS,
  type DoctorSignatureConfig,
  type ReportLayoutSettings,
  resolveSignatureUrl,
} from "@/lib/report-settings";
import { A4_H, A4_W } from "@/components/report-sheet";

interface DoctorSignatureSettingsProps {
  layoutSettings: ReportLayoutSettings;
  footerHeight: number;
  marginLeft: number;
  marginRight: number;
  availableDepartments?: string[];
  rawUploadedSigMap: Record<number, string>;
  sigSensitivityMap: Record<number, number>;
  processingSigIdx: number | null;
  onUpdateLayoutSettings: React.Dispatch<React.SetStateAction<ReportLayoutSettings>>;
  onUpdateDoctorSig: (sigIndex: number, updates: Partial<DoctorSignatureConfig>) => void;
  onUploadSignature: (e: React.ChangeEvent<HTMLInputElement>, sigIndex: number) => void;
  onReprocessSignature: (threshold: number, sigIndex: number) => void;
  onAddDoctorSig: () => void;
  onRemoveDoctorSig: (sigIndex: number) => void;
  onClearRawUploadedSig: (sigIndex: number) => void;
}

export function DoctorSignatureSettings({
  layoutSettings,
  footerHeight,
  marginLeft,
  marginRight,
  availableDepartments = [],
  rawUploadedSigMap,
  sigSensitivityMap,
  processingSigIdx,
  onUpdateLayoutSettings,
  onUpdateDoctorSig,
  onUploadSignature,
  onReprocessSignature,
  onAddDoctorSig,
  onRemoveDoctorSig,
  onClearRawUploadedSig,
}: DoctorSignatureSettingsProps) {
  const signatures =
    Array.isArray(layoutSettings.doctorSignatures) && layoutSettings.doctorSignatures.length > 0
      ? layoutSettings.doctorSignatures
      : [layoutSettings.doctorSignature];

  const departmentChoices = React.useMemo(() => {
    const merged = new Set<string>(ALL_SIGNATURE_DEPARTMENTS);
    availableDepartments.forEach((d) => {
      const trimmed = String(d || "").trim();
      if (trimmed) merged.add(trimmed);
    });
    signatures.forEach((s) => {
      (s.departments || []).forEach((d) => {
        const trimmed = String(d || "").trim();
        if (trimmed) merged.add(trimmed);
      });
    });
    return Array.from(merged);
  }, [availableDepartments, signatures]);

  const snapSignatureToFooter = (sigIndex: number, sig: DoctorSignatureConfig, pos: "left" | "center" | "right") => {
    const w = Math.max(80, sig.width || 130);
    const sigBoxW = Math.max(w, 160);
    const safeY = Math.max(120, Math.min(A4_H - 95, A4_H - Math.max(40, footerHeight) - 82));
    const safeX =
      pos === "left"
        ? Math.max(12, marginLeft)
        : pos === "center"
          ? Math.round((A4_W - sigBoxW) / 2)
          : Math.max(12, A4_W - marginRight - sigBoxW - 12);

    onUpdateDoctorSig(sigIndex, {
      alignment: pos,
      customX: safeX,
      customY: safeY,
    });
  };

  const resetSignaturePosition = (sigIndex: number) => {
    onUpdateDoctorSig(sigIndex, {
      customX: null,
      customY: null,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
      alignment: sigIndex % 2 === 0 ? "left" : "right",
    });
  };

  const toggleDepartmentForSig = (sigIndex: number, sig: DoctorSignatureConfig, dept: string) => {
    const current = Array.isArray(sig.departments) ? sig.departments : [];
    const exists = current.some((d) => d.toLowerCase() === dept.toLowerCase());
    const next = exists
      ? current.filter((d) => d.toLowerCase() !== dept.toLowerCase())
      : [...current, dept];
    onUpdateDoctorSig(sigIndex, {
      departmentMode: "SELECTED",
      departments: next,
    });
  };

  return (
    <div className="p-4 sm:p-6 bg-card border border-border/90 rounded-2xl shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <PenTool className="h-5 w-5 text-primary shrink-0" />
            <h2 className="text-base font-bold text-foreground">Doctor Digital Signatures</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 shrink-0 whitespace-nowrap">
              {signatures.length} Doctor{signatures.length > 1 ? "s" : ""}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Add doctors, assign departments (e.g. Hematology only vs Biochemistry + Hematology), and drag signatures directly on the Live Preview.
          </p>
        </div>
      </div>

      {/* Interactive Drag Guide & Simple Global Options */}
      <div className="space-y-3">
        <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs text-foreground flex items-center justify-between gap-3">
          <span>
            <strong>Direct Drag-and-Drop:</strong> Grab any signature directly inside the <strong>A4 Preview</strong> (right side) and drop it anywhere — footer or body.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-start gap-3 p-3 rounded-xl border border-border/80 bg-muted/20 hover:bg-muted/40 cursor-pointer transition-all select-none">
            <input
              type="checkbox"
              checked={Boolean(
                layoutSettings.signatureSettings?.printOnEveryPage || layoutSettings.signaturePrintOnEveryPage
              )}
              onChange={(e) => {
                const checked = e.target.checked;
                onUpdateLayoutSettings((prev) => ({
                  ...prev,
                  signatureSettings: {
                    ...prev.signatureSettings,
                    printOnEveryPage: checked,
                  },
                  signaturePrintOnEveryPage: checked,
                }));
              }}
              className="mt-0.5 h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
            />
            <div>
              <span className="text-xs font-bold text-foreground block">Print on Every Page</span>
              <span className="text-[11px] text-muted-foreground">Off = last page (or section page) only</span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-xl border border-border/80 bg-muted/20 hover:bg-muted/40 cursor-pointer transition-all select-none">
            <input
              type="checkbox"
              checked={Boolean(
                layoutSettings.signatureSettings?.showSignatureOnly || layoutSettings.showSignatureOnly
              )}
              onChange={(e) => {
                const checked = e.target.checked;
                onUpdateLayoutSettings((prev) => ({
                  ...prev,
                  signatureSettings: {
                    ...prev.signatureSettings,
                    showSignatureOnly: checked,
                  },
                  showSignatureOnly: checked,
                }));
              }}
              className="mt-0.5 h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
            />
            <div>
              <span className="text-xs font-bold text-foreground block">Show Signature Image Only</span>
              <span className="text-[11px] text-muted-foreground">Hide printed name, degree &amp; reg. no.</span>
            </div>
          </label>
        </div>
      </div>

      {/* Doctor Signature Cards */}
      <div className="space-y-4">
        {signatures.map((sig, sigIndex) => {
          const rawSig = rawUploadedSigMap[sigIndex] || null;
          const sens = sigSensitivityMap[sigIndex] ?? 210;
          const isProcessingThisSig = processingSigIdx === sigIndex;
          const resolvedImg = resolveSignatureUrl(sig.imageUrl);
          const deptMode = sig.departmentMode === "SELECTED" ? "SELECTED" : "ALL";
          const selectedDepts = Array.isArray(sig.departments) ? sig.departments : [];
          const hasCustomCoords = typeof sig.customX === "number" && typeof sig.customY === "number";

          return (
            <div
              key={sig.id || `doc-sig-${sigIndex}`}
              className="p-4 sm:p-5 rounded-2xl border border-border bg-card/70 shadow-xs space-y-4"
            >
              {/* Top Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border/70 pb-3">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-black flex items-center justify-center shrink-0">
                    {sigIndex + 1}
                  </span>
                  <span className="font-bold text-sm text-foreground truncate">
                    {sig.name || `Doctor #${sigIndex + 1}`}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-muted border border-border text-muted-foreground">
                    {deptMode === "ALL" || selectedDepts.length === 0
                      ? "All Departments"
                      : selectedDepts.length <= 2
                        ? selectedDepts.join(", ")
                        : `${selectedDepts.length} Departments`}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <label className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-border bg-background hover:bg-muted/40 cursor-pointer text-xs font-bold select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(sig.enabled)}
                      onChange={(e) => onUpdateDoctorSig(sigIndex, { enabled: e.target.checked })}
                      className="h-3.5 w-3.5 rounded border-border text-primary accent-primary cursor-pointer"
                    />
                    <span>Show on Report</span>
                  </label>

                  {signatures.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveDoctorSig(sigIndex)}
                      className="p-1.5 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      title="Delete Doctor Signature"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Image + Metadata */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                {/* Signature Image Upload */}
                <div className="md:col-span-5 space-y-2.5">
                  <label className="text-xs font-bold text-foreground block">Signature Image (Auto-Cutout)</label>
                  {resolvedImg ? (
                    <div className="space-y-2">
                      <div
                        className="relative rounded-xl border border-primary/40 p-3 flex items-center justify-center min-h-[96px] overflow-hidden"
                        style={{
                          backgroundImage:
                            "linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)",
                          backgroundSize: "14px 14px",
                          backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0px",
                          backgroundColor: "#ffffff",
                        }}
                      >
                        <img
                          src={resolvedImg}
                          alt={sig.name || `Doctor #${sigIndex + 1}`}
                          className="max-h-20 max-w-full object-contain"
                        />
                        <span className="absolute top-1.5 right-1.5 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-xs shrink-0 whitespace-nowrap">
                          Transparent PNG
                        </span>
                        {isProcessingThisSig && (
                          <div className="absolute inset-0 bg-background/70 flex items-center justify-center">
                            <Loader2 className="h-5 w-5 animate-spin text-primary" />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="flex-1 text-center py-1.5 rounded-lg border border-border bg-background hover:bg-muted text-[11px] font-bold cursor-pointer">
                          Replace PNG/JPG
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => onUploadSignature(e, sigIndex)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            onClearRawUploadedSig(sigIndex);
                            onUpdateDoctorSig(sigIndex, { imageUrl: null });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 text-[11px] font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>

                      {rawSig && (
                        <div className="space-y-1 p-2 rounded-lg bg-muted/40 border border-border/70">
                          <div className="flex justify-between text-[10.5px] font-semibold">
                            <span>White Cutout Cleanup</span>
                            <span className="font-mono text-primary">{sens}</span>
                          </div>
                          <input
                            type="range"
                            min="140"
                            max="245"
                            value={sens}
                            onChange={(e) => onReprocessSignature(Number(e.target.value), sigIndex)}
                            className="w-full h-1.5 accent-primary cursor-pointer"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-border hover:border-primary/60 hover:bg-primary/5 transition-all rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer gap-1.5">
                      <Upload className="h-5 w-5 text-primary" />
                      <span className="text-xs font-bold text-foreground">Upload Signature</span>
                      <span className="text-[10.5px] text-muted-foreground">White paper removes automatically</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => onUploadSignature(e, sigIndex)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {/* Doctor Info Fields */}
                <div className="md:col-span-7 space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">Doctor Full Name</label>
                    <input
                      type="text"
                      value={sig.name}
                      onChange={(e) => onUpdateDoctorSig(sigIndex, { name: e.target.value })}
                      placeholder="Dr. S. K. Mukherjee"
                      className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm font-semibold focus:border-primary outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-foreground">Designation &amp; Degree</label>
                      <input
                        type="text"
                        value={sig.designation}
                        onChange={(e) => onUpdateDoctorSig(sigIndex, { designation: e.target.value })}
                        placeholder="Consultant Pathologist, MD"
                        className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm font-semibold focus:border-primary outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-foreground">Medical Council Reg. No</label>
                      <input
                        type="text"
                        value={sig.registrationNo || ""}
                        onChange={(e) => onUpdateDoctorSig(sigIndex, { registrationNo: e.target.value })}
                        placeholder="Reg. No: 48291/MCI"
                        className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm font-semibold focus:border-primary outline-none"
                      />
                    </div>
                  </div>

                  {/* Size & Quick Snap */}
                  <div className="p-3 rounded-xl bg-muted/25 border border-border/70 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Signature Size (Width)</span>
                      <span className="font-mono text-primary bg-primary/10 px-2 py-0.5 rounded">
                        {sig.width || 130} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min="60"
                      max="260"
                      step="5"
                      value={sig.width || 130}
                      onChange={(e) => onUpdateDoctorSig(sigIndex, { width: Number(e.target.value) })}
                      className="w-full h-1.5 accent-primary cursor-pointer"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {hasCustomCoords
                          ? `Custom Pos: X ${Math.round(sig.customX!)}px, Y ${Math.round(sig.customY!)}px`
                          : "Standard Position (Drag on preview to move)"}
                      </span>
                      <div className="flex items-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => snapSignatureToFooter(sigIndex, sig, "left")}
                          className="px-2 py-1 rounded-lg border border-border bg-background hover:bg-muted text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Place at bottom-left footer"
                        >
                          <AlignLeft className="h-3 w-3" />
                          <span>Left</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => snapSignatureToFooter(sigIndex, sig, "center")}
                          className="px-2 py-1 rounded-lg border border-border bg-background hover:bg-muted text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Place at bottom-center footer"
                        >
                          <AlignCenter className="h-3 w-3" />
                          <span>Center</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => snapSignatureToFooter(sigIndex, sig, "right")}
                          className="px-2 py-1 rounded-lg border border-border bg-background hover:bg-muted text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Place at bottom-right footer"
                        >
                          <AlignRight className="h-3 w-3" />
                          <span>Right</span>
                        </button>
                        {hasCustomCoords && (
                          <button
                            type="button"
                            onClick={() => resetSignaturePosition(sigIndex)}
                            className="px-2 py-1 rounded-lg border border-border bg-background hover:bg-muted text-[10.5px] font-bold text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                            title="Reset back to default position"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Department-wise Signature Visibility Control */}
              <div className="p-3.5 rounded-xl bg-muted/20 border border-border/80 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="text-xs font-bold text-foreground">Show Signature on Departments</span>
                  </div>
                  <div className="inline-flex rounded-lg border border-border bg-background p-0.5 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => onUpdateDoctorSig(sigIndex, { departmentMode: "ALL" })}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                        deptMode === "ALL"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      All Departments
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateDoctorSig(sigIndex, { departmentMode: "SELECTED" })}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                        deptMode === "SELECTED"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Specific Departments
                    </button>
                  </div>
                </div>

                {deptMode === "ALL" ? (
                  <p className="text-[11px] text-muted-foreground">
                    This doctor&apos;s signature appears on <strong>all departments</strong> (default). Switch to <strong>Specific Departments</strong> to limit it (e.g. Hematology only).
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {departmentChoices.map((dept) => {
                        const isChecked = selectedDepts.some((d) => d.toLowerCase() === dept.toLowerCase());
                        return (
                          <button
                            key={dept}
                            type="button"
                            onClick={() => toggleDepartmentForSig(sigIndex, sig, dept)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                              isChecked
                                ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted/40"
                            }`}
                          >
                            {isChecked && <Check className="h-3 w-3 shrink-0" />}
                            <span>{dept}</span>
                          </button>
                        );
                      })}
                    </div>
                    {selectedDepts.length === 0 && (
                      <p className="text-[11px] text-amber-600 font-medium">
                        Select at least one department above, or switch back to &ldquo;All Departments&rdquo;.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddDoctorSig}
          className="w-full py-3 rounded-2xl border-2 border-dashed border-primary/40 hover:border-primary bg-primary/5 hover:bg-primary/10 text-primary font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>+ Add Another Doctor / Pathologist Signature</span>
        </button>
      </div>
    </div>
  );
}
