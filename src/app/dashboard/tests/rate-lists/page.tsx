"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Copy from "@icons-d2/react/icons/copy-linear";
import Edit3 from "@icons-d2/react/icons/pen-2-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Plus from "@icons-d2/react/icons/add-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";
import Tag from "@icons-d2/react/icons/tag-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { PatientRateListRatesTable } from "@/components/patient-rate-list-rates-table";
import { PatientRateListAssignmentPanel } from "@/components/patient-rate-list-assignment-panel";
import {
  clearApiCache,
  fetchFromLaravel,
  getApiBaseUrl,
  getStoredToken,
  getStoredUser,
} from "@/lib/api-client";
import { isReadOnlyUser } from "@/lib/rbac-modules";
import {
  AssignableAccountRow,
  PatientRateItemRow,
  PatientRateListSummary,
} from "@/types/patient-rate-list";

export default function TestsPatientRateListsPage() {
  const toast = useToast();
  const [isReadOnly, setIsReadOnly] = useState(false);

  const [rateLists, setRateLists] = useState<PatientRateListSummary[]>([]);
  const [selectedListId, setSelectedListId] = useState<number | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<"RATES" | "ASSIGN">("RATES");

  const [tests, setTests] = useState<PatientRateItemRow[]>([]);
  const [packages, setPackages] = useState<PatientRateItemRow[]>([]);
  const [editedRates, setEditedRates] = useState<Record<string, string>>({});
  const [accounts, setAccounts] = useState<AssignableAccountRow[]>([]);

  const [loadingLists, setLoadingLists] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [isSavingRates, setIsSavingRates] = useState(false);

  // Create / Rename / Delete Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [autoAssignReceptionists, setAutoAssignReceptionists] = useState<boolean>(true);
  const [createExcelFile, setCreateExcelFile] = useState<File | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [renameTarget, setRenameTarget] = useState<PatientRateListSummary | null>(null);
  const [renameName, setRenameName] = useState("");
  const [renameDesc, setRenameDesc] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<PatientRateListSummary | null>(null);

  const invalidateClientCatalogCache = useCallback(() => {
    try {
      localStorage.removeItem("lis_cached_tests");
    } catch { }
    clearApiCache("/tests");
    clearApiCache("/packages");
  }, []);

  const selectedList = useMemo(
    () => rateLists.find((r) => Number(r.id) === Number(selectedListId)) || null,
    [rateLists, selectedListId]
  );

  const selfAccount = useMemo(
    () => accounts.find((a) => a.is_self) || null,
    [accounts]
  );

  const loadRateListDetails = useCallback(async (id: number) => {
    try {
      setLoadingDetails(true);
      const res = await fetchFromLaravel(`/rate-lists/${id}`, { skipCache: true });
      if (res?.status === "success" && res?.data) {
        setTests(Array.isArray(res.data.tests) ? res.data.tests : []);
        setPackages(Array.isArray(res.data.packages) ? res.data.packages : []);
        setEditedRates({});
      }
    } catch (err: any) {
      toast.error("Error", err?.message || "Failed to load rate list items.");
    } finally {
      setLoadingDetails(false);
    }
  }, [toast]);

  const loadAccounts = useCallback(async () => {
    try {
      setLoadingAccounts(true);
      const res = await fetchFromLaravel("/rate-lists/patient/assignables", { skipCache: true });
      if (res?.status === "success" && Array.isArray(res?.data)) {
        setAccounts(res.data);
      }
    } catch {
      // Non-fatal if background fetch retries
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  const loadRateLists = useCallback(async (preferredId?: number | null) => {
    try {
      setLoadingLists(true);
      const res = await fetchFromLaravel("/rate-lists?scope=PATIENT", { skipCache: true });
      const rows: PatientRateListSummary[] =
        res?.status === "success" && Array.isArray(res?.data) ? res.data : [];
      setRateLists(rows);

      const targetId =
        preferredId && rows.some((r) => Number(r.id) === Number(preferredId))
          ? preferredId
          : selectedListId && rows.some((r) => Number(r.id) === Number(selectedListId))
            ? selectedListId
            : rows[0]?.id ?? null;

      setSelectedListId(targetId);
      if (targetId) {
        loadRateListDetails(targetId);
      } else {
        setTests([]);
        setPackages([]);
        setEditedRates({});
      }
    } catch (err: any) {
      toast.error("Error", err?.message || "Failed to load patient rate lists.");
    } finally {
      setLoadingLists(false);
    }
  }, [loadRateListDetails, selectedListId, toast]);

  useEffect(() => {
    setIsReadOnly(isReadOnlyUser(getStoredUser()));
    loadRateLists();
    loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectList = (id: number) => {
    setSelectedListId(id);
    loadRateListDetails(id);
  };

  const handleCreateRateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error("Required", "Please enter a rate list name.");
      return;
    }

    const payload: Record<string, any> = {
      name: newName.trim(),
      description: newDesc.trim() || null,
      scope: "PATIENT",
      auto_assign_receptionists: autoAssignReceptionists,
    };

    try {
      setIsCreating(true);
      const res = await fetchFromLaravel("/rate-lists", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res?.status === "success" && res?.data?.id) {
        const createdId = Number(res.data.id);
        let importMessage = "";
        if (createExcelFile) {
          const token = getStoredToken();
          if (token) {
            const fd = new FormData();
            fd.append("file", createExcelFile);
            const impRes = await fetch(`${getApiBaseUrl()}/rate-lists/patient/${createdId}/import-excel`, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
              body: fd,
            });
            const impJson = await impRes.json().catch(() => null);
            if (impRes.ok && impJson?.status === "success") {
              importMessage = impJson?.message ? ` (${impJson.message})` : "";
            } else {
              toast.error("Excel Notice", impJson?.message || "Rate list created, but Excel import reported an issue.");
            }
          }
        }
        invalidateClientCatalogCache();
        toast.success("Rate List Created", (res.message || "New rate list created.") + importMessage);
        setCreateOpen(false);
        setNewName("");
        setNewDesc("");
        setAutoAssignReceptionists(true);
        setCreateExcelFile(null);
        await Promise.all([loadRateLists(createdId), loadAccounts()]);
      } else {
        toast.error("Error", res?.message || "Failed to create rate list.");
      }
    } catch (err: any) {
      toast.error("Error", err?.message || "Failed to create rate list.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleCloneList = async (list: PatientRateListSummary) => {
    try {
      const res = await fetchFromLaravel(`/rate-lists/${list.id}/clone`, {
        method: "POST",
        body: JSON.stringify({ name: `${list.name} (Copy)` }),
      });
      if (res?.status === "success" && res?.data?.id) {
        toast.success("Cloned", res.message || "Rate list cloned.");
        await loadRateLists(Number(res.data.id));
      } else {
        toast.error("Error", res?.message || "Failed to clone rate list.");
      }
    } catch (err: any) {
      toast.error("Error", err?.message || "Failed to clone rate list.");
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameName.trim()) return;
    try {
      const res = await fetchFromLaravel(`/rate-lists/${renameTarget.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: renameName.trim(),
          description: renameDesc.trim() || null,
        }),
      });
      if (res?.status === "success") {
        toast.success("Updated", "Rate list details updated.");
        setRenameTarget(null);
        await loadRateLists(renameTarget.id);
        await loadAccounts();
      } else {
        toast.error("Error", res?.message || "Failed to update rate list.");
      }
    } catch (err: any) {
      toast.error("Error", err?.message || "Failed to update rate list.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetchFromLaravel(`/rate-lists/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res?.status === "success") {
        toast.success("Deleted", res.message || "Rate list removed.");
        if (selfAccount && Number(selfAccount.patient_rate_list_id) === Number(deleteTarget.id)) {
          invalidateClientCatalogCache();
        }
        setDeleteTarget(null);
        await loadRateLists(null);
        await loadAccounts();
      } else {
        toast.error("Error", res?.message || "Failed to delete rate list.");
      }
    } catch (err: any) {
      toast.error("Error", err?.message || "Failed to delete rate list.");
    }
  };

  const handleSaveRates = async () => {
    if (!selectedListId) return;
    const entries = Object.entries(editedRates);
    if (entries.length === 0) return;

    const rates = entries.map(([test_id, raw]) => ({
      test_id,
      b2b_price: raw.trim() === "" ? null : Number(raw),
    }));

    try {
      setIsSavingRates(true);
      const res = await fetchFromLaravel(`/rate-lists/${selectedListId}/rates`, {
        method: "POST",
        body: JSON.stringify({ rates }),
      });
      if (res?.status === "success") {
        toast.success("Rates Saved", res.message || "Rate list prices updated.");
        if (selfAccount && Number(selfAccount.patient_rate_list_id) === Number(selectedListId)) {
          invalidateClientCatalogCache();
        }
        await loadRateListDetails(selectedListId);
        await loadRateLists(selectedListId);
      } else {
        toast.error("Error", res?.message || "Failed to save rates.");
      }
    } catch (err: any) {
      toast.error("Error", err?.message || "Failed to save rates.");
    } finally {
      setIsSavingRates(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!selectedListId) return;
    const token = getStoredToken();
    if (!token) {
      toast.error("Session Expired", "Please log in again to export Excel.");
      return;
    }

    const res = await fetch(`${getApiBaseUrl()}/rate-lists/patient/${selectedListId}/export-excel`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast.error("Download Failed", json?.message || `Export failed (HTTP ${res.status})`);
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (selectedList?.name || "RateList").replace(/[^A-Za-z0-9_-]+/g, "_");
    a.href = url;
    a.download = `OnePath_${slug}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Excel Downloaded", "Edit prices in 'Rate List Price (INR)' column and re-upload anytime.");
  };

  const handleUploadExcel = async (file: File) => {
    if (!selectedListId) return;
    const token = getStoredToken();
    if (!token) {
      toast.error("Session Expired", "Please log in again before uploading.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${getApiBaseUrl()}/rate-lists/patient/${selectedListId}/import-excel`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: formData,
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === "error") {
      toast.error("Import Failed", data?.message || `Upload failed (HTTP ${res.status})`);
      return;
    }

    if (selfAccount && Number(selfAccount.patient_rate_list_id) === Number(selectedListId)) {
      invalidateClientCatalogCache();
    }
    toast.success("Excel Imported", data?.message || "Rate list prices and test codes updated from Excel.");
    await loadRateListDetails(selectedListId);
    await loadRateLists(selectedListId);
  };

  const handleAssignUsers = async (
    assignments: Array<{ user_id: number | string; rate_list_id: number | null; allowed_rate_list_ids?: number[] }>
  ) => {
    const res = await fetchFromLaravel("/rate-lists/patient/assign", {
      method: "POST",
      body: JSON.stringify({ assignments }),
    });

    if (res?.status === "success") {
      toast.success("Assigned", res.message || "Rate list assignment updated.");
      if (selfAccount && assignments.some((a) => String(a.user_id) === String(selfAccount.id))) {
        invalidateClientCatalogCache();
      }
      await Promise.all([loadAccounts(), loadRateLists(selectedListId)]);
    } else {
      toast.error("Error", res?.message || "Failed to assign rate list.");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12 w-full max-w-full overflow-hidden">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <Tag className="h-5 w-5" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Rate Lists & Branch Pricing
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Create custom patient rate lists, update rates via Excel, and assign different lists in 1 click to Collection Centres, Receptionists, or yourself.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {selectedList && selfAccount && (
            <Button
              type="button"
              variant={Number(selfAccount.patient_rate_list_id) === Number(selectedList.id) ? "default" : "outline"}
              size="sm"
              disabled={isReadOnly}
              onClick={() =>
                handleAssignUsers([
                  {
                    user_id: selfAccount.id,
                    rate_list_id:
                      Number(selfAccount.patient_rate_list_id) === Number(selectedList.id)
                        ? null
                        : selectedList.id,
                  },
                ])
              }
              className="gap-1.5 text-xs font-semibold h-9"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {Number(selfAccount.patient_rate_list_id) === Number(selectedList.id)
                  ? "Applied to You (Click to Reset)"
                  : "Apply to Self"}
              </span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              loadRateLists(selectedListId);
              loadAccounts();
            }}
            className="gap-1.5 text-xs h-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingLists ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={isReadOnly}
            onClick={() => setCreateOpen(true)}
            className="gap-1.5 text-xs font-bold h-9 bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
            <span>Create Rate List</span>
          </Button>
        </div>
      </div>

      {/* Rate Lists Carousel Strip */}
      {loadingLists ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading rate lists...
        </div>
      ) : rateLists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center bg-card/50 space-y-3">
          <Tag className="h-8 w-8 mx-auto text-muted-foreground" />
          <div className="text-sm font-bold text-foreground">No Custom Rate Lists Yet</div>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Create your first Rate List (starting from Default Catalog MRP), customize test/package rates or upload Excel, and assign it in 1 click.
          </p>
          <Button type="button" size="sm" disabled={isReadOnly} onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" />
            Create First Rate List
          </Button>
        </div>
      ) : (
        <div className="flex items-stretch gap-3 overflow-x-auto pb-2 scrollbar-none">
          {rateLists.map((rl) => {
            const isSelected = Number(rl.id) === Number(selectedListId);
            const isSelfActive = Number(selfAccount?.patient_rate_list_id) === Number(rl.id);
            return (
              <div
                key={rl.id}
                onClick={() => handleSelectList(rl.id)}
                className={`min-w-[235px] max-w-[270px] rounded-2xl border p-3.5 cursor-pointer transition-all shrink-0 flex flex-col justify-between ${isSelected
                  ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs"
                  : "border-border/80 bg-card hover:border-primary/40"
                  }`}
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-sm text-foreground line-clamp-1">{rl.name}</span>
                    {!isReadOnly && (
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          title="Clone Rate List"
                          onClick={() => handleCloneList(rl)}
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Rename Rate List"
                          onClick={() => {
                            setRenameTarget(rl);
                            setRenameName(rl.name);
                            setRenameDesc(rl.description || "");
                          }}
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Rate List"
                          onClick={() => setDeleteTarget(rl)}
                          className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  {rl.description && (
                    <p className="text-[11px] text-muted-foreground line-clamp-1">{rl.description}</p>
                  )}
                </div>

                <div className="mt-3 pt-2 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{rl.items_count ?? 0} overrides</span>
                  <span className="font-semibold text-foreground">{rl.assigned_users_count ?? 0} assigned</span>
                </div>
                {isSelfActive && (
                  <div className="mt-1.5 text-[11px] font-bold text-primary">
                    Active on Your Account
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Workspace Tabs: Rates & Excel vs 1-Click Assign Accounts */}
      {rateLists.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border/70 pb-2">
            <button
              type="button"
              onClick={() => setWorkspaceTab("RATES")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${workspaceTab === "RATES"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Rates & Excel {selectedList ? `— ${selectedList.name}` : ""}</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab("ASSIGN")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${workspaceTab === "ASSIGN"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Assign Accounts ({accounts.length})</span>
            </button>
          </div>

          {workspaceTab === "RATES" ? (
            <PatientRateListRatesTable
              key={selectedListId ?? "none"}
              rateListId={selectedListId}
              rateListName={selectedList?.name || "Rate List"}
              tests={tests}
              packages={packages}
              editedRates={editedRates}
              onChangeEditedRates={setEditedRates}
              isLoading={loadingDetails}
              isSaving={isSavingRates}
              isReadOnly={isReadOnly}
              onSaveRates={handleSaveRates}
              onDownloadExcel={handleDownloadExcel}
              onUploadExcel={handleUploadExcel}
            />
          ) : (
            <PatientRateListAssignmentPanel
              accounts={accounts}
              rateLists={rateLists}
              activeRateListId={selectedListId}
              isLoading={loadingAccounts}
              isReadOnly={isReadOnly}
              onAssignUsers={handleAssignUsers}
            />
          )}
        </div>
      )}

      {/* Create Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Create Patient / Branch Rate List</DialogTitle>
            <DialogDescription>
              Create a new rate list. Upload an Excel file to update prices and test codes only for matching tests in this rate list (base catalog tests remain unchanged).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRateList} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Rate List Name *</label>
              <Input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. General, CGHS, City Centre, VIP Desk"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Description (optional)</label>
              <Input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Notes about this rate card"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Optional: Import Prices from Excel (.xlsx / .csv)</label>
              <Input
                type="file"
                accept=".xlsx,.csv,.txt"
                onChange={(e) => setCreateExcelFile(e.target.files?.[0] || null)}
                className="text-xs h-9 cursor-pointer"
              />
              <p className="text-[11px] text-muted-foreground">
                Matches tests from Excel against your catalog and updates prices &amp; test codes only for this rate list. Extra/missing tests are skipped safely.
              </p>
            </div>
            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoAssignReceptionists}
                onChange={(e) => setAutoAssignReceptionists(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span className="text-xs font-medium text-foreground">
                Enable this rate list for all Receptionists automatically
              </span>
            </label>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                Create Rate List
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Modal */}
      <Dialog open={!!renameTarget} onOpenChange={(o) => !o && setRenameTarget(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Rate List</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="space-y-3">
            <Input
              required
              value={renameName}
              onChange={(e) => setRenameName(e.target.value)}
              placeholder="Rate list name"
            />
            <Input
              value={renameDesc}
              onChange={(e) => setRenameDesc(e.target.value)}
              placeholder="Description (optional)"
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Modal */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Rate List</DialogTitle>
            <DialogDescription>
              Delete &quot;{deleteTarget?.name}&quot;? Any assigned centres or receptionists will safely revert to Default Catalog (Base MRP).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDelete}>
              Delete Rate List
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
