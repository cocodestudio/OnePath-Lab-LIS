"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import MessageSquare from "@icons-d2/react/icons/chat-round-line-linear";
import Send from "@icons-d2/react/icons/send-square-linear";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import Search from "@icons-d2/react/icons/magnifier-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export default function B2bClinicalHistoryPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);

  const loadThreads = async () => {
    try {
      setLoading(true);
      const res = await fetchFromLaravel("/b2b/clinical-queries", { skipCache: true });
      const msgs = Array.isArray(res?.messages) ? res.messages : [];
      const reps = Array.isArray(res?.reports) ? res.reports : [];
      setMessages(msgs);
      setReports(reps);
      if (!selectedReportId && reps.length > 0) {
        setSelectedReportId(String(reps[0].id));
      }
    } catch {
      toastError("Failed to load clinical query threads.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter(
      (r) =>
        String(r.patient?.name || "").toLowerCase().includes(q) ||
        String(r.custom_id || "").toLowerCase().includes(q)
    );
  }, [reports, search]);

  const activeThreadMessages = useMemo(() => {
    return messages
      .filter((m) => String(m.report_id) === String(selectedReportId))
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [messages, selectedReportId]);

  const selectedReport = useMemo(
    () => reports.find((r) => String(r.id) === String(selectedReportId)) || null,
    [reports, selectedReportId]
  );

  const threadStatus = activeThreadMessages[activeThreadMessages.length - 1]?.status || "OPEN";

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReportId || !newMessage.trim()) return;
    try {
      setSending(true);
      await fetchFromLaravel(`/b2b/clinical-queries/${selectedReportId}`, {
        method: "POST",
        body: JSON.stringify({ message: newMessage.trim() }),
      });
      setNewMessage("");
      toastSuccess("Clinical note sent to Central Lab.");
      loadThreads();
    } catch (err: any) {
      toastError(err?.message || "Failed to post message");
    } finally {
      setSending(false);
    }
  };

  const handleToggleResolve = async () => {
    if (!selectedReportId) return;
    const nextStatus = threadStatus === "RESOLVED" ? "OPEN" : "RESOLVED";
    try {
      await fetchFromLaravel(`/b2b/clinical-queries/${selectedReportId}/resolve`, {
        method: "POST",
        body: JSON.stringify({ status: nextStatus }),
      });
      toastSuccess(`Thread marked as ${nextStatus}.`);
      loadThreads();
    } catch {
      toastError("Could not update thread status.");
    }
  };

  return (
    <div className="space-y-5 pb-10 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              <span>Clinical History &amp; Lab Queries</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Share clinical context, prior reports, or repeat-sample queries directly with Central Lab Pathologists.
            </p>
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={loadThreads} disabled={loading} className="gap-1.5 text-xs font-semibold">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-primary" : ""}`} />
          <span>Sync Threads</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Pane: Bookings Selector */}
        <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col max-h-[560px]">
          <div className="p-3 border-b border-border bg-muted/20">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter bookings..."
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="divide-y divide-border/60 overflow-y-auto flex-1">
            {filteredReports.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">No partner bookings available.</p>
            ) : (
              filteredReports.map((rep) => {
                const count = messages.filter((m) => String(m.report_id) === String(rep.id)).length;
                const active = String(selectedReportId) === String(rep.id);
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setSelectedReportId(String(rep.id))}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active ? "bg-primary/10 border-l-2 border-primary" : "hover:bg-muted/30"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{rep.patient?.name || "Patient"}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">
                        {rep.custom_id || rep.id} · {rep.status}
                      </p>
                    </div>
                    {count > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-[11px] font-bold tabular-nums shrink-0">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Conversation Thread */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl flex flex-col min-h-[460px] max-h-[560px]">
          {selectedReport ? (
            <>
              <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    {selectedReport.patient?.name || "Patient"} ·{" "}
                    <span className="font-mono text-primary">{selectedReport.custom_id}</span>
                  </h2>
                  <p className="text-[11px] text-muted-foreground">Status: {selectedReport.status}</p>
                </div>
                {activeThreadMessages.length > 0 && (
                  <Button type="button" size="sm" variant="outline" onClick={handleToggleResolve} className="h-8 gap-1.5 text-xs font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{threadStatus === "RESOLVED" ? "Reopen Query" : "Mark Resolved"}</span>
                  </Button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {activeThreadMessages.length === 0 ? (
                  <div className="py-16 text-center text-xs text-muted-foreground space-y-1">
                    <MessageSquare className="h-7 w-7 mx-auto opacity-30" />
                    <p className="font-semibold text-foreground">No clinical history submitted yet</p>
                    <p>Send symptoms, clinical notes, or urgent lab instructions below.</p>
                  </div>
                ) : (
                  activeThreadMessages.map((msg) => {
                    const isSelf = msg.sender_role === "B2B";
                    return (
                      <div key={msg.id} className={`flex flex-col ${isSelf ? "items-end" : "items-start"}`}>
                        <div
                          className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-xs border ${
                            isSelf
                              ? "bg-primary/10 border-primary/25 text-foreground"
                              : "bg-muted/40 border-border text-foreground"
                          }`}
                        >
                          <p className="font-bold text-[11px] text-muted-foreground mb-0.5">
                            {msg.sender_name || msg.sender_role}
                          </p>
                          <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                          <p className="text-[10px] text-muted-foreground mt-1 text-right">
                            {new Date(msg.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="p-3.5 border-t border-border bg-muted/20 flex items-center gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Write clinical history or pathologist query..."
                  className="flex-1 h-10 px-3.5 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
                />
                <Button type="submit" disabled={sending || !newMessage.trim()} className="h-10 px-4 gap-1.5 text-xs font-bold">
                  {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>Send</span>
                </Button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-10 text-xs text-muted-foreground">
              Select a patient booking from the left to view or start a clinical thread.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
