"use client";

import React from "react";
import CheckSquare from "@icons-d2/react/icons/check-square-linear";
import Square from "@icons-d2/react/vadivam/icons/square";
import Shield from "@icons-d2/react/icons/shield-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import Eye from "@icons-d2/react/icons/eye-linear";
import {
  ADMIN_MODULE_DEFINITIONS,
  B2B_MODULE_DEFINITIONS,
  ALL_ADMIN_MODULE_KEYS,
  DEFAULT_LAB_TECHNICIAN_MODULES,
  DEFAULT_RECEPTIONIST_MODULES,
  DEFAULT_COLLECTION_CENTER_MODULES,
  DEFAULT_B2B_MODULES,
  DEFAULT_VIEW_ONLY_MODULES,
  RECEPTIONIST_ADMIN_ONLY_MODULES,
  RBAC_SCOPED_MARKER,
  READ_ONLY_MARKER,
  WRITE_PERMISSION_KEYS,
  type AdminModuleKey,
  type PortalModuleKey,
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
    label: "Print / View PDF Reports",
    description: "View, print & download finalized diagnostic PDFs",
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
    key: "can_generate_order_bill",
    label: "Generate / Print Order Bill",
    description: "Create & print patient Order Bills during sample intake (off by default for Collection Centres)",
  },
  {
    key: "can_edit_test_price",
    label: "Edit Test Prices (Manual Override)",
    description: "Allow manually editing individual test prices in Real-time Summary during intake",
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
  roleType?: "STAFF" | "RECEPTIONIST" | "COLLECTION_CENTER" | "B2B";
}

