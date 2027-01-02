"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import LayoutTemplate from "@icons-d2/react/vadivam/icons/layout-template";
import Save from "@icons-d2/react/vadivam/icons/save";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Upload from "@icons-d2/react/icons/upload-linear";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel, getStoredUser } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export default function B2bBrandingPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    header_name: "",
    tagline: "",
    address: "",
    phone: "",
    email: "",
    logo_url: "",
    footer_text: "",
    doctor_name: "",
    doctor_qualification: "",
    signature_url: "",
    watermark_text: "",
    show_letterhead: true,
    header_height_px: 160,
    footer_height_px: 80,
    margin_top_px: 20,
    margin_bottom_px: 20,
    bill_prefix: "INV-",
    bill_footer_note: "Thank you for choosing our diagnostic services.",
    hide_amounts_on_bill: false,
  });

  useEffect(() => {
    fetchFromLaravel("/b2b/branding", { skipCache: true })
      .then((res) => {
        if (res?.branding && typeof res.branding === "object") {
          setForm((prev) => ({ ...prev, ...res.branding }));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleImageUpload = (field: "logo_url" | "signature_url", file?: File) => {
    if (!file) return;
    if (file.size > 1_500_000) {
      toastError("Image file must be under 1.5 MB.");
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
      const res = await fetchFromLaravel("/b2b/branding", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      if (typeof window !== "undefined") {
        const stored = getStoredUser() || {};
        stored.b2b_branding_settings = res?.branding || form;
        localStorage.setItem("lis_user", JSON.stringify(stored));
        window.dispatchEvent(new CustomEvent("user-updated"));
      }
      toastSuccess("White-label report and bill branding saved.");
    } catch (err: any) {
      toastError(err?.message || "Failed to save branding");
    } finally {
      setSaving(false);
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
              <LayoutTemplate className="h-5 w-5 text-primary" />
              <span>White-Label Branding &amp; Print Builder</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Customize your centre letterhead, doctor signature, page margins, and invoice styling for patient prints.
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-muted-foreground">Loading branding configuration...</div>
      ) : (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5 bg-card border border-border rounded-xl p-5">
            <h2 className="text-sm font-bold text-foreground border-b border-border/60 pb-2.5">Report Letterhead &amp; Sign-Off</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-semibold text-foreground">Diagnostic Centre Display Name</span>
                <input
                  type="text"
                  value={form.header_name}
                  onChange={(e) => setForm({ ...form, header_name: e.target.value })}
                  placeholder="e.g. Apex Diagnostic Care"
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-semibold text-foreground">Subtitle / Tagline</span>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  placeholder="e.g. Automated Pathology & Preventive Health"
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
                />
              </label>
              <label className="space-y-1.5 block sm:col-span-2">
                <span className="text-xs font-semibold text-foreground">Center Address</span>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-semibold text-foreground">Contact Phone</span>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-semibold text-foreground">Sign-Off Pathologist / Doctor</span>
                <input
                  type="text"
                  value={form.doctor_name}
                  onChange={(e) => setForm({ ...form, doctor_name: e.target.value })}
                  placeholder="e.g. Dr. R. Kulkarni (MD Path)"
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-foreground block">Center Logo</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-background text-xs font-semibold cursor-pointer hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Logo</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleImageUpload("logo_url", e.target.files?.[0])} />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-foreground block">Doctor Signature Image</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-background text-xs font-semibold cursor-pointer hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Signature</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleImageUpload("signature_url", e.target.files?.[0])} />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
              <label className="space-y-1 block">
                <span className="text-[11px] font-semibold text-muted-foreground">Header Height (px)</span>
                <input
                  type="number"
                  min={40}
                  max={240}
                  value={form.header_height_px}
                  onChange={(e) => setForm({ ...form, header_height_px: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded border border-border bg-background text-xs font-mono"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] font-semibold text-muted-foreground">Footer Height (px)</span>
                <input
                  type="number"
                  min={30}
                  max={180}
                  value={form.footer_height_px}
                  onChange={(e) => setForm({ ...form, footer_height_px: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded border border-border bg-background text-xs font-mono"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] font-semibold text-muted-foreground">Bill Prefix</span>
                <input
                  type="text"
                  value={form.bill_prefix}
                  onChange={(e) => setForm({ ...form, bill_prefix: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-border bg-background text-xs font-mono"
                />
              </label>
              <label className="flex items-center gap-2 pt-4 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.show_letterhead}
                  onChange={(e) => setForm({ ...form, show_letterhead: e.target.checked })}
                  className="h-4 w-4 accent-primary"
                />
                <span>Default Letterhead</span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving} className="gap-1.5 text-xs font-bold min-h-[40px]">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>Save White-Label Settings</span>
              </Button>
            </div>
          </div>

          {/* Live Letterhead Preview Card */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-foreground border-b border-border/60 pb-2">Live Print Header Preview</h2>
            <div className="rounded-lg border border-border bg-white text-slate-900 p-4 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-3 border-b-2 border-emerald-700 pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {form.logo_url && (
                    <img src={form.logo_url} alt="Logo preview" className="h-10 w-10 object-contain rounded" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{form.header_name || "Your Diagnostic Centre"}</p>
                    <p className="text-[11px] text-slate-600 truncate">{form.tagline || "NABL Aligned Pathology Partner"}</p>
                  </div>
                </div>
                <div className="text-right text-[10px] text-slate-500 shrink-0">
                  <p>{form.phone || "+91 98XXXXXXXX"}</p>
                </div>
              </div>

              <div className="py-8 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded">
                Diagnostic Parameter Results Area
              </div>

              <div className="flex items-end justify-between pt-2 border-t border-slate-200 text-[10px]">
                <span className="text-slate-500 truncate max-w-[140px]">{form.footer_text || form.address || "Sample Report Footer"}</span>
                <div className="text-right">
                  {form.signature_url && (
                    <img src={form.signature_url} alt="Signature" className="h-7 object-contain ml-auto mb-0.5" />
                  )}
                  <p className="font-bold text-slate-800">{form.doctor_name || "Signing Pathologist"}</p>
                  <p className="text-slate-500">{form.doctor_qualification}</p>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
