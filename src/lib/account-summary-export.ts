import {
  buildXlsxWorkbookBytes,
  XLSX_STYLE,
  type XlsxCell,
  type XlsxSheetSpec,
} from "@/lib/xlsx-builder";

export type AccountLedgerType = "FULL_LEDGER" | "PAID" | "UNPAID" | "PARTIAL" | "DUE_ALL";

export interface AccountDirectoryItem {
  account_key: string;
  user_id: string | number | null;
  code: string;
  name: string;
  centre_name: string;
  role: string;
  role_label: string;
  rbac_scope: string;
  status: string;
  email?: string | null;
  phone?: string | null;
  wallet_balance?: number | null;
  rate_tier?: string | null;
  rate_list_name?: string | null;
  permissions?: string[];
}

export interface AccountSummaryMetrics {
  opening_balance: number;
  closing_balance: number;
  booking_amount: number;
  total_debit: number;
  total_credit: number;
  paid_amount: number;
  deposit_amount: number;
  cancellation_refund: number;
  due_amount: number;
  discount_amount: number;
  net_business: number;
  total_records: number;
  bill_count: number;
  paid_count: number;
  unpaid_count: number;
  partial_count: number;
}

export interface AccountSummaryRow {
  s_no: number;
  event_type: string;
  date_iso?: string | null;
  date_formatted: string;
  datetime_formatted: string;
  code: string;
  centre_name: string;
  reference: string;
  patient_id?: string | null;
  patient_name: string;
  mobile: string;
  age_sex: string;
  doctor_name: string;
  test_list: string;
  barcode_id: string;
  bill_amount: number;
  discount: number;
  debit: number;
  credit: number;
  refund_amount: number;
  due_amount: number;
  payment_mode: string;
  status: string;
  opening_balance: number;
  closing_balance: number;
  remarks: string;
}

export interface AccountSummaryResponse {
  status: string;
  period: {
    start_date: string;
    end_date: string;
    label: string;
    timezone: string;
  };
  ledger_type: AccountLedgerType;
  selected_account: AccountDirectoryItem;
  summary: AccountSummaryMetrics;
  pagination: {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  };
  rows: AccountSummaryRow[];
}

export const LEDGER_TYPE_OPTIONS: Array<{ value: AccountLedgerType; label: string; description: string }> = [
  { value: "FULL_LEDGER", label: "Full Ledger (Opening & Closing)", description: "All bills, wallet deposits, refunds & running balance" },
  { value: "PAID", label: "Paid Bills Only", description: "Only fully settled / paid bills" },
  { value: "UNPAID", label: "Unpaid Bills Only", description: "Only zero-paid pending bills" },
  { value: "PARTIAL", label: "Partial Paid Bills", description: "Bills with partial payment & pending balance" },
  { value: "DUE_ALL", label: "All Dues (Unpaid + Partial)", description: "All bills carrying an outstanding due balance" },
];

export function formatAccountOptionLabel(account: AccountDirectoryItem | null | undefined): string {
  if (!account) return "Select Account";
  const code = (account.code || "").trim();
  const name = (account.name || "").trim();
  const roleLabel = (account.role_label || account.role || "").trim();
  if (account.account_key === "ALL") {
    return `[${code}] ${name}`;
  }
  return `[${code}] ${name} (${roleLabel})`;
}

