"use client";

import React, { useState, useEffect } from "react";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import Activity from "@icons-d2/react/vadivam/icons/activity";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";

interface AiReportGenerationModalProps {
  isOpen: boolean;
  patientName?: string;
  customId?: string;
  onComplete: () => void;
}

const GENERATION_STEPS = [
  { progress: 15, text: "Extracting Biochemical Parameters & Quantitative Results..." },
  { progress: 42, text: "Correlating Age & Gender Biological Reference Intervals..." },
  { progress: 70, text: "Synthesizing 6 Vital Organ Health Scores & Risk Matrix..." },
  { progress: 90, text: "Formulating Clinical Impressions & Visual Range Graphs..." },
  { progress: 100, text: "Finalizing Smart Report Dossier · Opening..." },
];

export function AiReportGenerationModal({
  isOpen,
  patientName,
  customId,
  onComplete,
}: AiReportGenerationModalProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [progress, setProgress] = useState(10);

  useEffect(() => {
    if (!isOpen) {
      setCurrentStepIndex(0);
      setProgress(10);
      return;
    }

    const t1 = setTimeout(() => {
      setCurrentStepIndex(1);
      setProgress(42);
    }, 380);

    const t2 = setTimeout(() => {
      setCurrentStepIndex(2);
      setProgress(70);
    }, 780);

    const t3 = setTimeout(() => {
      setCurrentStepIndex(3);
      setProgress(90);
    }, 1200);

    const t4 = setTimeout(() => {
      setCurrentStepIndex(4);
      setProgress(100);
    }, 1550);

    const t5 = setTimeout(() => {
      onComplete();
    }, 1850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [isOpen, onComplete]);

  if (!isOpen) return null;

  const currentStep = GENERATION_STEPS[currentStepIndex] || GENERATION_STEPS[0];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/85 animate-in fade-in duration-200">
      <div className="relative w-full max-w-[460px] p-7 sm:p-8 rounded-lg bg-zinc-900 border border-emerald-500/35 shadow-2xl text-center flex flex-col items-center overflow-hidden">
        {/* Top Accent Bar */}
        <div className="absolute top-0 inset-x-0 h-1 bg-primary" />

        {/* Processing Ring */}
        <div className="relative mb-6 flex items-center justify-center">
          <div className="w-20 h-20 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin" />
          <div className="absolute w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
            <Sparkles className="h-7 w-7" />
          </div>
        </div>

        {/* Heading & Details */}
        <div className="space-y-1.5 mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            <Activity className="h-3.5 w-3.5 text-emerald-400" />
            <span>OnePath AI Clinical Intelligence</span>
          </div>

          <h3 className="text-xl font-extrabold text-white tracking-tight pt-1">
            Synthesizing Smart Report
          </h3>

          <p className="text-xs text-zinc-400">
            {patientName ? (
              <span>
                Generating patient dossier for <strong className="text-zinc-200">{patientName}</strong>
                {customId ? ` (${customId})` : ""}
              </span>
            ) : (
              "Synthesizing high-precision multi-page visual lab dossier..."
            )}
          </p>
        </div>

        {/* Dynamic Progress Bar */}
        <div className="w-full space-y-2 mb-4">
          <div className="flex items-center justify-between text-[11px] font-mono font-bold tabular-nums">
            <span className="text-zinc-400">Processing Biomarkers</span>
            <span className="text-emerald-400">{progress}%</span>
          </div>

          <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden p-0.5 border border-zinc-700/60">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Current Live Step */}
        <div className="w-full px-3 py-2.5 rounded-lg bg-zinc-800/80 border border-zinc-700/60 flex items-center gap-2.5 text-left text-xs text-zinc-300">
          <span className="inline-flex rounded-full h-2 w-2 bg-emerald-400 shrink-0" />
          <span className="truncate font-medium">{currentStep.text}</span>
        </div>

        {/* Trust Badge */}
        <div className="mt-5 flex items-center gap-1.5 text-[11px] text-zinc-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>Clinical Correlation · Zero Data Loss · Vector Precision</span>
        </div>
      </div>
    </div>
  );
}
