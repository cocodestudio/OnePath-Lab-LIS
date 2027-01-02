"use client";

import React, { useEffect, useState } from "react";
import X from "@icons-d2/react/icons/close-linear";
import Shield from "@icons-d2/react/icons/shield-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import CreditCard from "@icons-d2/react/icons/card-linear";
import Calendar from "@icons-d2/react/icons/calendar-linear";
import FileCheck2 from "@icons-d2/react/icons/shield-check-linear";
import History from "@icons-d2/react/icons/history-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export interface B2bGovernancePartner {
  id: string | number;
  name: string;
  email: string;
  lab_name?: string;
  center_code?: string | null;
  b2b_tier?: string | null;
  wallet_balance?: number;
  credit_limit?: number;
  credit_expiry_date?: string | null;
  booking_lock?: boolean;
  credit_booking_lock?: boolean;
  report_lock?: boolean;
  child_print_lock?: boolean;
  status?: "active" | "suspended";
  kyc_details?: Record<string, any> | null;
}

interface B2bGovernanceModalProps {
  partner: B2bGovernancePartner | null;
  onClose: () => void;
  onSaved: () => void;
}

export function B2bGovernanceModal({ partner, onClose, onSaved }: B2bGovernanceModalProps) {
  const { success: toastSuccess, error: toastError } = useToast();
  const [activeTab, setActiveTab] = useState<"CONTROLS" | "KYC" | "AUDIT">("CONTROLS");
  const [saving, setSaving] = useState(false);

  const [creditLimit, setCreditLimit] = useState("0");
  const [creditExpiry, setCreditExpiry] = useState("");
  const [centerCode, setCenterCode] = useState("");
  const [b2bTier, setB2bTier] = useState("STANDARD");
  const [bookingLock, setBookingLock] = useState(false);
  const [creditBookingLock, setCreditBookingLock] = useState(false);
  const [reportLock, setReportLock] = useState(false);
  const [childPrintLock, setChildPrintLock] = useState(false);

  const [kycStatus, setKycStatus] = useState("PENDING");
  const [kycRemarks, setKycRemarks] = useState("");

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    if (!partner) return;
    setActiveTab("CONTROLS");
    setCreditLimit(String(partner.credit_limit ?? 0));
    setCreditExpiry(partner.credit_expiry_date ? String(partner.credit_expiry_date).slice(0, 10) : "");
    setCenterCode(partner.center_code || "");
    setB2bTier(String(partner.b2b_tier || "STANDARD").toUpperCase());
    setBookingLock(Boolean(partner.booking_lock));
    setCreditBookingLock(Boolean(partner.credit_booking_lock));
    setReportLock(Boolean(partner.report_lock));
    setChildPrintLock(Boolean(partner.child_print_lock));
    setKycStatus(String(partner.kyc_details?.kyc_status || "PENDING"));
    setKycRemarks(String(partner.kyc_details?.kyc_remarks || ""));
  }, [partner]);

  useEffect(() => {
    if (!partner || activeTab !== "AUDIT") return;
    let active = true;
    setLoadingLogs(true);
    fetchFromLaravel(`/collection-centers/${partner.id}/audit-logs`, { skipCache: true })
      .then((res) => {
        if (active) setAuditLogs(Array.isArray(res?.logs) ? res.logs : []);
      })
      .catch(() => {
        if (active) setAuditLogs([]);
      })
      .finally(() => {
        if (active) setLoadingLogs(false);
      });
    return () => {
      active = false;
    };
  }, [partner, activeTab]);

  if (!partner) return null;

  const handleSave = async (overrideKycStatus?: string) => {
    try {
      setSaving(true);
      const payload: Record<string, any> = {
        credit_limit: Math.max(0, Number(creditLimit) || 0),
        credit_expiry_date: creditExpiry.trim() || null,
        center_code: centerCode.trim() || null,
        b2b_tier: b2bTier,
        booking_lock: bookingLock,
        credit_booking_lock: creditBookingLock,
        report_lock: reportLock,
        child_print_lock: childPrintLock,
      };
      if (overrideKycStatus) {
        payload.kyc_status = overrideKycStatus;
        payload.kyc_remarks = kycRemarks.trim();
      }
      await fetchFromLaravel(`/collection-centers/${partner.id}/governance`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toastSuccess("B2B partner governance controls saved.");
      onSaved();
      if (!overrideKycStatus) {
        onClose();
      } else {
        setKycStatus(overrideKycStatus);
      }
    } catch (err: any) {
      toastError(err?.message || "Failed to update governance settings");
    } finally {
      setSaving(false);
    }
  };

  const kyc = partner.kyc_details || {};

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-card border border-border shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3 bg-muted/20">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2 truncate">
              <Shield className="h-4 w-4 text-primary shrink-0" />
              <span className="truncate">B2B Governance: {partner.name}</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {partner.email} · Wallet ₹{Number(partner.wallet_balance ?? 0).toFixed(2)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            aria-label="Close governance modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-border flex items-center gap-2 overflow-x-auto">
          {[
            { id: "CONTROLS", label: "Credit & Locks", icon: Lock },
            { id: "KYC", label: `KYC Verification (${kycStatus})`, icon: FileCheck2 },
            { id: "AUDIT", label: "Audit Trail", icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === "CONTROLS" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                    Sanctioned Credit Limit (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={creditLimit}
                    onChange={(e) => setCreditLimit(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm font-semibold tabular-nums focus:border-primary outline-none"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    Credit Expiry Date
                  </span>
                  <input
                    type="date"
                    value={creditExpiry}
                    onChange={(e) => setCreditExpiry(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm font-semibold focus:border-primary outline-none"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-foreground">Partner Center Code</span>
                  <input
                    type="text"
                    value={centerCode}
                    onChange={(e) => setCenterCode(e.target.value.toUpperCase())}
                    placeholder="e.g. NGP123"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm font-mono font-semibold focus:border-primary outline-none"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-foreground">Partner Classification Tier</span>
                  <select
                    value={b2bTier}
                    onChange={(e) => setB2bTier(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm font-semibold focus:border-primary outline-none cursor-pointer"
                  >
                    <option value="STANDARD">Standard Partner</option>
                    <option value="BRONZE">Bronze Partner</option>
                    <option value="SILVER">Silver Partner</option>
                    <option value="GOLD">Gold / Priority Partner</option>
                  </select>
                </label>
              </div>

              <div className="pt-2 space-y-2.5">
                <p className="text-xs font-bold text-foreground">Operational Lock Controls</p>
                {[
                  {
                    label: "Booking Lock",
                    desc: "Block all new patient and bulk bookings for this partner account.",
                    checked: bookingLock,
                    set: setBookingLock,
                  },
                  {
                    label: "Credit Booking Lock",
                    desc: "Prevent bookings when wallet balance cannot cover test charges.",
                    checked: creditBookingLock,
                    set: setCreditBookingLock,
                  },
                  {
                    label: "Report View / Print Lock",
                    desc: "Temporarily prevent downloading or viewing finalized patient reports.",
                    checked: reportLock,
                    set: setReportLock,
                  },
                  {
                    label: "Child / Patient Print Lock",
                    desc: "Hide patient-facing portal print links when partner dues are unsettled.",
                    checked: childPrintLock,
                    set: setChildPrintLock,
                  },
                ].map((item) => (
                  <label
                    key={item.label}
                    className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      item.checked ? "bg-rose-500/5 border-rose-500/30" : "bg-muted/20 border-border"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-foreground block">{item.label}</span>
                      <span className="text-[11px] text-muted-foreground block mt-0.5">{item.desc}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.set(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-rose-600 cursor-pointer shrink-0"
                    />
                  </label>
                ))}
              </div>
            </>
          )}

          {activeTab === "KYC" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-border bg-muted/20 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-muted-foreground block">PAN Number</span>
                  <span className="font-mono font-bold text-foreground">{kyc.pan_number || "Not submitted"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Aadhaar Last 4</span>
                  <span className="font-mono font-bold text-foreground">{kyc.aadhaar_last4 || "Not submitted"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">GSTIN</span>
                  <span className="font-mono font-bold text-foreground">{kyc.gst_number || "Not submitted"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Clinical Reg. No.</span>
                  <span className="font-mono font-bold text-foreground">{kyc.registration_number || "Not submitted"}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground block">Registered Address</span>
                  <span className="font-medium text-foreground">
                    {[kyc.address, kyc.city, kyc.state, kyc.pincode].filter(Boolean).join(", ") || "Not submitted"}
                  </span>
                </div>
              </div>

              {(kyc.aadhaar_doc_data || kyc.pan_doc_data || kyc.certificate_doc_data) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: "Aadhaar Doc", src: kyc.aadhaar_doc_data },
                    { label: "PAN Card", src: kyc.pan_doc_data },
                    { label: "Lab Certificate", src: kyc.certificate_doc_data },
                  ].map((doc) =>
                    doc.src ? (
                      <div key={doc.label} className="p-2 rounded-xl border border-border bg-background space-y-1.5">
                        <span className="text-[11px] font-bold text-muted-foreground block">{doc.label}</span>
                        <img src={doc.src} alt={doc.label} className="w-full h-24 object-cover rounded-lg border border-border/60" />
                      </div>
                    ) : null
                  )}
                </div>
              )}

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-foreground">Verification Remarks</span>
                <textarea
                  rows={2}
                  value={kycRemarks}
                  onChange={(e) => setKycRemarks(e.target.value)}
                  placeholder="Optional verification note or rejection reason..."
                  className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-xs focus:border-primary outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave("VERIFIED")}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Approve &amp; Verify KYC</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave("REJECTED")}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Reject KYC</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === "AUDIT" && (
            <div className="space-y-2">
              {loadingLogs ? (
                <div className="py-10 flex items-center justify-center text-muted-foreground text-xs gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading audit history...</span>
                </div>
              ) : auditLogs.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">No governance or activity logs recorded yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl border border-border bg-muted/20 text-xs flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-foreground">{log.action}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        By {log.actor_name || "System"} · {new Date(log.created_at).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-border bg-muted/20 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-border bg-card text-xs font-bold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Close
          </button>
          {activeTab === "CONTROLS" && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave()}
              className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-95 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Controls</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
