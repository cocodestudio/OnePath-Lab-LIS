"use client";

import React, { useState } from "react";
import Barcode from "@icons-d2/react/icons/barcode-linear";
import Save from "@icons-d2/react/vadivam/icons/save";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import { fetchFromLaravel, clearApiCache, getStoredUser } from "@/lib/api-client";
import {
  SPECIMEN_VIAL_TYPES,
  type ReportLayoutSettings,
  normalizeReportSettings,
  safePersistLocalSettings,
  peekNextBarcode,
  resetBarcodeSequence,
} from "@/lib/report-settings";

interface VialBarcodeSeriesSettingsProps {
  layoutSettings: ReportLayoutSettings;
  clientLabId: string;
  onUpdateLayoutSettings: React.Dispatch<React.SetStateAction<ReportLayoutSettings>>;
  onToast: (msg: { text: string; type: "success" | "error" }) => void;
}

function VacutainerTubeIcon({ capColor }: { capColor: string }) {
  return (
    <svg
      viewBox="0 0 28 48"
      fill="none"
      aria-hidden="true"
      className="h-9 w-6 shrink-0 drop-shadow-2xs"
    >
      {/* Colored Vacutainer Cap */}
      <rect x="4" y="2" width="20" height="10" rx="2.5" fill={capColor} />
      <rect x="3" y="9" width="22" height="3" rx="1" fill={capColor} opacity="0.85" />
      {/* Glass Tube Body */}
      <path
        d="M6.5 12H21.5V37C21.5 41.1421 18.1421 44.5 14 44.5C9.85786 44.5 6.5 41.1421 6.5 37V12Z"
        fill="#ffffff"
        stroke="#cbd5e1"
        strokeWidth="1.5"
      />
      {/* Colored Specimen Fill Hint */}
      <path
        d="M8 28H20V37C20 40.3137 17.3137 43 14 43C10.6863 43 8 40.3137 8 37V28Z"
        fill={capColor}
        opacity="0.22"
      />
      {/* Measurement Tick Marks */}
      <line x1="9" y1="18" x2="13" y2="18" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="9" y1="23" x2="12" y2="23" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function VialBarcodeSeriesSettings({
  layoutSettings,
  clientLabId,
  onUpdateLayoutSettings,
  onToast,
}: VialBarcodeSeriesSettingsProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [resettingKey, setResettingKey] = useState<string | null>(null);
  const [uiTick, setUiTick] = useState(0);

  const vialSeriesMap = layoutSettings.vialBarcodeSeries || {};
  const configuredCount = SPECIMEN_VIAL_TYPES.filter(
    (v) => Boolean(String(vialSeriesMap[v.key] || "").trim())
  ).length;

  const persistSeriesToServer = async (
    nextSettings: ReportLayoutSettings,
    successMessage: string,
    extraBody?: Record<string, any>
  ) => {
    setIsSaving(true);
    try {
      const updatedLab = await fetchFromLaravel("/lab/letterhead", {
        method: "POST",
        body: JSON.stringify({
          report_settings: nextSettings,
          ...(extraBody || {}),
        }),
      });
      const returnedRs = updatedLab?.report_settings || updatedLab?.reportSettings;
      const synced = returnedRs ? normalizeReportSettings(returnedRs) : nextSettings;
      onUpdateLayoutSettings(synced);
      clearApiCache("/lab");
      clearApiCache("/reports");
      safePersistLocalSettings("lis_cached_report_settings", synced);
      try {
        window.dispatchEvent(new Event("lis_settings_updated"));
      } catch {}
      onToast({ text: successMessage, type: "success" });
    } catch (e: any) {
      onToast({ text: e?.message || "Failed to save vial barcode series.", type: "error" });
    } finally {
      setIsSaving(false);
      setUiTick((t) => t + 1);
    }
  };

  const handleSaveAllSeries = async () => {
    const cleanDefault = (layoutSettings.barcodeSeries || "").trim();
    const cleanVials: Record<string, string> = {};
    SPECIMEN_VIAL_TYPES.forEach((v) => {
      const val = String(vialSeriesMap[v.key] || "").trim().toUpperCase();
      if (val) cleanVials[v.key] = val;
    });

    const nextSettings: ReportLayoutSettings = {
      ...layoutSettings,
      barcodeSeries: cleanDefault,
      vialBarcodeSeries: cleanVials,
    };

    await persistSeriesToServer(
      nextSettings,
      configuredCount > 0 || cleanDefault
        ? "Saved per-vial barcode series securely for your laboratory!"
        : "Cleared custom vial barcode series (using automatic 7-digit unique codes)."
    );
  };

  const handleResetVialCounter = async (vialKey: string, seriesVal: string) => {
    const curLabId = getStoredUser()?.lab_id || getStoredUser()?.labId || clientLabId || "default";
    setResettingKey(vialKey);
    try {
      if (vialKey === "DEFAULT") {
        resetBarcodeSequence(seriesVal, curLabId);
        await persistSeriesToServer(
          { ...layoutSettings, barcodeSeries: seriesVal },
          `Default barcode sequence reset to ${seriesVal}.`,
          { reset_barcode_counter: true }
        );
      } else {
        resetBarcodeSequence(seriesVal, curLabId, vialKey);
        await persistSeriesToServer(
          layoutSettings,
          `${vialKey} vial sequence reset to ${seriesVal}.`,
          { reset_vial_barcode_counter: vialKey }
        );
      }
    } finally {
      setResettingKey(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 bg-card border border-border/90 rounded-2xl shadow-xs space-y-5" data-tick={uiTick}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Barcode className="h-5 w-5 text-primary shrink-0" />
            <h2 className="text-base font-bold text-foreground">
              Specimen Vial Barcode Series
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20">
              {configuredCount > 0 ? `${configuredCount} Vial Series Active` : "Default / Auto Mode"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Set a separate starting barcode series for each vacutainer / container type. Each lab &amp; vial increments independently with zero cross-lab conflicts.
          </p>
        </div>

        <button
          type="button"
          disabled={isSaving}
          onClick={handleSaveAllSeries}
          className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs disabled:opacity-60 shrink-0 self-start sm:self-auto"
        >
          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>Save All Series</span>
        </button>
      </div>

      {/* Default Fallback Series Bar */}
      <div className="p-3.5 sm:p-4 rounded-xl bg-muted/30 border border-border/80 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-foreground block">
              Default Fallback Series (Optional)
            </span>
            <span className="text-[11px] text-muted-foreground">
              Used automatically for any vial type left blank below (e.g. <span className="font-mono font-semibold">0000001</span> or <span className="font-mono font-semibold">OPL-0001</span>).
            </span>
          </div>
          <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-background border border-border text-primary shrink-0 self-start sm:self-auto">
            Next Default: {peekNextBarcode(layoutSettings.barcodeSeries, clientLabId)}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={layoutSettings.barcodeSeries ?? ""}
              onChange={(e) => {
                const val = e.target.value.trim().toUpperCase();
                onUpdateLayoutSettings((prev) => ({ ...prev, barcodeSeries: val }));
              }}
              placeholder="e.g. 0000001 (leave blank for auto 7-digit unique code)"
              className="w-full pl-9 pr-3 py-2 text-xs font-mono font-bold rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary uppercase placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/50"
            />
          </div>

          {layoutSettings.barcodeSeries?.trim() && (
            <button
              type="button"
              disabled={resettingKey === "DEFAULT" || isSaving}
              onClick={() => handleResetVialCounter("DEFAULT", layoutSettings.barcodeSeries!.trim())}
              className="px-3 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-bold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
              title="Reset default counter back to starting number"
            >
              {resettingKey === "DEFAULT" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              <span>Reset Default</span>
            </button>
          )}
        </div>
      </div>

      {/* Colorful Per-Vial Series Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {SPECIMEN_VIAL_TYPES.map((vial) => {
          const val = String(vialSeriesMap[vial.key] || "");
          const hasCustom = val.trim().length > 0;
          const nextPreview = hasCustom
            ? peekNextBarcode(val.trim(), clientLabId, vial.key)
            : null;

          return (
            <div
              key={vial.key}
              className="rounded-xl border border-border/90 bg-background/80 hover:bg-background transition-all p-3.5 sm:p-4 flex flex-col justify-between gap-3 shadow-2xs"
              style={{ borderLeftWidth: 4, borderLeftColor: vial.capColor }}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <VacutainerTubeIcon capColor={vial.capColor} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xs sm:text-sm font-bold text-foreground leading-tight">
                        {vial.label}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${vial.accentBg} ${vial.accentBorder} ${vial.accentText}`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: vial.capColor }}
                        />
                        <span>{vial.capLabel}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {vial.commonTests}
                    </p>
                  </div>
                </div>

                {hasCustom ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 shrink-0">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    <span>Custom</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-muted-foreground border border-border shrink-0">
                    Default
                  </span>
                )}
              </div>

              {/* Input + Live Next Preview + Reset */}
              <div className="space-y-1.5 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-muted-foreground">Starting Barcode Series</span>
                  <span className="font-mono font-bold text-foreground">
                    {nextPreview ? (
                      <>
                        Next: <span className="text-primary">{nextPreview}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground font-normal">Uses Default Series</span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => {
                      const nextVal = e.target.value.trim().toUpperCase();
                      onUpdateLayoutSettings((prev) => ({
                        ...prev,
                        vialBarcodeSeries: {
                          ...(prev.vialBarcodeSeries || {}),
                          [vial.key]: nextVal,
                        },
                      }));
                    }}
                    placeholder={`e.g. ${vial.exampleSeries}`}
                    className="flex-1 px-3 py-1.5 text-xs font-mono font-bold rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary uppercase placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/50"
                  />

                  {hasCustom && (
                    <button
                      type="button"
                      disabled={resettingKey === vial.key || isSaving}
                      onClick={() => handleResetVialCounter(vial.key, val.trim())}
                      title={`Reset ${vial.label} counter to ${val.trim()}`}
                      className="h-8 w-8 rounded-lg border border-border bg-muted/50 hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {resettingKey === vial.key ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
