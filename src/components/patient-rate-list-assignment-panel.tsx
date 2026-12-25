"use client";

import React, { useMemo, useState } from "react";
import CheckSquare from "@icons-d2/react/icons/check-square-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import Search from "@icons-d2/react/icons/magnifier-linear";
import Shield from "@icons-d2/react/icons/shield-linear";
import Store from "@icons-d2/react/icons/shop-linear";
import UserCheck from "@icons-d2/react/icons/user-check-rounded-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import Zap from "@icons-d2/react/vadivam/icons/zap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AssignableAccountRow, PatientRateListSummary } from "@/types/patient-rate-list";

interface PatientRateListAssignmentPanelProps {
  accounts: AssignableAccountRow[];
  rateLists: PatientRateListSummary[];
  activeRateListId: number | null;
  isLoading: boolean;
  isReadOnly: boolean;
  onAssignUsers: (
    assignments: Array<{
      user_id: number | string;
      rate_list_id: number | null;
      allowed_rate_list_ids?: number[];
    }>
  ) => Promise<void>;
}

const ROLE_FILTERS = [
  { id: "ALL", label: "All Accounts" },
  { id: "SELF", label: "My Account (Admin)" },
  { id: "COLLECTION_CENTER", label: "Collection Centres" },
  { id: "RECEPTIONIST", label: "Receptionists" },
  { id: "STAFF", label: "Lab Staff" },
] as const;

