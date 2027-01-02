"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Shield from "@icons-d2/react/icons/shield-linear";
import Ban from "@icons-d2/react/icons/forbidden-circle-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { B2B_MODULE_DEFINITIONS, hasModuleAccess } from "@/lib/rbac-modules";
import { useToast } from "@/components/ui/toast";

export default function B2bStaffPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [selectedMods, setSelectedMods] = useState<string[]>([
    "mod_overview",
    "mod_add_patient",
    "mod_patients",
    "mod_today_samples",
    "mod_reports",
    "can_register_patients",
    "can_print_reports",
  ]);

  const loadStaff = async () => {
    try {
      setLoading(true);
      const res = await fetchFromLaravel("/b2b/sub-accounts?mode=staff", { skipCache: true });
      setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } catch (err: any) {
      toastError(err?.message || "Failed to load partner staff accounts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCurrentUser(getStoredUser());
    loadStaff();
  }, []);

  const assignableModules = B2B_MODULE_DEFINITIONS.filter(
    (m) =>
      m.key !== "mod_b2b_staff" &&
      m.key !== "mod_sub_franchises" &&
      (!currentUser || hasModuleAccess(currentUser, m.key))
  );

  const togglePerm = (key: string) => {
    setSelectedMods((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await fetchFromLaravel("/b2b/sub-accounts", {
        method: "POST",
        body: JSON.stringify({
          mode: "staff",
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          permissions: selectedMods,
        }),
      });
      toastSuccess("Partner staff login created.");
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setShowAdd(false);
      loadStaff();
    } catch (err: any) {
      toastError(err?.message || "Failed to create staff user");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (acc: any) => {
    const nextStatus = acc.status === "suspended" ? "active" : "suspended";
    try {
      await fetchFromLaravel(`/b2b/sub-accounts/${acc.id}`, {
        method: "PUT",
        body: JSON.stringify({ status: nextStatus }),
      });
      toastSuccess(`Staff account ${nextStatus === "active" ? "reactivated" : "suspended"}.`);
      loadStaff();
    } catch (err: any) {
      toastError(err?.message || "Failed to update staff status");
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <span>Manage Partner Staff</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Issue sub-user credentials for your center phlebotomists &amp; front-desk staff (strictly scoped to your granted modules).
            </p>
          </div>
        </div>

        <Button type="button" size="sm" onClick={() => setShowAdd((p) => !p)} className="gap-1.5 text-xs font-bold min-h-[40px]">
          <PlusCircle className="h-4 w-4" />
          <span>{showAdd ? "Close Form" : "Add Staff Login"}</span>
        </Button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground border-b border-border/60 pb-2.5">Create Partner Staff User</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Full Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Suresh Desk"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Login Email ID *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@center.local"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Phone</span>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Password (Min 6) *</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-primary" />
              <span>Allowed B2B Modules (Capped to Your Account)</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {assignableModules.map((mod) => (
                <label key={mod.key} className="flex items-start gap-2 p-2.5 rounded-lg border border-border bg-muted/20 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedMods.includes(mod.key)}
                    onChange={() => togglePerm(mod.key)}
                    className="mt-0.5 h-3.5 w-3.5 accent-primary"
                  />
                  <span>
                    <strong className="block text-foreground">{mod.label}</strong>
                    <span className="text-[11px] text-muted-foreground">{mod.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving} className="gap-1.5 text-xs font-bold min-h-[40px]">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Create Staff Login</span>
            </Button>
          </div>
        </form>
      )}

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto" role="region" aria-label="Partner staff list" tabIndex={0}>
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                <th className="py-3 px-4">Staff Name</th>
                <th className="py-3 px-4">Login ID</th>
                <th className="py-3 px-4">Allowed Modules</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted-foreground">Loading staff accounts...</td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    No staff logins added yet. Click &quot;Add Staff Login&quot; above.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => {
                  const modCount = Array.isArray(acc.permissions)
                    ? acc.permissions.filter((p: string) => p.startsWith("mod_")).length
                    : 0;
                  const active = acc.status !== "suspended";
                  return (
                    <tr key={acc.id}>
                      <td className="py-3 px-4 font-bold text-foreground">{acc.name}</td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">{acc.email}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">{modCount} modules</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${active ? "bg-emerald-500/10 text-emerald-700" : "bg-rose-500/10 text-rose-700"}`}>
                          {active ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => toggleStatus(acc)}
                          className="h-7 px-2.5 text-[11px] font-semibold gap-1"
                        >
                          {active ? <Ban className="h-3 w-3 text-rose-600" /> : <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                          <span>{active ? "Suspend" : "Activate"}</span>
                        </Button>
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
