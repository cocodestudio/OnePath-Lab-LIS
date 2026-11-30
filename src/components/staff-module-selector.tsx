"use client";

import React from "react";
import { CheckSquare, Square, Shield, Sparkles, Lock } from "lucide-react";
import {
  ADMIN_MODULE_DEFINITIONS,
  ALL_ADMIN_MODULE_KEYS,
  DEFAULT_LAB_TECHNICIAN_MODULES,
  RBAC_SCOPED_MARKER,
  type AdminModuleKey,
} from "@/lib/rbac-modules";

export interface StaffActionOption {
  key: string;
  label: string;
  description: string;
}

const STAFF_CLINICAL_ACTIONS: StaffActionOption[] = [
  {
    key: "can_enter_results",
    label: "Enter Test Results",
    description: "Record numeric readings, observations & instrument values",
  },
  {
    key: "can_approve_reports",
    label: "Authorize & Sign-off Reports",
    description: "Final pathologist approval / release status change",
  },
  {
    key: "can_print_reports",
    label: "Print / Download Reports",
    description: "Generate official diagnostic PDF & dispatch WhatsApp",
  },
  {
    key: "can_scan_barcodes",
    label: "Attach Specimen Barcodes",
    description: "Assign & scan vacutainer sample barcodes",
  },
  {
    key: "can_register_patients",
    label: "Register Patients",
    description: "Create patient bookings from Add Patient intake",
  },
  {
    key: "can_edit_demographics",
    label: "Edit Patient Demographics",
    description: "Modify patient name, age, gender & contact details",
  },
  {
    key: "can_manage_billing",
    label: "Billing & Collections",
    description: "Manage billing entries, discounts & due settlements",
  },
  {
    key: "can_manage_settings",
    label: "Master Lab Settings",
    description: "Edit lab profile, letterhead, rates & RBAC accounts",
  },
];

interface StaffModuleSelectorProps {
  selectedPermissions: string[];
  onChange: (nextPermissions: string[]) => void;
}

export function StaffModuleSelector({
  selectedPermissions,
  onChange,
}: StaffModuleSelectorProps) {
  const permSet = new Set(selectedPermissions || []);
  const enabledModulesCount = ALL_ADMIN_MODULE_KEYS.filter((k) => permSet.has(k)).length;

  const ensureScopedMarker = (items: string[]): string[] => {
    const clean = Array.from(new Set(items.filter((x) => typeof x === "string" && x.trim() !== "")));
    if (!clean.includes(RBAC_SCOPED_MARKER)) {
      clean.unshift(RBAC_SCOPED_MARKER);
    }
    return clean;
  };

  const toggleKey = (key: string) => {
    if (permSet.has(key)) {
      onChange(ensureScopedMarker((selectedPermissions || []).filter((k) => k !== key)));
    } else {
      onChange(ensureScopedMarker([...(selectedPermissions || []), key]));
    }
  };

  const applyPreset = (preset: "TECH_DEFAULT" | "SELECT_ALL" | "CLEAR_ALL") => {
    if (preset === "TECH_DEFAULT") {
      onChange([...DEFAULT_LAB_TECHNICIAN_MODULES]);
      return;
    }
    if (preset === "SELECT_ALL") {
      onChange(
        ensureScopedMarker([
          ...ALL_ADMIN_MODULE_KEYS,
          ...STAFF_CLINICAL_ACTIONS.map((a) => a.key),
        ])
      );
      return;
    }
    onChange([RBAC_SCOPED_MARKER]);
  };

  const toggleModuleKey = (key: AdminModuleKey) => toggleKey(key);

  return (
    <div className="md:col-span-2 p-5 rounded-xl bg-emerald-500/[0.04] border border-emerald-500/25 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-500/20 pb-3">
        <div>
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Admin Portal Module Checklist</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              {enabledModulesCount} / {ALL_ADMIN_MODULE_KEYS.length} Modules
            </span>
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Tick exact Admin modules visible to this Lab Technician / Staff account. Unticked modules are hidden from sidebar and blocked at both URL and API level.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => applyPreset("TECH_DEFAULT")}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <Sparkles className="h-3 w-3" />
            <span>Lab Tech Default</span>
          </button>
          <button
            type="button"
            onClick={() => applyPreset("SELECT_ALL")}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
          >
            Allow All
          </button>
          <button
            type="button"
            onClick={() => applyPreset("CLEAR_ALL")}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            Clear All
          </button>
        </div>
      </div>

      {/* 16 Admin Modules Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {ADMIN_MODULE_DEFINITIONS.map((mod) => {
          const checked = permSet.has(mod.key);
          return (
            <button
              key={mod.key}
              type="button"
              onClick={() => toggleModuleKey(mod.key)}
              className={`text-left p-3 rounded-xl border transition-all flex items-start gap-2.5 cursor-pointer ${
                checked
                  ? "bg-emerald-500/10 border-emerald-500/40 shadow-2xs"
                  : "bg-background/80 border-border/80 hover:border-border hover:bg-muted/40"
              }`}
            >
              <span className="mt-0.5 shrink-0">
                {checked ? (
                  <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Square className="h-4 w-4 text-muted-foreground" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-foreground leading-snug">
                    {mod.label}
                  </span>
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mt-0.5">
                  {mod.category}
                </span>
                <span className="block text-[10.5px] text-muted-foreground mt-1 leading-snug">
                  {mod.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Action-Level Controls (Sign-off, Results, Print, Settings) */}
      <div className="pt-2 border-t border-emerald-500/20 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Clinical & Action Controls</span>
          <span className="text-[10.5px] font-normal text-muted-foreground">
            (Control sign-off & editing inside allowed modules)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {STAFF_CLINICAL_ACTIONS.map((action) => {
            const checked = permSet.has(action.key);
            return (
              <button
                key={action.key}
                type="button"
                onClick={() => toggleKey(action.key)}
                className={`text-left px-3 py-2 rounded-lg border transition-all flex items-start gap-2 cursor-pointer ${
                  checked
                    ? "bg-primary/10 border-primary/35"
                    : "bg-background/70 border-border/70 hover:bg-muted/40"
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {checked ? (
                    <CheckSquare className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Square className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold text-foreground leading-tight">
                    {action.label}
                  </span>
                  <span className="block text-[10px] text-muted-foreground mt-0.5 leading-snug">
                    {action.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
