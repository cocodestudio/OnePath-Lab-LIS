export interface B2bClosingPaymentEvent {
  source: "WALLET" | "BILL_PAYMENT" | string;
  type: string;
  method: string;
  transaction_id: string;
  amount: number;
  balance_after: number | null;
  description: string;
  created_at: string | null;
  date_formatted: string | null;
}

export interface B2bClosingPatientRow {
  id: string;
  custom_id: string;
  name: string;
  age?: number;
  gender?: string;
  phone?: string;
  vial_barcode?: string;
  ref_doctor?: string;
  bill_id?: string | null;
  bill_custom_id?: string | null;
  tests: string[];
  tests_count: number;
  mrp_amount: number;
  b2b_amount: number;
  partner_margin: number;
  paid_amount: number;
  due_amount: number;
  wallet_debited: number;
  wallet_refunded: number;
  cash_upi_paid: number;
  payment_status: string;
  sample_status?: string;
  payment_history: B2bClosingPaymentEvent[];
  created_at: string | null;
  date_formatted: string | null;
}

export interface B2bClosingWalletTxn {
  id: number | string;
  transaction_id: string;
  type: string;
  amount: number;
  balance_after: number | null;
  payment_method?: string;
  reference_id?: string | null;
  description?: string;
  status: string;
  created_at: string | null;
  date_formatted: string | null;
}

export interface B2bClosingPartnerInfo {
  id: number | string;
  name: string;
  lab_name: string;
  phone?: string;
  email?: string;
  center_code?: string;
  rate_tier?: string;
  rate_list_id?: number | null;
  rate_list_name?: string | null;
  wallet_balance: number;
  credit_limit?: number;
  status?: string;
}

export interface B2bClosingStatementResponse {
  status: string;
  is_b2b_portal: boolean;
  period: {
    mode: "monthly" | "custom";
    month: number;
    year: number;
    from_date: string;
    to_date: string;
    label: string;
    timezone: string;
  };
  partner: B2bClosingPartnerInfo | null;
  partners: Array<{
    id: number | string;
    name: string;
    lab_name: string;
    phone?: string;
    email?: string;
    rate_tier?: string;
    rate_list_name?: string | null;
    wallet_balance: number;
    status?: string;
  }>;
  closing_summary: {
    opening_wallet_balance: number;
    closing_wallet_balance: number;
    current_live_wallet_balance: number;
    credit_limit: number;
    total_patients: number;
    filtered_patients_count?: number;
    total_tests: number;
    total_mrp_sales: number;
    total_b2b_sales: number;
    partner_margin: number;
    wallet_credits: number;
    wallet_refunds: number;
    wallet_debits: number;
    direct_bill_payments: number;
    total_payments_received: number;
    total_patient_paid: number;
    total_patient_due: number;
    net_month_balance: number;
    net_payable_due: number;
  };
  patients: B2bClosingPatientRow[];
  wallet_transactions: B2bClosingWalletTxn[];
}

export function formatInrAmount(amount: number | string | null | undefined): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatB2bPaymentHistoryText(events: B2bClosingPaymentEvent[] | null | undefined): string {
  if (!Array.isArray(events) || events.length === 0) {
    return "No payment recorded";
  }
  return events
    .map((ev) => {
      const sign = String(ev.type || "").toUpperCase() === "REFUND" ? "+" : "";
      const when = ev.date_formatted || ev.created_at || "";
      const txn = ev.transaction_id ? ` [${ev.transaction_id}]` : "";
      return `${ev.method}: ${sign}₹${Number(ev.amount || 0).toFixed(2)}${txn}${when ? ` (${when})` : ""}`;
    })
    .join(" | ");
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Builds a UTF-8 BOM CSV containing ONLY Monthly B2B Sales & Patient Payment History
 * (without wallet passbook/opening-closing clutter).
 */
export function buildB2bClosingCsv(statement: B2bClosingStatementResponse): string {
  const rows: string[] = [];
  const partner = statement.partner;
  const sum = statement.closing_summary;

  rows.push([escapeCsvCell("MONTHLY B2B SALES REPORT WITH PATIENT PAYMENT HISTORY")].join(","));
  rows.push([
    escapeCsvCell("B2B Partner"),
    escapeCsvCell(partner?.name || "N/A"),
    escapeCsvCell("Period"),
    escapeCsvCell(statement.period?.label || ""),
  ].join(","));
  rows.push([
    escapeCsvCell("Total Patients"),
    escapeCsvCell(sum.total_patients || 0),
    escapeCsvCell("Total Monthly B2B Sales (INR)"),
    escapeCsvCell(Number(sum.total_b2b_sales || 0).toFixed(2)),
  ].join(","));
  rows.push("");

  rows.push([
    escapeCsvCell("S.No"),
    escapeCsvCell("Date"),
    escapeCsvCell("Patient ID"),
    escapeCsvCell("Patient Name"),
    escapeCsvCell("Phone"),
    escapeCsvCell("Barcode"),
    escapeCsvCell("Invoice #"),
    escapeCsvCell("Tests"),
    escapeCsvCell("B2B Sales (INR)"),
    escapeCsvCell("Paid (INR)"),
    escapeCsvCell("Due (INR)"),
    escapeCsvCell("Status"),
    escapeCsvCell("Payment History Breakdown"),
  ].join(","));

  statement.patients.forEach((p, idx) => {
    rows.push([
      escapeCsvCell(idx + 1),
      escapeCsvCell(p.date_formatted || p.created_at || ""),
      escapeCsvCell(p.custom_id || ""),
      escapeCsvCell(p.name || ""),
      escapeCsvCell(p.phone || ""),
      escapeCsvCell(p.vial_barcode || ""),
      escapeCsvCell(p.bill_custom_id || ""),
      escapeCsvCell((p.tests || []).join("; ")),
      escapeCsvCell(Number(p.b2b_amount || 0).toFixed(2)),
      escapeCsvCell(Number(p.paid_amount || 0).toFixed(2)),
      escapeCsvCell(Number(p.due_amount || 0).toFixed(2)),
      escapeCsvCell(p.payment_status || ""),
      escapeCsvCell(formatB2bPaymentHistoryText(p.payment_history)),
    ].join(","));
  });

  rows.push([
    escapeCsvCell("TOTAL"),
    escapeCsvCell(""),
    escapeCsvCell(""),
    escapeCsvCell(`Patients: ${statement.patients.length}`),
    escapeCsvCell(""),
    escapeCsvCell(""),
    escapeCsvCell(""),
    escapeCsvCell(""),
    escapeCsvCell(Number(sum.total_b2b_sales || 0).toFixed(2)),
    escapeCsvCell(Number(sum.total_patient_paid || 0).toFixed(2)),
    escapeCsvCell(Number(sum.total_patient_due || 0).toFixed(2)),
    escapeCsvCell(""),
    escapeCsvCell(""),
  ].join(","));

  return "\uFEFF" + rows.join("\r\n");
}
