"use client";

import React, { useState } from "react";
import Upload from "@icons-d2/react/icons/upload-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import PenTool from "@icons-d2/react/icons/pen-2-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import {
  defaultBillLayoutSettings,
  type BillAppearanceConfig,
  type BillLayoutSettings,
  type BillStampConfig,
} from "@/lib/bill-settings";
import { processSignatureImage } from "@/lib/signature-processor";

interface BillStampAndLayoutSettingsProps {
  billSettings: BillLayoutSettings;
  onUpdateBillSettings: React.Dispatch<React.SetStateAction<BillLayoutSettings>>;
  onOpenAddSignature: () => void;
  onRemoveSignature: (id: string) => void;
}

const ACCENT_PRESETS = [
  { label: "Classic Ink", value: "#18181b" },
  { label: "Lab Emerald", value: "#047857" },
  { label: "Clinical Teal", value: "#0f766e" },
  { label: "Royal Blue", value: "#1d4ed8" },
  { label: "Slate Navy", value: "#334155" },
];

export function BillStampAndLayoutSettings({
  billSettings,
  onUpdateBillSettings,
  onOpenAddSignature,
  onRemoveSignature,
}: BillStampAndLayoutSettingsProps) {
  const [rawStampSrc, setRawStampSrc] = useState<string | null>(null);
  const [removeStampBg, setRemoveStampBg] = useState<boolean>(true);
  const [stampSensitivity, setStampSensitivity] = useState<number>(210);
  const [processingStamp, setProcessingStamp] = useState<boolean>(false);

  const stamp: BillStampConfig = billSettings.stamp || defaultBillLayoutSettings.stamp;
  const app: BillAppearanceConfig = billSettings.appearance || defaultBillLayoutSettings.appearance;

  const updateStamp = (updates: Partial<BillStampConfig>) => {
    onUpdateBillSettings((prev) => ({
      ...prev,
      stamp: {
        ...(prev.stamp || defaultBillLayoutSettings.stamp),
        ...updates,
      },
    }));
  };

  const updateAppearance = (updates: Partial<BillAppearanceConfig>) => {
    onUpdateBillSettings((prev) => ({
      ...prev,
      appearance: {
        ...(prev.appearance || defaultBillLayoutSettings.appearance),
        ...updates,
      },
    }));
  };

  const processStampDataUrl = async (dataUrl: string, stripBg: boolean, threshold: number) => {
    setProcessingStamp(true);
    try {
      const processed = stripBg
        ? await processSignatureImage(dataUrl, {
            removeBackground: true,
            threshold,
            cropWhitespace: true,
          })
        : await processSignatureImage(dataUrl, {
            removeBackground: false,
            threshold,
            cropWhitespace: false,
          });
      updateStamp({ enabled: true, imageUrl: processed });
    } finally {
      setProcessingStamp(false);
    }
  };

  const handleStampFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const rawUrl = String(ev.target?.result || "");
      if (!rawUrl) return;
      setRawStampSrc(rawUrl);
      await processStampDataUrl(rawUrl, removeStampBg, stampSensitivity);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSigImageUpload = (sigId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const rawUrl = String(ev.target?.result || "");
      if (!rawUrl) return;
      const cleanPng = await processSignatureImage(rawUrl, {
        removeBackground: true,
        threshold: 210,
        cropWhitespace: true,
      });
      onUpdateBillSettings((prev) => ({
        ...prev,
        signatures: (prev.signatures || []).map((s) =>
          s.id === sigId ? { ...s, imageUrl: cleanPng } : s
        ),
      }));
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const resetSignaturePos = (sigId: string) => {
    onUpdateBillSettings((prev) => ({
      ...prev,
      signatures: (prev.signatures || []).map((s) =>
        s.id === sigId ? { ...s, customX: null, customY: null } : s
      ),
    }));
  };

  return (
    <div className="space-y-6">
      {/* 1. Interactive Bill Theme & Layout Style */}
      <div className="p-4 sm:p-6 bg-card border border-border/90 rounded-2xl shadow-xs space-y-4">
        <div className="border-b border-border/80 pb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary shrink-0" />
              <span>Bill Preview Style & Typography</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Customize accent colors, font family, table style, and header alignment directly on the live bill canvas.
            </p>
          </div>
        </div>

        {/* Accent Color Swatches */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-foreground">Invoice Accent Color</label>
            <span className="font-mono text-[11px] text-muted-foreground">{app.accentColor}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map((preset) => {
              const active = app.accentColor.toLowerCase() === preset.value.toLowerCase();
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => updateAppearance({ accentColor: preset.value })}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                    active
                      ? "border-primary bg-primary/10 text-foreground shadow-2xs"
                      : "border-border bg-background hover:bg-muted/40 text-muted-foreground"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: preset.value }}
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-background text-xs font-semibold cursor-pointer">
              <input
                type="color"
                value={app.accentColor || "#18181b"}
                onChange={(e) => updateAppearance({ accentColor: e.target.value })}
                className="h-5 w-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
              <span>Custom</span>
            </label>
          </div>
        </div>

        {/* Font, Size, Table Style, Alignment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-foreground">Font Family</label>
            <select
              value={app.fontFamily}
              onChange={(e) =>
                updateAppearance({ fontFamily: e.target.value as BillAppearanceConfig["fontFamily"] })
              }
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-semibold focus:border-primary outline-none"
            >
              <option value="Arial">Arial (Classic)</option>
              <option value="Inter">Inter (Modern Clean)</option>
              <option value="Georgia">Georgia (Editorial)</option>
              <option value="Roboto Mono">Mono (Receipt Crisp)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-foreground">Text Density</label>
            <select
              value={app.fontScale}
              onChange={(e) =>
                updateAppearance({ fontScale: e.target.value as BillAppearanceConfig["fontScale"] })
              }
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-semibold focus:border-primary outline-none"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="large">Large</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-foreground">Table Grid Style</label>
            <select
              value={app.tableStyle}
              onChange={(e) =>
                updateAppearance({ tableStyle: e.target.value as BillAppearanceConfig["tableStyle"] })
              }
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-semibold focus:border-primary outline-none"
            >
              <option value="bordered">Full Bordered</option>
              <option value="striped">Zebra Striped</option>
              <option value="minimal">Minimal Lines</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-foreground">Logo Alignment</label>
            <select
              value={app.logoPosition}
              onChange={(e) =>
                updateAppearance({ logoPosition: e.target.value as BillAppearanceConfig["logoPosition"] })
              }
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-semibold focus:border-primary outline-none"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
        </div>

        {/* Section Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-border/80 bg-background hover:bg-muted/40 cursor-pointer select-none text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={app.showTerms !== false}
              onChange={(e) => updateAppearance({ showTerms: e.target.checked })}
              className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer"
            />
            <span>Show Terms & Conditions</span>
          </label>
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-border/80 bg-background hover:bg-muted/40 cursor-pointer select-none text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={app.showSignatures !== false}
              onChange={(e) => updateAppearance({ showSignatures: e.target.checked })}
              className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer"
            />
            <span>Show Authorized Signatures</span>
          </label>
        </div>
      </div>

      {/* 2. Official Bill Stamp Upload & Free Canvas Drag */}
      <div className="p-4 sm:p-6 bg-card border border-border/90 rounded-2xl shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/80 pb-3">
          <div>
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <PenTool className="h-4 w-4 text-primary shrink-0" />
              <span>Official Lab Stamp on Bill</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Upload your rubber stamp / seal image and drag it anywhere directly on the Interactive Bill Preview.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none shrink-0">
            <input
              type="checkbox"
              checked={stamp.enabled}
              onChange={(e) => updateStamp({ enabled: e.target.checked })}
              className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer"
            />
            <span>Show Stamp on Bill</span>
          </label>
        </div>

        {/* Drag Hint */}
        <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs text-foreground">
          <strong>Easy Drag-and-Drop:</strong> Once uploaded, grab your Stamp, Signatures, or UPI QR right inside the{" "}
          <strong>Interactive Bill Canvas</strong> (right panel) and drop them anywhere on the bill.
        </div>

        {/* Stamp Image Upload */}
        {stamp.imageUrl ? (
          <div className="rounded-xl border border-border bg-muted/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-16 w-20 rounded-lg bg-white border border-border/80 p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={stamp.imageUrl}
                  alt="Bill Stamp"
                  className="max-h-full max-w-full object-contain"
                  style={{ opacity: stamp.opacity, transform: `rotate(${stamp.rotation}deg)` }}
                />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-bold text-foreground">Stamp Active on Bill</p>
                <p className="text-[11px] text-muted-foreground font-mono">
                  {typeof stamp.customX === "number" && typeof stamp.customY === "number"
                    ? `Pinned at X:${Math.round(stamp.customX)}px, Y:${Math.round(stamp.customY)}px`
                    : "Default bottom-right corner (drag on preview to move)"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <label className="px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer">
                {processingStamp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 text-primary" />}
                <span>Change Stamp</span>
                <input type="file" accept="image/*" onChange={handleStampFileChange} className="hidden" />
              </label>

              {typeof stamp.customX === "number" && (
                <button
                  type="button"
                  onClick={() => updateStamp({ customX: null, customY: null })}
                  className="px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground inline-flex items-center gap-1 cursor-pointer"
                  title="Reset stamp to default position"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Pos</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setRawStampSrc(null);
                  updateStamp({ imageUrl: null, enabled: false, customX: null, customY: null });
                }}
                className="p-1.5 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 cursor-pointer"
                title="Remove Stamp"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <label className="border-2 border-dashed border-border hover:border-primary/60 bg-background hover:bg-primary/5 transition-all rounded-xl p-4 flex items-center gap-3 cursor-pointer shadow-2xs">
            <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
              {processingStamp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">Upload Lab Stamp Photo (PNG / JPG / WebP)</p>
              <p className="text-[11px] text-muted-foreground">
                White paper background is automatically cleaned so the stamp overlays crisply on the bill.
              </p>
            </div>
            <input type="file" accept="image/*" onChange={handleStampFileChange} className="hidden" />
          </label>
        )}

        {/* Stamp Customization Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="font-bold text-foreground">Stamp Size</span>
              <span className="font-mono font-bold text-primary">{stamp.width}px</span>
            </div>
            <input
              type="range"
              min="60"
              max="220"
              value={stamp.width}
              onChange={(e) => updateStamp({ width: Number(e.target.value) })}
              className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="font-bold text-foreground">Opacity</span>
              <span className="font-mono font-bold text-primary">{Math.round((stamp.opacity ?? 0.9) * 100)}%</span>
            </div>
            <input
              type="range"
              min="20"
              max="100"
              value={Math.round((stamp.opacity ?? 0.9) * 100)}
              onChange={(e) => updateStamp({ opacity: Number(e.target.value) / 100 })}
              className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="font-bold text-foreground">Tilt / Rotation</span>
              <span className="font-mono font-bold text-primary">{stamp.rotation ?? 0}°</span>
            </div>
            <input
              type="range"
              min="-25"
              max="25"
              value={stamp.rotation ?? 0}
              onChange={(e) => updateStamp({ rotation: Number(e.target.value) })}
              className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-foreground">Optional Stamp Caption</label>
            <input
              type="text"
              value={stamp.label || ""}
              onChange={(e) => updateStamp({ label: e.target.value })}
              placeholder="e.g. Verified Seal (leave blank for clean stamp)"
              className="w-full px-3 py-1.5 rounded-xl bg-background border border-border text-xs font-medium focus:border-primary outline-none"
            />
          </div>

          <label className="flex items-center gap-2 p-2 rounded-xl border border-border/80 bg-background hover:bg-muted/40 cursor-pointer select-none text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={removeStampBg}
              onChange={async (e) => {
                const next = e.target.checked;
                setRemoveStampBg(next);
                if (rawStampSrc) {
                  await processStampDataUrl(rawStampSrc, next, stampSensitivity);
                }
              }}
              className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer"
            />
            <span>Remove White Paper Background</span>
          </label>
        </div>

        {rawStampSrc && removeStampBg && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold text-muted-foreground">Background Cleanup Sensitivity</span>
              <span className="font-mono font-bold text-primary">{stampSensitivity}</span>
            </div>
            <input
              type="range"
              min="150"
              max="245"
              value={stampSensitivity}
              onChange={(e) => setStampSensitivity(Number(e.target.value))}
              onMouseUp={() => processStampDataUrl(rawStampSrc, true, stampSensitivity)}
              onTouchEnd={() => processStampDataUrl(rawStampSrc, true, stampSensitivity)}
              className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>
        )}
      </div>

      {/* 3. Terms, Authorized Signatures & Position Controls */}
      <div className="p-4 sm:p-6 bg-card border border-border/90 rounded-2xl shadow-xs space-y-5">
        <div className="border-b border-border/80 pb-3">
          <h3 className="font-bold text-sm text-foreground">Terms and conditions & Signatures</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Set terms & conditions, upload signatory photos, or drag any signature directly on the Bill Preview.
          </p>
        </div>

        {/* Terms and conditions */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-foreground">Terms and conditions</label>
          <textarea
            rows={4}
            value={billSettings.termsAndConditions}
            onChange={(e) =>
              onUpdateBillSettings((prev) => ({ ...prev, termsAndConditions: e.target.value }))
            }
            placeholder="Enter invoice terms and conditions..."
            className="w-full p-3.5 rounded-xl bg-background border border-border text-xs font-medium focus:border-primary outline-none"
          />
        </div>

        {/* Signatures List */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-foreground">Authorized Signatures</label>
            <button
              type="button"
              onClick={onOpenAddSignature}
              className="px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-xs font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>+ Add Signature</span>
            </button>
          </div>

          <div className="space-y-2">
            {(billSettings.signatures || []).map((sig) => (
              <div
                key={sig.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl border border-border bg-background"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {sig.imageUrl ? (
                    <div className="h-10 w-16 rounded border border-border bg-white p-1 flex items-center justify-center shrink-0">
                      <img src={sig.imageUrl} alt={sig.name} className="max-h-full max-w-full object-contain" />
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{sig.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{sig.designation}</p>
                    {typeof sig.customX === "number" && typeof sig.customY === "number" && (
                      <p className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
                        Pinned at ({Math.round(sig.customX)}, {Math.round(sig.customY)})
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <label className="px-2.5 py-1 rounded-lg border border-border bg-card hover:bg-muted text-[11px] font-semibold text-foreground inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="h-3 w-3 text-primary" />
                    <span>{sig.imageUrl ? "Change Photo" : "Add Photo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSigImageUpload(sig.id, e)}
                      className="hidden"
                    />
                  </label>
                  {typeof sig.customX === "number" && (
                    <button
                      type="button"
                      onClick={() => resetSignaturePos(sig.id)}
                      className="px-2 py-1 rounded-lg border border-border bg-card hover:bg-muted text-[11px] font-semibold text-muted-foreground inline-flex items-center gap-1 cursor-pointer"
                      title="Reset to footer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveSignature(sig.id)}
                    className="p-1 text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer transition-colors"
                    title="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
