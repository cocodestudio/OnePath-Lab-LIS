"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import FileSpreadsheet from "@icons-d2/react/icons/file-text-linear";
import Upload from "@icons-d2/react/icons/upload-linear";
import Download from "@icons-d2/react/icons/download-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import Barcode from "@icons-d2/react/icons/barcode-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import Plus from "@icons-d2/react/icons/add-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import Printer from "@icons-d2/react/icons/printer-linear";
import { Button } from "@/components/ui/button";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

interface DraftBulkRow {
  id: string;
  patient_name: string;
  age: number;
  gender: string;
  phone: string;
  ref_doctor: string;
  barcode: string;
  test_codes: string[];
}

export default function B2bBulkBookingPage() {
  const { success: toastSuccess, error: toastError } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [rows, setRows] = useState<DraftBulkRow[]>([
    {
      id: "row-1",
      patient_name: "",
      age: 30,
      gender: "Male",
      phone: "",
      ref_doctor: "Self",
      barcode: "",
      test_codes: [],
    },
  ]);
  const [testCodeInputByRow, setTestCodeInputByRow] = useState<Record<string, string>>({});
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<any | null>(null);
  const [createdResult, setCreatedResult] = useState<any | null>(null);

  const downloadTemplate = () => {
    const headers = ["PatientName", "Age", "Gender", "Phone", "RefDoctor", "Barcode(Optional)", "TestCodes(CommaSeparated)"];
    const sample1 = ["Rajesh Sharma", "42", "Male", "9876543210", "Dr. Mehta", "", "CBC,LFT"];
    const sample2 = ["Anita Verma", "31", "Female", "9811122233", "Self", "BAR1024", "TSH,HB"];
    const csv = [headers.join(","), sample1.map((v) => `"${v}"`).join(","), sample2.map((v) => `"${v}"`).join(",")].join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "OnePath_B2B_Bulk_Booking_Template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const parseCsvLine = (line: string, delimiter: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (text.startsWith("PK\u0003\u0004")) {
        toastError("Please save your spreadsheet as CSV (UTF-8) using Template CSV, or copy-paste cells cleanly.");
        return;
      }
      const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
      if (lines.length < 2) {
        toastError("Uploaded CSV must contain a header row and at least 1 patient row.");
        return;
      }

      const delimiter = lines[0].includes("\t") ? "\t" : ",";
      const headers = parseCsvLine(lines[0], delimiter).map((h) => h.toLowerCase());
      const findIdx = (keys: string[]) => headers.findIndex((h) => keys.some((k) => h.includes(k)));

      const nameIdx = findIdx(["patientname", "patient_name", "name"]);
      const ageIdx = findIdx(["age"]);
      const genderIdx = findIdx(["gender", "sex"]);
      const phoneIdx = findIdx(["phone", "mobile"]);
      const docIdx = findIdx(["refdoctor", "ref_doctor", "doctor"]);
      const barIdx = findIdx(["barcode"]);
      const codesIdx = findIdx(["testcodes", "test_codes", "tests", "code"]);

      if (nameIdx === -1 || codesIdx === -1) {
        toastError("Required columns missing. Download Template CSV for expected column headers.");
        return;
      }

      const parsed: DraftBulkRow[] = [];
      for (let i = 1; i < Math.min(lines.length, 101); i++) {
        const cols = parseCsvLine(lines[i], delimiter);
        const patName = (cols[nameIdx] || "").trim();
        if (!patName) continue;
        const codes = String(cols[codesIdx] || "")
          .split(/[;|]+/)
          .flatMap((s) => s.split(","))
          .map((s) => s.trim())
          .filter(Boolean);
        parsed.push({
          id: `imp-${Date.now()}-${i}`,
          patient_name: patName,
          age: ageIdx >= 0 ? Number(cols[ageIdx]) || 30 : 30,
          gender: genderIdx >= 0 ? cols[genderIdx] || "Male" : "Male",
          phone: phoneIdx >= 0 ? cols[phoneIdx] || "" : "",
          ref_doctor: docIdx >= 0 ? cols[docIdx] || "Self" : "Self",
          barcode: barIdx >= 0 ? cols[barIdx] || "" : "",
          test_codes: codes,
        });
      }

      if (!parsed.length) {
        toastError("No valid patient rows detected in CSV.");
        return;
      }

      setRows(parsed);
      const rawTextMap: Record<string, string> = {};
      parsed.forEach((p) => {
        rawTextMap[p.id] = p.test_codes.join(", ");
      });
      setTestCodeInputByRow(rawTextMap);
      toastSuccess(`Loaded ${parsed.length} row(s) from ${file.name}.`);
    } catch (err: any) {
      toastError(err?.message || "Failed to parse CSV file");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRowChange = (id: string, field: keyof DraftBulkRow, value: any) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleTestCodesInput = (id: string, raw: string) => {
    setTestCodeInputByRow((prev) => ({ ...prev, [id]: raw }));
    const parsed = raw
      .split(/[;,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    handleRowChange(id, "test_codes", parsed);
  };

  const addEmptyRow = () => {
    if (rows.length >= 100) {
      toastError("Maximum 100 rows per bulk batch.");
      return;
    }
    const newId = `row-${Date.now()}`;
    setRows((prev) => [
      ...prev,
      {
        id: newId,
        patient_name: "",
        age: 30,
        gender: "Male",
        phone: "",
        ref_doctor: "Self",
        barcode: "",
        test_codes: [],
      },
    ]);
  };

  const removeRow = (id: string) => {
    if (rows.length === 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const runDryValidation = async () => {
    const cleanRows = rows.filter((r) => r.patient_name.trim() && r.test_codes.length > 0);
    if (!cleanRows.length) {
      toastError("Add at least 1 patient row with Name and Test Code(s).");
      return;
    }
    try {
      setValidating(true);
      const res = await fetchFromLaravel("/b2b/bulk-booking", {
        method: "POST",
        body: JSON.stringify({
          validate_only: true,
          rows: cleanRows.map((r) => ({
            patient_name: r.patient_name,
            age: Number(r.age) || 30,
            gender: r.gender || "Male",
            phone: r.phone || "N/A",
            ref_doctor: r.ref_doctor || "Self",
            barcode: r.barcode || undefined,
            test_codes: r.test_codes,
          })),
        }),
      });
      setPreview(res?.preview || null);
      setStep(2);
    } catch (err: any) {
      toastError(err?.message || "Validation failed");
    } finally {
      setValidating(false);
    }
  };

  const commitBatchBooking = async () => {
    const cleanRows = rows.filter((r) => r.patient_name.trim() && r.test_codes.length > 0);
    if (!cleanRows.length) return;
    try {
      setSubmitting(true);
      const res = await fetchFromLaravel("/b2b/bulk-booking", {
        method: "POST",
        body: JSON.stringify({
          validate_only: false,
          rows: cleanRows.map((r) => ({
            patient_name: r.patient_name,
            age: Number(r.age) || 30,
            gender: r.gender || "Male",
            phone: r.phone || "N/A",
            ref_doctor: r.ref_doctor || "Self",
            barcode: r.barcode || undefined,
            test_codes: r.test_codes,
          })),
        }),
      });
      setCreatedResult(res);
      setStep(3);
      toastSuccess(res?.message || "Bulk booking committed.");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("b2b_wallet_updated", { detail: res }));
      }
    } catch (err: any) {
      toastError(err?.message || "Batch import failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
            aria-label="Back to overview"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              <span>Smart Bulk Excel Booking</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Import batch orders from Excel/CSV, validate B2B prices &amp; vial barcodes, and debit wallet atomically.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={downloadTemplate} className="gap-1.5 text-xs font-semibold min-h-[40px] md:min-h-[36px]">
            <Download className="h-3.5 w-3.5" />
            <span>Template CSV</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileImport}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="gap-1.5 text-xs font-semibold min-h-[40px] md:min-h-[36px]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Excel / CSV</span>
          </Button>
        </div>
      </div>

      {/* Stepper Header */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 print:hidden">
        {[
          { n: 1, title: "1. Prepare Rows" },
          { n: 2, title: "2. Price & Lock Check" },
          { n: 3, title: "3. Barcodes Allocated" },
        ].map((item) => (
          <div
            key={item.n}
            className={`px-3 py-2.5 rounded-lg border text-xs font-semibold text-center ${
              step === item.n
                ? "bg-primary/10 border-primary text-primary"
                : step > item.n
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                  : "bg-card border-border text-muted-foreground"
            }`}
          >
            {item.title}
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-muted/20">
            <span className="text-xs font-bold text-foreground">
              Batch Rows ({rows.length} / 100 max)
            </span>
            <Button type="button" size="sm" variant="outline" onClick={addEmptyRow} className="gap-1.5 text-xs font-semibold h-8">
              <Plus className="h-3.5 w-3.5" />
              <span>Add Row</span>
            </Button>
          </div>

          <div className="overflow-x-auto" role="region" aria-label="Bulk booking draft table" tabIndex={0}>
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-[11px] font-bold uppercase text-muted-foreground">
                  <th className="py-2.5 px-3 w-10">#</th>
                  <th className="py-2.5 px-3">Patient Name *</th>
                  <th className="py-2.5 px-3 w-20">Age</th>
                  <th className="py-2.5 px-3 w-28">Gender</th>
                  <th className="py-2.5 px-3 w-36">Phone</th>
                  <th className="py-2.5 px-3 w-36">Barcode (Opt.)</th>
                  <th className="py-2.5 px-3">Test Codes (e.g. CBC, LFT) *</th>
                  <th className="py-2.5 px-3 w-12 text-right">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="py-2 px-3 font-mono text-muted-foreground tabular-nums">{idx + 1}</td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={row.patient_name}
                        onChange={(e) => handleRowChange(row.id, "patient_name", e.target.value)}
                        placeholder="Full name"
                        className="w-full px-2.5 py-1.5 rounded-md border border-border bg-background text-xs outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={0}
                        max={130}
                        value={row.age}
                        onChange={(e) => handleRowChange(row.id, "age", Number(e.target.value))}
                        className="w-full px-2 py-1.5 rounded-md border border-border bg-background text-xs font-mono tabular-nums outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={row.gender}
                        onChange={(e) => handleRowChange(row.id, "gender", e.target.value)}
                        className="w-full px-2 py-1.5 rounded-md border border-border bg-background text-xs outline-none focus:border-primary"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={row.phone}
                        onChange={(e) => handleRowChange(row.id, "phone", e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full px-2.5 py-1.5 rounded-md border border-border bg-background text-xs font-mono outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={row.barcode}
                        onChange={(e) => handleRowChange(row.id, "barcode", e.target.value)}
                        placeholder="Auto if blank"
                        className="w-full px-2.5 py-1.5 rounded-md border border-border bg-background text-xs font-mono outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={testCodeInputByRow[row.id] ?? row.test_codes.join(", ")}
                        onChange={(e) => handleTestCodesInput(row.id, e.target.value)}
                        placeholder="CBC, LFT, TSH"
                        className="w-full px-2.5 py-1.5 rounded-md border border-border bg-background text-xs font-mono outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        disabled={rows.length === 1}
                        className="p-1.5 rounded text-muted-foreground hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                        aria-label="Remove row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
            <Button type="button" onClick={runDryValidation} disabled={validating} className="gap-1.5 text-xs font-bold min-h-[40px]">
              {validating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Validate Tests &amp; Calculate Price</span>
            </Button>
          </div>
        </div>
      )}

      {step === 2 && preview && (
        <div className="space-y-4">
          {preview.errors?.length > 0 && (
            <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 space-y-2 text-xs">
              <p className="font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" />
                <span>{preview.errors.length} Row(s) Have Unmatched Test Codes</span>
              </p>
              <ul className="list-disc pl-5 space-y-0.5 text-foreground">
                {preview.errors.map((err: any, i: number) => (
                  <li key={i}>
                    Row {err.row} ({err.patient_name}): {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!preview.lock_allowed && (
            <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs font-semibold text-amber-800 dark:text-amber-300">
              {preview.lock_message || "Wallet / credit restrictions prevent importing this batch."}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-border bg-card">
              <span className="text-xs text-muted-foreground block">Valid Patients</span>
              <span className="text-2xl font-bold tabular-nums text-foreground">{preview.valid_count}</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-card">
              <span className="text-xs text-muted-foreground block">Total Batch B2B Charge</span>
              <span className="text-2xl font-bold tabular-nums font-mono text-primary">
                ₹{Number(preview.total_cost || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-card">
              <span className="text-xs text-muted-foreground block">Current Wallet Balance</span>
              <span className="text-2xl font-bold tabular-nums font-mono text-foreground">
                ₹{Number(preview.wallet_balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto" role="region" aria-label="Validated batch preview" tabIndex={0}>
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4">Assigned Barcode</th>
                    <th className="py-2.5 px-4">Tube Types Required</th>
                    <th className="py-2.5 px-4">Matched Tests</th>
                    <th className="py-2.5 px-4 text-right">B2B Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {(preview.rows || []).map((r: any, idx: number) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-4 font-semibold text-foreground">{r.patient_name}</td>
                      <td className="py-2.5 px-4 font-mono text-primary font-bold">{r.barcode}</td>
                      <td className="py-2.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {(r.vials || []).map((v: string) => (
                            <span key={v} className="px-2 py-0.5 rounded bg-muted border border-border text-[11px] font-semibold">
                              {v}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-muted-foreground">{(r.test_names || []).join(", ")}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">₹{Number(r.cost || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={() => setStep(1)} className="text-xs font-semibold">
                &larr; Edit Rows
              </Button>
              <Button
                type="button"
                disabled={submitting || !preview.lock_allowed || (preview.errors?.length || 0) > 0 || !preview.valid_count}
                onClick={commitBatchBooking}
                className="gap-1.5 text-xs font-bold min-h-[40px]"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>Confirm &amp; Debit ₹{Number(preview.total_cost || 0).toFixed(2)}</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === 3 && createdResult && (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
              <div className="text-xs">
                <p className="font-bold text-foreground text-sm">{createdResult.message}</p>
                <p className="text-muted-foreground mt-0.5 tabular-nums">
                  Total Debited: ₹{Number(createdResult.total_debited || 0).toFixed(2)} · Updated Wallet Balance: ₹{Number(createdResult.wallet_balance_after || 0).toFixed(2)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5 text-xs font-semibold">
                <Printer className="h-3.5 w-3.5" />
                <span>Print Barcodes</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setStep(1);
                  setCreatedResult(null);
                  setPreview(null);
                }}
                className="text-xs font-semibold"
              >
                New Batch
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(createdResult.created || []).map((c: any) => (
              <div key={c.report_id} className="p-4 rounded-xl border border-border bg-card space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-primary">{c.report_custom_id}</span>
                  <span className="font-mono text-xs font-bold tabular-nums">₹{Number(c.cost || 0).toFixed(2)}</span>
                </div>
                <p className="text-sm font-bold text-foreground">{c.patient_name}</p>
                <div className="pt-1.5 flex items-center gap-2 font-mono text-xs bg-muted/40 px-2.5 py-1.5 rounded border border-border">
                  <Barcode className="h-4 w-4 text-primary shrink-0" />
                  <span className="font-bold tracking-wider">{c.barcode}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