export function StaffModuleSelector({
  selectedPermissions,
  onChange,
  roleType = "STAFF",
}: StaffModuleSelectorProps) {
  const isReceptionistMode = roleType === "RECEPTIONIST";
  const isCcMode = roleType === "COLLECTION_CENTER";
  const isB2bMode = roleType === "B2B";
  const isNonStaffAdminLocked = isReceptionistMode || isCcMode;

  const permSet = new Set(selectedPermissions || []);
  const isReadOnly = permSet.has(READ_ONLY_MARKER);

  const moduleDefinitions = isB2bMode ? B2B_MODULE_DEFINITIONS : ADMIN_MODULE_DEFINITIONS;
  const availableModuleKeys: PortalModuleKey[] = moduleDefinitions
    .map((m) => m.key)
    .filter((k) => !(isNonStaffAdminLocked && RECEPTIONIST_ADMIN_ONLY_MODULES.includes(k as AdminModuleKey)));

  const isModuleDisabled = (modKey: PortalModuleKey): boolean => {
    if (isReadOnly && (modKey === "mod_add_patient" || modKey === "mod_settings")) return true;
    if (isNonStaffAdminLocked && RECEPTIONIST_ADMIN_ONLY_MODULES.includes(modKey as AdminModuleKey)) return true;
    return false;
  };
  const isActionDisabled = (actionKey: string): boolean => {
    if (isReadOnly && WRITE_PERMISSION_KEYS.includes(actionKey)) return true;
    if ((isNonStaffAdminLocked || isB2bMode) && actionKey === "can_manage_settings") return true;
    if (isB2bMode && (actionKey === "can_enter_results" || actionKey === "can_approve_reports")) return true;
    return false;
  };
  const enabledModulesCount = availableModuleKeys.filter(
    (k) => permSet.has(k) && !isModuleDisabled(k)
  ).length;

  const ensureScopedMarker = (items: string[]): string[] => {
    const clean = Array.from(new Set(items.filter((x) => typeof x === "string" && x.trim() !== "")));
    if (!clean.includes(RBAC_SCOPED_MARKER)) {
      clean.unshift(RBAC_SCOPED_MARKER);
    }
    if (isB2bMode) {
      return clean.filter(
        (k) => k !== "can_manage_settings" && k !== "can_enter_results" && k !== "can_approve_reports" && k !== "mod_settings" && k !== "mod_b2b"
      );
    }
    return isNonStaffAdminLocked
      ? clean.filter((k) => !RECEPTIONIST_ADMIN_ONLY_MODULES.includes(k as AdminModuleKey) && k !== "can_manage_settings")
      : clean;
  };

  const sanitizeForReadOnly = (items: string[]): string[] => {
    return ensureScopedMarker(items).filter(
      (k) => !WRITE_PERMISSION_KEYS.includes(k) && k !== "mod_add_patient" && k !== "mod_settings"
    );
  };

  const toggleReadOnlyMode = () => {
    if (isReadOnly) {
      onChange(ensureScopedMarker((selectedPermissions || []).filter((k) => k !== READ_ONLY_MARKER)));
    } else {
      onChange(sanitizeForReadOnly([...(selectedPermissions || []), READ_ONLY_MARKER]));
    }
  };

  const toggleKey = (key: string) => {
    if (isActionDisabled(key) || isModuleDisabled(key as PortalModuleKey)) {
      return;
    }
    const next = permSet.has(key)
      ? (selectedPermissions || []).filter((k) => k !== key)
      : [...(selectedPermissions || []), key];
    onChange(isReadOnly ? sanitizeForReadOnly(next) : ensureScopedMarker(next));
  };

  const applyPreset = (preset: "ROLE_DEFAULT" | "VIEW_ONLY" | "SELECT_ALL" | "CLEAR_ALL") => {
    if (preset === "VIEW_ONLY") {
      onChange([...DEFAULT_VIEW_ONLY_MODULES]);
      return;
    }
    if (preset === "ROLE_DEFAULT") {
      if (isReceptionistMode) {
        onChange([...DEFAULT_RECEPTIONIST_MODULES]);
      } else if (isCcMode) {
        onChange([...DEFAULT_COLLECTION_CENTER_MODULES]);
      } else if (isB2bMode) {
        onChange([...DEFAULT_B2B_MODULES]);
      } else {
        onChange([...DEFAULT_LAB_TECHNICIAN_MODULES]);
      }
      return;
    }
    if (preset === "SELECT_ALL") {
      const nextAll = ensureScopedMarker([
        ...availableModuleKeys,
        ...STAFF_CLINICAL_ACTIONS.map((a) => a.key).filter((k) => !isActionDisabled(k)),
      ]);
      onChange(isReadOnly ? sanitizeForReadOnly(nextAll) : nextAll);
      return;
    }
    onChange(isReadOnly ? [RBAC_SCOPED_MARKER, READ_ONLY_MARKER] : [RBAC_SCOPED_MARKER]);
  };

  const toggleModuleKey = (key: PortalModuleKey) => toggleKey(key);

  const wrapperColor = isReceptionistMode
    ? "bg-indigo-500/[0.04] border-indigo-500/25"
    : isCcMode
    ? "bg-amber-500/[0.04] border-amber-500/25"
    : isB2bMode
    ? "bg-purple-500/[0.04] border-purple-500/25"
    : "bg-emerald-500/[0.04] border-emerald-500/25";
  const headerBorderColor = isReceptionistMode
    ? "border-indigo-500/20"
    : isCcMode
    ? "border-amber-500/20"
    : isB2bMode
    ? "border-purple-500/20"
    : "border-emerald-500/20";
  const headerIconColor = isReceptionistMode
    ? "text-indigo-600 dark:text-indigo-400"
    : isCcMode
    ? "text-amber-600 dark:text-amber-400"
    : isB2bMode
    ? "text-purple-600 dark:text-purple-400"
    : "text-emerald-600 dark:text-emerald-400";
  const badgeColor = isReceptionistMode
    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
    : isCcMode
    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
    : isB2bMode
    ? "bg-purple-500/15 text-purple-700 dark:text-purple-300"
    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  const presetBtnColor = isReceptionistMode
    ? "bg-indigo-600 hover:bg-indigo-700"
    : isCcMode
    ? "bg-amber-600 hover:bg-amber-700"
    : isB2bMode
    ? "bg-purple-600 hover:bg-purple-700"
    : "bg-emerald-600 hover:bg-emerald-700";

  const headingTitle = isReceptionistMode
    ? "Receptionist Module & Component Checklist"
    : isCcMode
    ? "Collection Center Module & Component Checklist"
    : isB2bMode
    ? "B2B Partner Module & Component Checklist"
    : "Admin Portal Module Checklist";

  const headingDescription = isB2bMode
    ? "Tick exact B2B Partner modules and actions visible in this partner's login. Unticked modules (Wallet, Revenue, Rate List, etc.) and actions are hidden and blocked at both URL and API level."
    : isCcMode
    ? "Tick exact modules and actions visible for this Collection Center. Unticked modules, buttons, and manual price editing are hidden and blocked at both URL and API level."
    : isReceptionistMode
    ? "Tick exact modules and actions visible for this Receptionist. Unticked modules, buttons, and manual price editing are hidden and blocked at both URL and API level."
    : "Tick exact Admin modules visible under the Admin login tab. Unticked modules are hidden from sidebar and blocked at both URL and API level.";

  const defaultBtnLabel = isReceptionistMode
    ? "Receptionist Default"
    : isCcMode
    ? "Collection Center Default"
    : isB2bMode
    ? "B2B Default"
    : "Lab Tech Default";

  return (
    <div className={`md:col-span-2 p-5 rounded-xl border space-y-4 ${wrapperColor}`}>
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 ${headerBorderColor}`}>
        <div>
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2 flex-wrap">
            <Shield className={`h-4 w-4 ${headerIconColor}`} />
            <span>{headingTitle}</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeColor}`}>
              {enabledModulesCount} / {availableModuleKeys.length} Modules
            </span>
            {isReadOnly && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 inline-flex items-center gap-1">
                <Eye className="h-3 w-3" />
                VIEW-ONLY LOCKED
              </span>
            )}
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">{headingDescription}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => applyPreset("VIEW_ONLY")}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-sky-600 text-white hover:bg-sky-700 transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <Eye className="h-3 w-3" />
            <span>View-Only (MO / Doctor)</span>
          </button>
          <button
            type="button"
            onClick={() => applyPreset("ROLE_DEFAULT")}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white transition-colors cursor-pointer inline-flex items-center gap-1 ${presetBtnColor}`}
          >
            <Sparkles className="h-3 w-3" />
            <span>{defaultBtnLabel}</span>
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

      {/* Strict View-Only Toggle Bar */}
      <button
        type="button"
        onClick={toggleReadOnlyMode}
        className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start sm:items-center justify-between gap-3 cursor-pointer ${
          isReadOnly
            ? "bg-sky-500/10 border-sky-500/40 shadow-2xs"
            : "bg-background/80 border-border/80 hover:bg-muted/40"
        }`}
      >
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 shrink-0">
            {isReadOnly ? (
              <CheckSquare className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            ) : (
              <Square className="h-4 w-4 text-muted-foreground" />
            )}
          </span>
          <div>
            <span className="text-xs font-bold text-foreground block">
              Strict View-Only / Read-Only Mode (For Multi-Screen MO, Doctors &amp; Observers)
            </span>
            <span className="text-[11px] text-muted-foreground block mt-0.5 leading-snug">
              When enabled, this user can ONLY view patients, test counts, samples, and reports. Every Add, Edit, Delete, Result Entry, Approval, and Write API is strictly blocked (HTTP 403).
            </span>
          </div>
        </div>
        <span
          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
            isReadOnly
              ? "bg-sky-600 text-white"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {isReadOnly ? "ON (Read-Only)" : "OFF"}
        </span>
      </button>

      {/* Portal Modules Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {moduleDefinitions.map((mod) => {
          const disabledByReadOnly = isReadOnly && (mod.key === "mod_add_patient" || mod.key === "mod_settings");
          const disabledByRoleLock = isNonStaffAdminLocked && RECEPTIONIST_ADMIN_ONLY_MODULES.includes(mod.key as AdminModuleKey);
          const disabledMod = isModuleDisabled(mod.key);
          const checked = !disabledMod && permSet.has(mod.key);
          return (
            <button
              key={mod.key}
              type="button"
              disabled={disabledMod}
              onClick={() => toggleModuleKey(mod.key)}
              className={`text-left p-3 rounded-xl border transition-all flex items-start gap-2.5 ${
                disabledMod
                  ? "opacity-45 cursor-not-allowed bg-muted/40 border-border/50"
                  : checked
                  ? "bg-emerald-500/10 border-emerald-500/40 shadow-2xs cursor-pointer"
                  : "bg-background/80 border-border/80 hover:border-border hover:bg-muted/40 cursor-pointer"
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
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mt-0.5">
                  {disabledByRoleLock ? "Admin / Lab Staff Only" : disabledByReadOnly ? "Locked (View-Only)" : mod.category}
                </span>
                <span className="block text-[11px] text-muted-foreground mt-1 leading-snug">
                  {mod.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Action-Level Controls (Sign-off, Results, Print, Settings) */}
      <div className="pt-2 border-t border-emerald-500/20 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground flex-wrap">
          <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Clinical &amp; Action Controls</span>
          <span className="text-[11px] font-normal text-muted-foreground">
            {isReadOnly
              ? "(Write actions disabled in View-Only mode; only PDF View/Print can be toggled)"
              : "(Control sign-off & editing inside allowed modules)"}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {STAFF_CLINICAL_ACTIONS.map((action) => {
            const disabledByReadOnly = isReadOnly && WRITE_PERMISSION_KEYS.includes(action.key);
            const disabledByB2bClinical = isB2bMode && (action.key === "can_enter_results" || action.key === "can_approve_reports");
            const disabledByAdminLock = (isNonStaffAdminLocked || isB2bMode) && action.key === "can_manage_settings";
            const disabledAct = isActionDisabled(action.key);
            const checked = !disabledAct && permSet.has(action.key);
            return (
              <button
                key={action.key}
                type="button"
                disabled={disabledAct}
                onClick={() => toggleKey(action.key)}
                className={`text-left px-3 py-2 rounded-lg border transition-all flex items-start gap-2 ${
                  disabledAct
                    ? "opacity-45 cursor-not-allowed bg-muted/40 border-border/50"
                    : checked
                    ? "bg-primary/10 border-primary/35 cursor-pointer"
                    : "bg-background/70 border-border/70 hover:bg-muted/40 cursor-pointer"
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
                  <span className="block text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    {disabledByB2bClinical
                      ? "Central Lab Only"
                      : disabledByAdminLock
                      ? "Admin / Lab Staff Only"
                      : disabledByReadOnly
                      ? "Disabled in View-Only mode"
                      : action.description}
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
