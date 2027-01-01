"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Plus from "@icons-d2/react/icons/add-linear";
import CloseLinear from "@icons-d2/react/icons/close-linear";
import LayersMinimalisticLinear from "@icons-d2/react/icons/layers-minimalistic-linear";

const NON_PATHOLOGY_PRESETS = [
  "Radiology / Imaging",
  "Cardiology Investigation",
  "Endoscopy / Gastroenterology",
  "ENT Investigation",
  "Ophthalmology Investigation",
  "Neurology Investigation",
  "Pulmonology Investigation",
  "Pulmonology / Bronchoscopy",
  "Diagnostics - Other",
  "Investigation - Other",
] as const;

const PATHOLOGY_PRESETS = [
  "Hematology",
  "Biochemistry",
  "Clinical Pathology",
  "Serology & Immunology",
  "Microbiology",
  "Endocrinology",
  "Histopathology",
  "Cytology",
  "Molecular Biology",
] as const;

interface ExcludedDepartmentsCardProps {
  excludedDepartments: string[];
  onChange: (next: string[]) => void;
}

export function ExcludedDepartmentsCard({
  excludedDepartments,
  onChange,
}: ExcludedDepartmentsCardProps) {
  const [showPathology, setShowPathology] = useState(false);
  const [customDept, setCustomDept] = useState("");

  const cleanList = Array.isArray(excludedDepartments) ? excludedDepartments : [];

  const toggleDept = (dept: string) => {
    const trimmed = dept.trim();
    if (!trimmed) return;
    const exists = cleanList.some((d) => d.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      onChange(cleanList.filter((d) => d.toLowerCase() !== trimmed.toLowerCase()));
    } else {
      onChange([...cleanList, trimmed]);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customDept.trim();
    if (!trimmed) return;
    if (!cleanList.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
      onChange([...cleanList, trimmed]);
    }
    setCustomDept("");
  };

  const customEntries = cleanList.filter(
    (d) =>
      !NON_PATHOLOGY_PRESETS.some((p) => p.toLowerCase() === d.toLowerCase()) &&
      !PATHOLOGY_PRESETS.some((p) => p.toLowerCase() === d.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 bg-card border border-border/90 rounded-2xl shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-border/80 pb-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <LayersMinimalisticLinear className="h-4 w-4 text-primary shrink-0" />
            <span>Billing-Only Departments (Exclude from Reporting)</span>
          </h2>
          <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
            Selected departments stay visible in Patient Registration, Billing, Invoices, and Financial Ledgers,
            but will automatically hide from Enter Results, Pending Reports, and Pathology Printouts.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border border-border bg-muted/50 text-foreground tabular-nums">
            {cleanList.length === 0 ? "None Excluded" : `${cleanList.length} Excluded`}
          </span>
          {cleanList.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange([])}
              className="h-8 px-2.5 text-xs font-semibold cursor-pointer"
            >
              Clear All
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-foreground">
          Imaging, USG &amp; Non-Pathology Departments
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {NON_PATHOLOGY_PRESETS.map((dept) => {
            const checked = cleanList.some((d) => d.toLowerCase() === dept.toLowerCase());
            return (
              <label
                key={dept}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  checked
                    ? "bg-primary/8 border-primary/40 text-foreground font-semibold"
                    : "bg-background border-border/80 text-muted-foreground hover:text-foreground"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDept(dept)}
                  className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                />
                <span className="truncate">{dept}</span>
              </label>
            );
          })}
        </div>
      </div>

      {customEntries.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Custom Excluded Departments</p>
          <div className="flex flex-wrap gap-2">
            {customEntries.map((entry) => (
              <span
                key={entry}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-primary/10 text-primary border border-primary/25"
              >
                <span>{entry}</span>
                <button
                  type="button"
                  onClick={() => toggleDept(entry)}
                  aria-label={`Remove ${entry}`}
                  className="hover:text-destructive cursor-pointer"
                >
                  <CloseLinear className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <Input
            value={customDept}
            onChange={(e) => setCustomDept(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder="Custom department / category (e.g. USG, ECG, CT Scan)..."
            className="h-9 text-xs bg-background"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddCustom}
            className="h-9 px-3 gap-1 text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setShowPathology((prev) => !prev)}
          className="text-xs font-semibold text-primary hover:underline cursor-pointer self-start sm:self-auto"
        >
          {showPathology ? "Hide Pathology Departments ↑" : "Show All Pathology Departments ↓"}
        </button>
      </div>

      {showPathology && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-border/60">
          {PATHOLOGY_PRESETS.map((dept) => {
            const checked = cleanList.some((d) => d.toLowerCase() === dept.toLowerCase());
            return (
              <label
                key={dept}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  checked
                    ? "bg-primary/8 border-primary/40 text-foreground font-semibold"
                    : "bg-background border-border/80 text-muted-foreground hover:text-foreground"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDept(dept)}
                  className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                />
                <span className="truncate">{dept}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
