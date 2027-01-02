"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";
import Upload from "@icons-d2/react/icons/upload-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import Save from "@icons-d2/react/vadivam/icons/save";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Award from "@icons-d2/react/vadivam/icons/award";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export default function B2bProfileKycPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [docMode, setDocMode] = useState<"FORM" | "CERTIFICATE" | "AUTH_LETTER">("FORM");

  const [form, setForm] = useState({
    lab_name: "",
    phone: "",
    pan_number: "",
    aadhaar_last4: "",
    gst_number: "",
    registration_number: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    aadhaar_doc_data: "",
    pan_doc_data: "",
    certificate_doc_data: "",
  });

  const loadProfile = async () => {
    try {
      setLoading(true);
      const res = await fetchFromLaravel("/b2b/profile-kyc", { skipCache: true });
      const p = res?.profile;
      if (p) {
        setProfile(p);
        const kyc = p.kyc_details || {};
        setForm({
          lab_name: p.lab_name || p.name || "",
          phone: p.phone || "",
          pan_number: kyc.pan_number || "",
          aadhaar_last4: kyc.aadhaar_last4 || "",
          gst_number: kyc.gst_number || "",
          registration_number: kyc.registration_number || "",
          address: kyc.address || "",
          city: kyc.city || "",
          state: kyc.state || "",
          pincode: kyc.pincode || "",
          aadhaar_doc_data: kyc.aadhaar_doc_data || "",
          pan_doc_data: kyc.pan_doc_data || "",
          certificate_doc_data: kyc.certificate_doc_data || "",
        });
      }
    } catch {
      toastError("Failed to fetch partner profile & KYC details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleDocUpload = (field: "aadhaar_doc_data" | "pan_doc_data" | "certificate_doc_data", file?: File) => {
    if (!file) return;
    if (file.size > 1_800_000) {
      toastError("Document photo must be under 1.8 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, [field]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await fetchFromLaravel("/b2b/profile-kyc", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      toastSuccess("Profile & KYC documents submitted for central lab verification.");
      loadProfile();
    } catch (err: any) {
      toastError(err?.message || "Failed to save KYC");
    } finally {
      setSaving(false);
    }
  };

  const kycStatus = String(profile?.kyc_details?.kyc_status || "PENDING");

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4 print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2 flex-wrap">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <span>Partner Profile, KYC &amp; Certificates</span>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                  kycStatus === "VERIFIED"
                    ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                    : kycStatus === "REJECTED"
                      ? "bg-rose-500/10 text-rose-700 border-rose-500/30"
                      : "bg-amber-500/10 text-amber-700 border-amber-500/30"
                }`}
              >
                KYC: {kycStatus}
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Submit statutory verification documents and print your authorized B2B partner certificate or letter.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "FORM", label: "KYC Details" },
            { id: "CERTIFICATE", label: "Partner Certificate" },
            { id: "AUTH_LETTER", label: "Authorization Letter" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setDocMode(m.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                docMode === m.id ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-muted-foreground">Loading partner profile...</div>
      ) : docMode === "FORM" ? (
        <form onSubmit={handleSave} className="bg-card border border-border rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Registered Center Name *</span>
              <input
                type="text"
                required
                value={form.lab_name}
                onChange={(e) => setForm({ ...form, lab_name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Contact Phone</span>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">PAN Number</span>
              <input
                type="text"
                value={form.pan_number}
                onChange={(e) => setForm({ ...form, pan_number: e.target.value.toUpperCase() })}
                placeholder="ABCDE1234F"
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs font-mono outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Aadhaar Last 4 Digits</span>
              <input
                type="text"
                maxLength={12}
                value={form.aadhaar_last4}
                onChange={(e) => setForm({ ...form, aadhaar_last4: e.target.value })}
                placeholder="XXXX"
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs font-mono outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">GSTIN (Optional)</span>
              <input
                type="text"
                value={form.gst_number}
                onChange={(e) => setForm({ ...form, gst_number: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs font-mono outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">Clinic / Lab Registration No.</span>
              <input
                type="text"
                value={form.registration_number}
                onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs font-mono outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="text-xs font-semibold">Full Address</span>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold">City &amp; Pincode</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City"
                  className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
                />
                <input
                  type="text"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  placeholder="PIN"
                  className="w-24 px-3 py-2 rounded-lg border border-border bg-background text-xs font-mono outline-none focus:border-primary"
                />
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border/60">
            {[
              { field: "aadhaar_doc_data" as const, label: "Aadhaar Front / Back Photo" },
              { field: "pan_doc_data" as const, label: "PAN Card Copy" },
              { field: "certificate_doc_data" as const, label: "Shop Act / Lab Registration" },
            ].map((doc) => (
              <div key={doc.field} className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-2.5">
                <span className="text-xs font-semibold text-foreground block">{doc.label}</span>
                {form[doc.field] && (
                  <img src={form[doc.field]} alt={doc.label} className="w-full h-24 object-cover rounded-lg border border-border" />
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold cursor-pointer hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload / Camera</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleDocUpload(doc.field, e.target.files?.[0])}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving} className="gap-1.5 text-xs font-bold min-h-[40px]">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Submit KYC for Verification</span>
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end print:hidden">
            <Button type="button" onClick={() => window.print()} className="gap-1.5 text-xs font-bold">
              <Printer className="h-4 w-4" />
              <span>Print Document</span>
            </Button>
          </div>

          <div className="max-w-3xl mx-auto bg-white text-slate-900 border-4 border-double border-emerald-800 rounded-xl p-8 sm:p-12 space-y-6 shadow-md">
            <div className="text-center border-b border-slate-200 pb-5 space-y-2">
              <Award className="h-10 w-10 text-emerald-700 mx-auto" />
              <h2 className="text-2xl font-bold tracking-tight uppercase text-slate-900">
                {docMode === "CERTIFICATE" ? "Authorized Collection Partner Certificate" : "Official Authorization Letter"}
              </h2>
              <p className="text-xs text-slate-600">
                Issued by {profile?.central_lab?.name || "OnePath Diagnostic Reference Lab"} ({profile?.central_lab?.code || "OPL"})
              </p>
            </div>

            <div className="text-sm leading-relaxed space-y-4 text-slate-700">
              <p>
                This is to certify that{" "}
                <strong className="text-slate-900">{profile?.lab_name || profile?.name}</strong> (Partner Code:{" "}
                <span className="font-mono font-bold text-emerald-800">{profile?.center_code || `B2B-${profile?.id}`}</span>, Email:{" "}
                <span className="font-mono">{profile?.email}</span>) is an authorized specimen collection and diagnostic referral partner affiliated with{" "}
                <strong>{profile?.central_lab?.name || "OnePath Diagnostic Reference Lab"}</strong>.
              </p>
              {form.address && (
                <p>
                  <strong>Registered Premises:</strong> {form.address}
                  {form.city ? `, ${form.city}` : ""}
                  {form.pincode ? ` - ${form.pincode}` : ""}
                </p>
              )}
              <p>
                They are authorized to book diagnostic requisitions, collect pre-analytical specimens, and access verified electronic reports via our secure LIS portal subject to central quality compliance.
              </p>
            </div>

            <div className="pt-8 border-t border-slate-200 flex items-end justify-between text-xs text-slate-600">
              <div>
                <p>Issued Date: {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
                <p>KYC Status: {kycStatus}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-900">Authorized Signatory</p>
                <p>{profile?.central_lab?.name || "Central Reference Laboratory"}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
