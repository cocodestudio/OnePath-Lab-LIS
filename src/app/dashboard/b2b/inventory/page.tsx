"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import Boxes from "@icons-d2/react/icons/box-linear";
import PlusCircle from "@icons-d2/react/icons/add-circle-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import History from "@icons-d2/react/icons/history-linear";
import PackageCheck from "@icons-d2/react/icons/shield-check-linear";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export default function B2bInventoryPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [tab, setTab] = useState<"REQUEST" | "MY_STOCK" | "HISTORY">("REQUEST");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [catalog, setCatalog] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [myStock, setMyStock] = useState<any[]>([]);

  const [selectedItemId, setSelectedItemId] = useState("");
  const [customItemName, setCustomItemName] = useState("");
  const [category, setCategory] = useState("Vials & Tubes");
  const [quantity, setQuantity] = useState("50");
  const [remarks, setRemarks] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchFromLaravel("/b2b/inventory", { skipCache: true });
      setCatalog(Array.isArray(res?.catalog) ? res.catalog : []);
      setRequests(Array.isArray(res?.requests) ? res.requests : []);
      setMyStock(Array.isArray(res?.my_stock) ? res.my_stock : []);
    } catch {
      toastError("Failed to fetch consumable inventory.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectCatalog = (id: string) => {
    setSelectedItemId(id);
    const match = catalog.find((c) => String(c.id) === id);
    if (match) {
      setCustomItemName(match.name || "");
      setCategory(match.category || "Consumables");
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customItemName.trim()) {
      toastError("Select or enter a consumable item name.");
      return;
    }
    try {
      setSubmitting(true);
      await fetchFromLaravel("/b2b/inventory/request", {
        method: "POST",
        body: JSON.stringify({
          inventory_item_id: selectedItemId || null,
          item_name: customItemName.trim(),
          category: category.trim() || "Consumables",
          quantity: Math.max(1, Number(quantity) || 1),
          remarks: remarks.trim() || null,
        }),
      });
      toastSuccess("Consumable stock request submitted to Central Lab.");
      setSelectedItemId("");
      setCustomItemName("");
      setQuantity("50");
      setRemarks("");
      setTab("HISTORY");
      loadData();
    } catch (err: any) {
      toastError(err?.message || "Failed to submit request");
    } finally {
      setSubmitting(false);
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
              <Boxes className="h-5 w-5 text-primary" />
              <span>Consumables &amp; Stock Requests</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Order EDTA vials, fluoride/plain tubes, specimen bags, and printed letterpads from Central Lab.
            </p>
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={loadData} disabled={loading} className="gap-1.5 text-xs font-semibold">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-primary" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { key: "REQUEST", label: "Request Stock", icon: PlusCircle },
          { key: "MY_STOCK", label: `My Received Stock (${myStock.length})`, icon: PackageCheck },
          { key: "HISTORY", label: `Request History (${requests.length})`, icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as any)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "REQUEST" && (
        <form onSubmit={handleRequestSubmit} className="max-w-2xl bg-card border border-border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground border-b border-border/60 pb-2.5">New Consumable Requisition</h2>
          {catalog.length > 0 && (
            <label className="space-y-1.5 block">
              <span className="text-xs font-semibold text-foreground">Select from Central Lab Inventory (Optional)</span>
              <select
                value={selectedItemId}
                onChange={(e) => handleSelectCatalog(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              >
                <option value="">-- Custom Consumable / Preset Item --</option>
                {catalog.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} ({c.category || "General"} · Central Stock: {c.current_stock ?? 0} {c.unit || "pcs"})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="space-y-1.5 block">
              <span className="text-xs font-semibold text-foreground">Item Name *</span>
              <input
                type="text"
                required
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                placeholder="e.g. EDTA Lavender Vial 3ml / Gel SST"
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-semibold text-foreground">Category</span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-semibold text-foreground">Quantity Required *</span>
              <input
                type="number"
                min={1}
                max={50000}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs font-mono tabular-nums outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-semibold text-foreground">Delivery Note / Runner Instruction</span>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Send with morning sample pickup boy"
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={submitting} className="gap-1.5 text-xs font-bold min-h-[40px]">
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlusCircle className="h-3.5 w-3.5" />}
              <span>Submit Stock Request</span>
            </Button>
          </div>
        </form>
      )}

      {tab === "MY_STOCK" && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="My received stock" tabIndex={0}>
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                  <th className="py-3 px-4">Consumable Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Total Dispatched Qty</th>
                  <th className="py-3 px-4 text-right">Last Dispatched</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {myStock.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-muted-foreground">
                      No dispatched consumables logged yet.
                    </td>
                  </tr>
                ) : (
                  myStock.map((s, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-4 font-bold text-foreground">{s.item_name}</td>
                      <td className="py-3 px-4 text-muted-foreground">{s.category || "Consumables"}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {s.total_received}
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground">
                        {s.last_received_at ? new Date(s.last_received_at).toLocaleDateString("en-IN") : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "HISTORY" && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="Stock request history" tabIndex={0}>
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Item Name</th>
                  <th className="py-3 px-4 text-right">Requested Qty</th>
                  <th className="py-3 px-4 text-right">Approved Qty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Central Lab Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      No stock requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  requests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 text-muted-foreground">
                        {r.created_at ? new Date(r.created_at).toLocaleDateString("en-IN") : "—"}
                      </td>
                      <td className="py-3 px-4 font-semibold text-foreground">{r.item_name}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{r.quantity}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{r.approved_quantity ?? "—"}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            r.status === "DISPATCHED" || r.status === "APPROVED"
                              ? "bg-emerald-500/10 text-emerald-700"
                              : r.status === "REJECTED"
                                ? "bg-rose-500/10 text-rose-700"
                                : "bg-amber-500/10 text-amber-700"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">{r.admin_remarks || r.remarks || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