export function PatientRateListAssignmentPanel({
  accounts,
  rateLists,
  activeRateListId,
  isLoading,
  isReadOnly,
  onAssignUsers,
}: PatientRateListAssignmentPanelProps) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [isSavingBulk, setIsSavingBulk] = useState(false);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  const activeRateList = useMemo(
    () => rateLists.find((r) => Number(r.id) === Number(activeRateListId)) || null,
    [rateLists, activeRateListId]
  );

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (roleFilter === "SELF" && !acc.is_self) return false;
      if (roleFilter === "COLLECTION_CENTER" && !acc.role.includes("COLLECTION_CENT")) return false;
      if (roleFilter === "RECEPTIONIST" && acc.role !== "RECEPTIONIST") return false;
      if (roleFilter === "STAFF" && (acc.is_self || acc.role !== "STAFF")) return false;

      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        (acc.lab_name && acc.lab_name.toLowerCase().includes(q)) ||
        (acc.email && acc.email.toLowerCase().includes(q)) ||
        (acc.phone && acc.phone.toLowerCase().includes(q)) ||
        acc.role.toLowerCase().includes(q)
      );
    });
  }, [accounts, roleFilter, search]);

  const selectedCount = useMemo(
    () => filteredAccounts.filter((a) => selectedIds[String(a.id)]).length,
    [filteredAccounts, selectedIds]
  );

  const allVisibleSelected =
    filteredAccounts.length > 0 && selectedCount === filteredAccounts.length;

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const next = { ...selectedIds };
      filteredAccounts.forEach((a) => {
        delete next[String(a.id)];
      });
      setSelectedIds(next);
    } else {
      const next = { ...selectedIds };
      filteredAccounts.forEach((a) => {
        next[String(a.id)] = true;
      });
      setSelectedIds(next);
    }
  };

  const handleBulkAssign = async (targetRateListId: number | null) => {
    const chosen = accounts.filter((a) => selectedIds[String(a.id)]);
    if (chosen.length === 0) return;

    try {
      setIsSavingBulk(true);
      await onAssignUsers(
        chosen.map((a) => {
          const currentAllowed = Array.isArray(a.allowed_rate_list_ids) ? a.allowed_rate_list_ids : [];
          if (targetRateListId === null) {
            return { user_id: a.id, rate_list_id: null, allowed_rate_list_ids: [] };
          }
          const nextAllowed = Array.from(new Set([...currentAllowed, targetRateListId]));
          return {
            user_id: a.id,
            rate_list_id: targetRateListId,
            allowed_rate_list_ids: nextAllowed,
          };
        })
      );
      setSelectedIds({});
    } finally {
      setIsSavingBulk(false);
    }
  };

  const handleEnableForAllReceptionists = async () => {
    if (!activeRateList) return;
    const receptionists = accounts.filter((a) => a.role === "RECEPTIONIST");
    if (receptionists.length === 0) return;
    try {
      setIsSavingBulk(true);
      await onAssignUsers(
        receptionists.map((a) => {
          const currentAllowed = Array.isArray(a.allowed_rate_list_ids) ? a.allowed_rate_list_ids : [];
          const nextAllowed = Array.from(new Set([...currentAllowed, activeRateList.id]));
          return {
            user_id: a.id,
            rate_list_id: a.patient_rate_list_id ?? activeRateList.id,
            allowed_rate_list_ids: nextAllowed,
          };
        })
      );
    } finally {
      setIsSavingBulk(false);
    }
  };

  const handleSingleRowAssign = async (acc: AssignableAccountRow, nextRateListId: number | null) => {
    try {
      setSavingUserId(String(acc.id));
      const currentAllowed = Array.isArray(acc.allowed_rate_list_ids) ? acc.allowed_rate_list_ids : [];
      const nextAllowed =
        nextRateListId === null
          ? currentAllowed
          : Array.from(new Set([...currentAllowed, nextRateListId]));
      await onAssignUsers([
        {
          user_id: acc.id,
          rate_list_id: nextRateListId,
          allowed_rate_list_ids: nextAllowed,
        },
      ]);
    } finally {
      setSavingUserId(null);
    }
  };

  const handleToggleAllowedRateList = async (acc: AssignableAccountRow, rateListId: number) => {
    const currentAllowed = Array.isArray(acc.allowed_rate_list_ids) ? acc.allowed_rate_list_ids : [];
    const exists = currentAllowed.includes(rateListId);
    const nextAllowed = exists
      ? currentAllowed.filter((id) => id !== rateListId)
      : [...currentAllowed, rateListId];

    let nextDefault = acc.patient_rate_list_id ?? null;
    if (exists && Number(nextDefault) === Number(rateListId)) {
      nextDefault = nextAllowed[0] ?? null;
    }

    try {
      setSavingUserId(String(acc.id));
      await onAssignUsers([
        {
          user_id: acc.id,
          rate_list_id: nextDefault,
          allowed_rate_list_ids: nextAllowed,
        },
      ]);
    } finally {
      setSavingUserId(null);
    }
  };

  const getRoleBadge = (acc: AssignableAccountRow) => {
    if (acc.is_self) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25">
          <Shield className="h-3 w-3" />
          You (Admin Self)
        </span>
      );
    }
    if (acc.role.includes("COLLECTION_CENT")) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
          <Store className="h-3 w-3" />
          Collection Centre
        </span>
      );
    }
    if (acc.role === "RECEPTIONIST") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
          <UserCheck className="h-3 w-3" />
          Receptionist
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25">
        <Users className="h-3 w-3" />
        {acc.role === "ADMIN" ? "Co-Admin" : "Staff"}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Action & Bulk Bar */}
      <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search centre, receptionist, admin..."
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {ROLE_FILTERS.map((f) => (
              <Button
                key={f.id}
                type="button"
                variant={roleFilter === f.id ? "default" : "outline"}
                size="sm"
                onClick={() => setRoleFilter(f.id)}
                className="h-8 text-xs shrink-0"
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>

        {/* 1-Click Bulk Assign Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckSquare className="h-4 w-4 text-primary" />
            <span>
              <strong className="text-foreground">{selectedCount}</strong> account(s) selected
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {accounts.some((a) => a.role === "RECEPTIONIST") && activeRateList && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isReadOnly || isSavingBulk}
                onClick={handleEnableForAllReceptionists}
                className="h-8 gap-1.5 text-xs font-semibold border-primary/40 text-primary hover:bg-primary/10"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Add &quot;{activeRateList.name}&quot; to All Receptionists</span>
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              disabled={isReadOnly || selectedCount === 0 || !activeRateList || isSavingBulk}
              onClick={() => handleBulkAssign(activeRateList ? activeRateList.id : null)}
              className="h-8 gap-1.5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {isSavingBulk ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
              <span>
                Assign to &quot;{activeRateList?.name || "Active List"}&quot;
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isReadOnly || selectedCount === 0 || isSavingBulk}
              onClick={() => handleBulkAssign(null)}
              className="h-8 gap-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Selected to Base MRP</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="rounded-2xl border border-border/80 bg-card overflow-hidden shadow-xs">
        <div className="table-responsive-container">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border/70 bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    disabled={isReadOnly || filteredAccounts.length === 0}
                    className="h-4 w-4 rounded border-border accent-primary cursor-pointer"
                    aria-label="Select all accounts"
                  />
                </th>
                <th className="py-3 px-4">Account / Centre Name</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Default Rate List</th>
                <th className="py-3 px-4">Allowed Rate Lists (Multi-Select)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
                    Loading lab accounts...
                  </td>
                </tr>
              ) : filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted-foreground">
                    No matching Collection Centres, Receptionists, or Staff found.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const rowSaving = savingUserId === String(acc.id);
                  const isChecked = !!selectedIds[String(acc.id)];
                  const allowedIds = Array.isArray(acc.allowed_rate_list_ids) ? acc.allowed_rate_list_ids : [];
                  return (
                    <tr
                      key={String(acc.id)}
                      className={`hover:bg-muted/30 transition-colors ${isChecked ? "bg-primary/5" : ""}`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({
                              ...prev,
                              [String(acc.id)]: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 rounded border-border accent-primary cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-foreground">{acc.name}</div>
                        {acc.lab_name && acc.lab_name !== acc.name && (
                          <div className="text-[11px] text-muted-foreground">{acc.lab_name}</div>
                        )}
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {acc.email || "—"} {acc.phone ? `· ${acc.phone}` : ""}
                        </div>
                      </td>
                      <td className="py-3 px-4">{getRoleBadge(acc)}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <select
                            disabled={isReadOnly || rowSaving}
                            value={acc.patient_rate_list_id ? String(acc.patient_rate_list_id) : ""}
                            onChange={(e) =>
                              handleSingleRowAssign(
                                acc,
                                e.target.value ? Number(e.target.value) : null
                              )
                            }
                            className="w-full max-w-[200px] h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                          >
                            <option value="">Base Catalog (MRP)</option>
                            {rateLists.map((rl) => (
                              <option key={rl.id} value={String(rl.id)}>
                                {rl.name}
                              </option>
                            ))}
                          </select>
                          {rowSaving && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[360px]">
                          {rateLists.length === 0 ? (
                            <span className="text-[11px] text-muted-foreground">Create rate lists first</span>
                          ) : (
                            rateLists.map((rl) => {
                              const enabled = allowedIds.includes(Number(rl.id));
                              return (
                                <button
                                  key={rl.id}
                                  type="button"
                                  disabled={isReadOnly || rowSaving}
                                  onClick={() => handleToggleAllowedRateList(acc, Number(rl.id))}
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                                    enabled
                                      ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                      : "bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                                  }`}
                                >
                                  {enabled ? `✓ ${rl.name}` : `+ ${rl.name}`}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
