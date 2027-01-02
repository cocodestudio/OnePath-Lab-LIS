"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import GitBranch from "@icons-d2/react/icons/buildings-2-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import Unlock from "@icons-d2/react/icons/shield-check-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export default function B2bSubFranchisesPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [accounts, setAccounts] = useState<any[]>([]);
  const [rateLists, setRateLists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [centerCode, setCenterCode] = useState("");
  const [password, setPassword] = useState("");
  const [rateTier, setRateTier] = useState("HIGH");
  const [rateListId, setRateListId] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchFromLaravel("/b2b/sub-accounts?mode=sub_franchise", { skipCache: true });
      setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
      setRateLists(Array.isArray(res?.rate_lists) ? res.rate_lists : []);
    } catch (err: any) {
      toastError(err?.message || "Failed to load sub-franchise network");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateSubFranchise = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await fetchFromLaravel("/b2b/sub-accounts", {
        method: "POST",
        body: JSON.stringify({
          mode: "sub_franchise",
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          center_code: centerCode.trim().toUpperCase() || undefined,
          password,
          rate_tier: rateTier,
          rate_list_id: rateListId ? Number(rateListId) : null,
        }),
      });
      toastSuccess("Sub-franchise node registered.");
      setName("");
      setEmail("");
      setPhone("");
      setCenterCode("");
      setPassword("");
      setShowAdd(false);
      loadData();
    } catch (err: any) {
      toastError(err?.message || "Failed to register sub-franchise");
    } finally {
      setSaving(false);
    }
  };

  const toggleLock = async (acc: any, field: "booking_lock" | "report_lock") => {
    try {
      await fetchFromLaravel(`/b2b/sub-accounts/${acc.id}`, {
        method: "PUT",
        body: JSON.stringify({ [field]: !acc[field] }),
      });
      toastSuccess("Lock state updated.");
      loadData();
    } catch (err: any) {
      toastError(err?.message || "Failed to update lock");
    }
  };

  const handleTransferRateList = async (subId: number, nextRateListId: string) => {
    try {
      await fetchFromLaravel("/b2b/sub-accounts/transfer-ratelist", {
        method: "POST",
        body: JSON.stringify({
          sub_franchise_id: subId,
          rate_list_id: nextRateListId ? Number(nextRateListId) : null,
        }),
      });
      toastSuccess("Transfer rate list assigned.");
      loadData();
    } catch (err: any) {
      toastError(err?.message || "Failed to assign transfer rate list");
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
              <GitBranch className="h-5 w-5 text-primary" />
              <span>Sub-Franchise Network &amp; Transfer Pricing</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Onboard child collection hubs, assign transfer rate lists, and manage booking/report locks.
            </p>
          </div>
        </div>

        <Button type="button" size="sm" onClick={() => setShowAdd((p) => !p)} className="gap-1.5 text-xs font-bold min-h-[40px]">
          <PlusCircle className="h-4 w-4" />
          <span>{showAdd ? "Close Form" : "Add Sub-Franchise"}</span>
        </Button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreateSubFranchise} className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground border-b border-border/60 pb-2.5">Register Child Sub-Franchise Center</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Center Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sub-Hub East"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Login Email *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="subhub@partner.local"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Center Code</span>
              <input
                type="text"
                value={centerCode}
                onChange={(e) => setCenterCode(e.target.value.toUpperCase())}
                placeholder="SUB-01"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-mono outline-none focus:border-primary"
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
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Transfer Rate List</span>
              <select
                value={rateListId}
                onChange={(e) => setRateListId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              >
                <option value="">Base Tier ({rateTier})</option>
                {rateLists.map((rl) => (
                  <option key={rl.id} value={String(rl.id)}>
                    {rl.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={saving} className="gap-1.5 text-xs font-bold min-h-[40px]">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Register Sub-Franchise</span>
            </Button>
          </div>
        </form>
      )}

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto" role="region" aria-label="Sub-franchise centers" tabIndex={0}>
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                <th className="py-3 px-4">Sub-Franchise Center</th>
                <th className="py-3 px-4">Login ID</th>
                <th className="py-3 px-4">Transfer Rate List</th>
                <th className="py-3 px-4 text-center">Booking Lock</th>
                <th className="py-3 px-4 text-center">Report Lock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted-foreground">Loading sub-franchise network...</td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    No sub-franchises onboarded under your center yet.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => (
                  <tr key={acc.id}>
                    <td className="py-3 px-4">
                      <p className="font-bold text-foreground">{acc.name}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{acc.center_code || "No code"}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-muted-foreground">{acc.email}</td>
                    <td className="py-3 px-4">
                      <select
                        value={acc.rate_list_id ? String(acc.rate_list_id) : ""}
                        onChange={(e) => handleTransferRateList(acc.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold"
                      >
                        <option value="">Tier {acc.rate_tier || "HIGH"}</option>
                        {rateLists.map((rl) => (
                          <option key={rl.id} value={String(rl.id)}>
                            {rl.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleLock(acc, "booking_lock")}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          acc.booking_lock ? "bg-rose-500/10 text-rose-700 border border-rose-500/30" : "bg-muted text-foreground border border-border"
                        }`}
                      >
                        {acc.booking_lock ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        <span>{acc.booking_lock ? "Locked" : "Open"}</span>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleLock(acc, "report_lock")}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          acc.report_lock ? "bg-rose-500/10 text-rose-700 border border-rose-500/30" : "bg-muted text-foreground border border-border"
                        }`}
                      >
                        {acc.report_lock ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        <span>{acc.report_lock ? "Locked" : "Open"}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