export function formatInrNumber(amount: number | string | null | undefined): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatInrCurrency(amount: number | string | null | undefined): string {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

function getStatusXlsxStyle(status: string): number {
  const s = String(status || "").toUpperCase();
  if (s === "PAID" || s === "CREDIT") return XLSX_STYLE.STATUS_PAID;
  if (s === "UNPAID" || s === "DEBIT") return XLSX_STYLE.STATUS_UNPAID;
  if (s === "PARTIAL") return XLSX_STYLE.STATUS_PARTIAL;
  return XLSX_STYLE.STATUS_INFO;
}

/**
 * Generates a styled, colored, multi-sheet .xlsx workbook completely in the browser
 * (0% AWS server CPU/RAM load) with proper column indexing, borders, auto-filters,
 * frozen header row, and semantic colors per column.
 */
export function buildAccountSummaryXlsxBytes(
  data: Pick<AccountSummaryResponse, "period" | "ledger_type" | "selected_account" | "summary" | "rows">
): Uint8Array {
  const acc = data.selected_account;
  const sum = data.summary;
  const rows = data.rows || [];

  const fullHeaders = [
    "#",
    "Date",
    "Code",
    "Centre Name",
    "Reference",
    "Patient Name",
    "Mobile",
    "Age/Sex",
    "Doctor Name",
    "Test List",
    "Barcode ID",
    "Bill Amount",
    "Discount",
    "Debit",
    "Credit / Paid",
    "Due Amount",
    "Mode",
    "Status",
    "Opening Balance",
    "Closing Balance",
    "Remarks",
  ];

  const fullRows: XlsxCell[][] = rows.map((row, idx) => [
    { value: row.s_no || idx + 1, type: "number", style: XLSX_STYLE.INDEX_CELL },
    { value: row.datetime_formatted || row.date_formatted || "", type: "string", style: XLSX_STYLE.INDEX_CELL },
    { value: row.code || "", type: "string", style: XLSX_STYLE.CODE_CELL },
    { value: row.centre_name || "", type: "string", style: XLSX_STYLE.DEFAULT },
    { value: row.reference || "", type: "string", style: XLSX_STYLE.DEFAULT },
    { value: row.patient_name || "", type: "string", style: XLSX_STYLE.DEFAULT },
    { value: row.mobile || "", type: "string", style: XLSX_STYLE.DEFAULT },
    { value: row.age_sex || "", type: "string", style: XLSX_STYLE.INDEX_CELL },
    { value: row.doctor_name || "", type: "string", style: XLSX_STYLE.DEFAULT },
    { value: row.test_list || "", type: "string", style: XLSX_STYLE.DEFAULT },
    { value: row.barcode_id || "", type: "string", style: XLSX_STYLE.DEFAULT },
    { value: Number(row.bill_amount || 0), type: "number", style: XLSX_STYLE.NUM_DEFAULT },
    { value: Number(row.discount || 0), type: "number", style: XLSX_STYLE.NUM_DEFAULT },
    { value: Number(row.debit || 0), type: "number", style: XLSX_STYLE.DEBIT_CELL },
    { value: Number(row.credit || 0), type: "number", style: XLSX_STYLE.CREDIT_CELL },
    { value: Number(row.due_amount || 0), type: "number", style: Number(row.due_amount || 0) > 0 ? XLSX_STYLE.DUE_CELL : XLSX_STYLE.NUM_DEFAULT },
    { value: row.payment_mode || "", type: "string", style: XLSX_STYLE.INDEX_CELL },
    { value: row.status || "", type: "string", style: getStatusXlsxStyle(row.status) },
    { value: Number(row.opening_balance || 0), type: "number", style: Number(row.opening_balance || 0) < 0 ? XLSX_STYLE.BAL_NEG : XLSX_STYLE.BAL_POS },
    { value: Number(row.closing_balance || 0), type: "number", style: Number(row.closing_balance || 0) < 0 ? XLSX_STYLE.BAL_NEG : XLSX_STYLE.BAL_POS },
    { value: row.remarks || "", type: "string", style: XLSX_STYLE.DEFAULT },
  ]);

  const fullTotals: XlsxCell[] = [
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "NET BUSINESS", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: acc?.code || "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: `Records: ${rows.length}`, type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: Number(sum?.booking_amount ?? 0), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: Number(sum?.discount_amount ?? 0), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: Number(sum?.total_debit ?? 0), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: Number(sum?.total_credit ?? 0), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: Number(sum?.due_amount ?? 0), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: data.ledger_type || "FULL_LEDGER", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: Number(sum?.opening_balance ?? 0), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: Number(sum?.closing_balance ?? 0), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: `Period: ${data.period?.label || ""}`, type: "string", style: XLSX_STYLE.TOTAL_LABEL },
  ];

  const sheet1: XlsxSheetSpec = {
    name: "Account Summary",
    headers: fullHeaders,
    rows: fullRows,
    totalsRow: fullTotals,
    headerStyleIndex: XLSX_STYLE.HEADER_EMERALD,
    colWidths: [7, 20, 14, 26, 18, 24, 14, 10, 22, 34, 16, 14, 12, 14, 14, 14, 11, 12, 16, 16, 32],
    freezeTopRow: true,
    autoFilter: true,
  };

  // Sheet 2: Compact Collection Report matching clean WPS/Excel layout
  const billRows = rows.filter((r) => r.event_type === "BILL");
  const collHeaders = [
    "#",
    "Date",
    "PatientName",
    "Mobile",
    "AgeSex",
    "Code",
    "CentreName",
    "DoctorName",
    "TestList",
    "BillAmount",
    "PaidAmount",
    "DueAmount",
    "Status",
  ];

  let collBillSum = 0;
  let collPaidSum = 0;
  let collDueSum = 0;

  const collRows: XlsxCell[][] = billRows.map((row, idx) => {
    const bAmt = Number(row.bill_amount || 0);
    const pAmt = Number(row.credit || 0);
    const dAmt = Number(row.due_amount || 0);
    collBillSum += bAmt;
    collPaidSum += pAmt;
    collDueSum += dAmt;
    return [
      { value: idx + 1, type: "number", style: XLSX_STYLE.INDEX_CELL },
      { value: row.date_formatted || "", type: "string", style: XLSX_STYLE.INDEX_CELL },
      { value: row.patient_name || "", type: "string", style: XLSX_STYLE.DEFAULT },
      { value: row.mobile || "", type: "string", style: XLSX_STYLE.DEFAULT },
      { value: row.age_sex || "", type: "string", style: XLSX_STYLE.INDEX_CELL },
      { value: row.code || "", type: "string", style: XLSX_STYLE.CODE_CELL },
      { value: row.centre_name || "", type: "string", style: XLSX_STYLE.DEFAULT },
      { value: row.doctor_name || "", type: "string", style: XLSX_STYLE.DEFAULT },
      { value: row.test_list || "", type: "string", style: XLSX_STYLE.DEFAULT },
      { value: bAmt, type: "number", style: XLSX_STYLE.NUM_DEFAULT },
      { value: pAmt, type: "number", style: XLSX_STYLE.CREDIT_CELL },
      { value: dAmt, type: "number", style: dAmt > 0 ? XLSX_STYLE.DUE_CELL : XLSX_STYLE.NUM_DEFAULT },
      { value: row.status || "", type: "string", style: getStatusXlsxStyle(row.status) },
    ];
  });

  const collTotals: XlsxCell[] = [
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "TOTAL", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: `Patients: ${billRows.length}`, type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
    { value: Number(collBillSum.toFixed(2)), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: Number(collPaidSum.toFixed(2)), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: Number(collDueSum.toFixed(2)), type: "number", style: XLSX_STYLE.TOTAL_NUM },
    { value: "", type: "string", style: XLSX_STYLE.TOTAL_LABEL },
  ];

  const sheet2: XlsxSheetSpec = {
    name: "Collection Report",
    headers: collHeaders,
    rows: collRows,
    totalsRow: collTotals,
    headerStyleIndex: XLSX_STYLE.HEADER_NAVY,
    colWidths: [7, 14, 24, 14, 10, 14, 26, 22, 34, 14, 14, 14, 12],
    freezeTopRow: true,
    autoFilter: true,
  };

  return buildXlsxWorkbookBytes([sheet1, sheet2]);
}

/**
 * Clean flat UTF-8 BOM CSV with strict 1-header-row tabular indexing (no multi-row clutter above headers).
 */
export function buildAccountSummaryCsv(
  data: Pick<AccountSummaryResponse, "period" | "ledger_type" | "selected_account" | "summary" | "rows">
): string {
  const lines: string[] = [];
  const sum = data.summary;

  lines.push(
    [
      escapeCsvCell("S.No"),
      escapeCsvCell("Date"),
      escapeCsvCell("Code"),
      escapeCsvCell("CentreName"),
      escapeCsvCell("Reference"),
      escapeCsvCell("PatientName"),
      escapeCsvCell("Mobile"),
      escapeCsvCell("AgeSex"),
      escapeCsvCell("DoctorName"),
      escapeCsvCell("TestList"),
      escapeCsvCell("BarcodeID"),
      escapeCsvCell("BillAmount"),
      escapeCsvCell("Discount"),
      escapeCsvCell("Debit"),
      escapeCsvCell("Credit"),
      escapeCsvCell("DueAmount"),
      escapeCsvCell("PaymentMode"),
      escapeCsvCell("Status"),
      escapeCsvCell("OpeningBalance"),
      escapeCsvCell("ClosingBalance"),
      escapeCsvCell("Remarks"),
    ].join(",")
  );

  (data.rows || []).forEach((row, idx) => {
    lines.push(
      [
        escapeCsvCell(row.s_no || idx + 1),
        escapeCsvCell(row.datetime_formatted || row.date_formatted || ""),
        escapeCsvCell(row.code || ""),
        escapeCsvCell(row.centre_name || ""),
        escapeCsvCell(row.reference || ""),
        escapeCsvCell(row.patient_name || ""),
        escapeCsvCell(row.mobile || ""),
        escapeCsvCell(row.age_sex || ""),
        escapeCsvCell(row.doctor_name || ""),
        escapeCsvCell(row.test_list || ""),
        escapeCsvCell(row.barcode_id || ""),
        escapeCsvCell(Number(row.bill_amount || 0).toFixed(2)),
        escapeCsvCell(Number(row.discount || 0).toFixed(2)),
        escapeCsvCell(Number(row.debit || 0).toFixed(2)),
        escapeCsvCell(Number(row.credit || 0).toFixed(2)),
        escapeCsvCell(Number(row.due_amount || 0).toFixed(2)),
        escapeCsvCell(row.payment_mode || ""),
        escapeCsvCell(row.status || ""),
        escapeCsvCell(Number(row.opening_balance || 0).toFixed(2)),
        escapeCsvCell(Number(row.closing_balance || 0).toFixed(2)),
        escapeCsvCell(row.remarks || ""),
      ].join(",")
    );
  });

  lines.push(
    [
      escapeCsvCell("TOTAL"),
      escapeCsvCell(data.period?.label || ""),
      escapeCsvCell(data.selected_account?.code || ""),
      escapeCsvCell(`Records: ${(data.rows || []).length}`),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(Number(sum?.booking_amount ?? 0).toFixed(2)),
      escapeCsvCell(Number(sum?.discount_amount ?? 0).toFixed(2)),
      escapeCsvCell(Number(sum?.total_debit ?? 0).toFixed(2)),
      escapeCsvCell(Number(sum?.total_credit ?? 0).toFixed(2)),
      escapeCsvCell(Number(sum?.due_amount ?? 0).toFixed(2)),
      escapeCsvCell(""),
      escapeCsvCell(data.ledger_type || "FULL_LEDGER"),
      escapeCsvCell(Number(sum?.opening_balance ?? 0).toFixed(2)),
      escapeCsvCell(Number(sum?.closing_balance ?? 0).toFixed(2)),
      escapeCsvCell(`Net Business: ${Number(sum?.net_business ?? 0).toFixed(2)}`),
    ].join(",")
  );

  return "\uFEFF" + lines.join("\r\n");
}

/**
 * Clean flat Collection Report CSV matching Excel/WPS tabular columns with S.No indexing.
 */
export function buildCollectionReportCsv(
  data: Pick<AccountSummaryResponse, "rows">
): string {
  const lines: string[] = [];
  lines.push(
    [
      escapeCsvCell("S.No"),
      escapeCsvCell("Date"),
      escapeCsvCell("PatientName"),
      escapeCsvCell("Mobile"),
      escapeCsvCell("AgeSex"),
      escapeCsvCell("Code"),
      escapeCsvCell("CentreName"),
      escapeCsvCell("DoctorName"),
      escapeCsvCell("TestList"),
      escapeCsvCell("BillAmount"),
      escapeCsvCell("PaidAmount"),
      escapeCsvCell("DueAmount"),
      escapeCsvCell("Status"),
    ].join(",")
  );

  let totalBill = 0;
  let totalPaid = 0;
  let totalDue = 0;
  let billIdx = 0;

  (data.rows || []).forEach((row) => {
    if (row.event_type !== "BILL") return;
    billIdx++;
    totalBill += Number(row.bill_amount || 0);
    totalPaid += Number(row.credit || 0);
    totalDue += Number(row.due_amount || 0);
    lines.push(
      [
        escapeCsvCell(billIdx),
        escapeCsvCell(row.date_formatted || ""),
        escapeCsvCell(row.patient_name || ""),
        escapeCsvCell(row.mobile || ""),
        escapeCsvCell(row.age_sex || ""),
        escapeCsvCell(row.code || ""),
        escapeCsvCell(row.centre_name || ""),
        escapeCsvCell(row.doctor_name || ""),
        escapeCsvCell(row.test_list || ""),
        escapeCsvCell(Number(row.bill_amount || 0).toFixed(2)),
        escapeCsvCell(Number(row.credit || 0).toFixed(2)),
        escapeCsvCell(Number(row.due_amount || 0).toFixed(2)),
        escapeCsvCell(row.status || ""),
      ].join(",")
    );
  });

  lines.push(
    [
      escapeCsvCell("TOTAL"),
      escapeCsvCell(""),
      escapeCsvCell(`Patients: ${billIdx}`),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(""),
      escapeCsvCell(totalBill.toFixed(2)),
      escapeCsvCell(totalPaid.toFixed(2)),
      escapeCsvCell(totalDue.toFixed(2)),
      escapeCsvCell(""),
    ].join(",")
  );

  return "\uFEFF" + lines.join("\r\n");
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerXlsxDownload(bytes: Uint8Array, filename: string): void {
  if (typeof window === "undefined") return;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
