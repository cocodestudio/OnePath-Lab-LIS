"use client";

import React, { useEffect, useState } from "react";
import PackageCheck from "@icons-d2/react/icons/box-linear";
import MessageSquare from "@icons-d2/react/icons/chat-round-line-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import XCircle from "@icons-d2/react/icons/close-linear";
import Send from "@icons-d2/react/icons/send-square-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export function B2bAdminQueues() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [subTab, setSubTab] = useState<"STOCK" | "QUERIES">("STOCK");
  const [loading, setLoading] = useState(true);
  const [stockRequests, setStockRequests] = useState<any[]>([]);
  const [clinicalMessages, setClinicalMessages] = useState<any[]>([]);
  const [actingId, setActingId] = useState<string | number | null>(null);
  const [replyTextByReport, setReplyTextByReport] = useState<Record<string, string>>({});

  const loadQueues = async () => {
    try {
      setLoading(true);
      const [invRes, qRes] = await Promise.allSettled([
        fetchFromLaravel("/b2b/inventory", { skipCache: true }),
        fetchFromLaravel("/b2b/clinical-queries", { skipCache: true }),
      ]);
      if (invRes.status === "fulfilled") {
        setStockRequests(Array.isArray(invRes.value?.requests) ? invRes.value.requests : []);
      }
      if (qRes.status === "fulfilled") {
        setClinicalMessages(Array.isArray(qRes.value?.messages) ? qRes.value.messages : []);
      }
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueues();
  }, []);

  const handleStockAction = async (reqItem: any, action: "APPROVE" | "DISPATCH" | "REJECT") => {
    try {
      setActingId(reqItem.id);
      await fetchFromLaravel(`/b2b/inventory/requests/${reqItem.id}/action`, {
        method: "POST",
        body: JSON.stringify({
          action,
          approved_quantity: action === "REJECT" ? 0 : reqItem.quantity,
        }),
      });
      toastSuccess(`Request ${action.toLowerCase()}ed.`);
      loadQueues();
    } catch (err: any) {
      toastError(err?.message || "Failed to process stock request");
    } finally {
      setActingId(null);
    }
  };

  const handleAdminReply = async (reportId: string) => {
    const msg = (replyTextByReport[reportId] || "").trim();
    if (!msg) return;
    try {
      setActingId(reportId);
      await fetchFromLaravel(`/b2b/clinical-queries/${reportId}`, {
        method: "POST",
        body: JSON.stringify({ message: msg }),
      });
      setReplyTextByReport((prev) => ({ ...prev, [reportId]: "" }));
      toastSuccess("Reply sent to B2B partner.");
      loadQueues();
    } catch (err: any) {
      toastError(err?.message || "Failed to post reply");
    } finally {
      setActingId(null);
    }
  };

  // Group clinical queries by report_id
  const groupedThreads = React.useMemo(() => {
    const map = new Map<string, { report_id: string; report: any; messages: any[]; status: string }>();
    for (const m of clinicalMessages) {
      const rid = String(m.report_id);
      if (!map.has(rid)) {
        map.set(rid, { report_id: rid, report: m.report, messages: [], status: m.status || "OPEN" });
      }
      map.get(rid)!.messages.push(m);
    }
    return Array.from(map.values());
  }, [clinicalMessages]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-border bg-muted/40">
          <button
            type="button"
            onClick={() => setSubTab("STOCK")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === "STOCK" ? "bg-card text-foreground shadow-xs border border-border" : "text-muted-foreground"
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            <span>Consumable Requests ({stockRequests.filter((r) => r.status === "PENDING").length} Pending)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("QUERIES")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === "QUERIES" ? "bg-card text-foreground shadow-xs border border-border" : "text-muted-foreground"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Clinical Queries ({groupedThreads.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadQueues}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-primary" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {subTab === "STOCK" && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                  <th className="py-3 px-4">Partner</th>
                  <th className="py-3 px-4">Consumable Item</th>
                  <th className="py-3 px-4 text-right">Qty Requested</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {stockRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-muted-foreground">
                      No partner stock requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  stockRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-muted/20">
                      <td className="py-3 px-4">
                        <div className="font-bold text-foreground">{req.partner?.lab_name || req.partner?.name || "Partner"}</div>
                        <div className="text-[11px] text-muted-foreground">{req.remarks || "Standard requisition"}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-foreground">{req.item_name}</div>
                        <div className="text-[11px] text-muted-foreground">{req.category || "Consumables"}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{req.quantity}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            req.status === "DISPATCHED" || req.status === "APPROVED"
                              ? "bg-emerald-500/10 text-emerald-700"
                              : req.status === "REJECTED"
                                ? "bg-rose-500/10 text-rose-700"
                                : "bg-amber-500/10 text-amber-700"
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {req.status === "PENDING" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={actingId === req.id}
                              onClick={() => handleStockAction(req, "DISPATCH")}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 inline-flex items-center gap-1 cursor-pointer"
                            >
                              {actingId === req.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                              <span>Dispatch</span>
                            </button>
                            <button
                              type="button"
                              disabled={actingId === req.id}
                              onClick={() => handleStockAction(req, "REJECT")}
                              className="px-2.5 py-1 rounded border border-rose-500/40 text-rose-700 text-[11px] font-semibold hover:bg-rose-500/10 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="h-3 w-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground font-mono">
                            Approved Qty: {req.approved_quantity ?? 0}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "QUERIES" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupedThreads.length === 0 ? (
            <div className="md:col-span-2 p-10 rounded-xl border border-border bg-card text-center text-xs text-muted-foreground">
              No clinical history queries from B2B partners.
            </div>
          ) : (
            groupedThreads.map((t) => (
              <div key={t.report_id} className="p-4 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                  <div>
                    <p className="text-xs font-bold text-foreground">
                      {t.report?.patient?.name || "Patient"} · <span className="font-mono text-primary">{t.report?.custom_id || t.report_id}</span>
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-muted text-foreground">{t.status}</span>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {t.messages.slice().reverse().map((m: any) => (
                    <div key={m.id} className="p-2 rounded-lg bg-muted/30 text-xs">
                      <span className="font-bold text-foreground">{m.sender_name || m.sender_role}: </span>
                      <span className="text-muted-foreground">{m.message}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={replyTextByReport[t.report_id] || ""}
                    onChange={(e) => setReplyTextByReport((p) => ({ ...p, [t.report_id]: e.target.value }))}
                    placeholder="Reply to partner..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-border bg-background text-xs focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    disabled={actingId === t.report_id}
                    onClick={() => handleAdminReply(t.report_id)}
                    className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="h-3 w-3" />
                    <span>Send</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
