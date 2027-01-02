export interface MonthlyBusinessRow {
  day?: number;
  date: string;
  formatted_date?: string;
  day_name?: string;
  cash: number;
  upi: number;
  dues: number;
  total: number;
  cash_sales: number;
  upi_sales: number;
  billed_total: number;
  same_day_collected: number;
  back_dues_cash: number;
  back_dues_upi: number;
  back_dues_collected: number;
  total_collected: number;
}

export interface MonthlyBusinessSummary {
  total_cash: number;
  total_upi: number;
  total_dues: number;
  final_total: number;
  total_cash_sales: number;
  total_upi_sales: number;
  total_billed: number;
  total_same_day_collected: number;
  total_back_dues_cash: number;
  total_back_dues_upi: number;
  total_back_dues_collected: number;
  total_collected: number;
}

function round2(value: unknown): number {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

/**
 * Normalizes daily Business Report rows from the backend while preserving
 * backwards compatibility if an older cached response omits the new split fields.
 */
export function normalizeMonthlyBusinessRows(rawRows: unknown): MonthlyBusinessRow[] {
  if (!Array.isArray(rawRows)) return [];

  return rawRows
    .map((r: any) => {
      const cash = round2(r?.cash);
      const upi = round2(r?.upi);
      const dues = round2(r?.dues);
      const hasSplitFields = r?.cash_sales !== undefined || r?.billed_total !== undefined || r?.back_dues_collected !== undefined;

      const backDuesCash = hasSplitFields ? round2(r?.back_dues_cash) : 0;
      const backDuesUpi = hasSplitFields ? round2(r?.back_dues_upi) : 0;
      const backDuesCollected = hasSplitFields
        ? round2(r?.back_dues_collected ?? backDuesCash + backDuesUpi)
        : 0;

      const cashSales = hasSplitFields ? round2(r?.cash_sales ?? Math.max(0, cash - backDuesCash)) : cash;
      const upiSales = hasSplitFields ? round2(r?.upi_sales ?? Math.max(0, upi - backDuesUpi)) : upi;
      const sameDayCollected = round2(r?.same_day_collected ?? cashSales + upiSales);
      const billedTotal = hasSplitFields
        ? round2(r?.billed_total ?? sameDayCollected + dues)
        : round2(cashSales + upiSales + dues);
      const totalCollected = round2(cash + upi);

      return {
        ...r,
        day: r?.day,
        date: String(r?.date ?? ""),
        formatted_date: r?.formatted_date,
        day_name: r?.day_name,
        cash,
        upi,
        dues,
        total: totalCollected,
        cash_sales: cashSales,
        upi_sales: upiSales,
        billed_total: billedTotal,
        same_day_collected: sameDayCollected,
        back_dues_cash: backDuesCash,
        back_dues_upi: backDuesUpi,
        back_dues_collected: backDuesCollected,
        total_collected: totalCollected,
      };
    })
    .filter((row) =>
      row.cash > 0 ||
      row.upi > 0 ||
      row.dues > 0 ||
      row.billed_total > 0 ||
      row.back_dues_collected > 0
    );
}

/**
 * Aggregates monthly summary totals from normalized rows, falling back to
 * API-level summary when the register has zero active days.
 */
export function computeMonthlyBusinessSummary(
  rows: MonthlyBusinessRow[],
  rawSummary?: any
): MonthlyBusinessSummary | null {
  if (!rawSummary && rows.length === 0) return null;

  if (rows.length > 0) {
    const sum = (picker: (row: MonthlyBusinessRow) => number) =>
      round2(rows.reduce((acc, row) => acc + picker(row), 0));

    const totalCash = sum((r) => r.cash);
    const totalUpi = sum((r) => r.upi);
    const totalDues = sum((r) => r.dues);
    const totalCashSales = sum((r) => r.cash_sales);
    const totalUpiSales = sum((r) => r.upi_sales);
    const totalBilled = sum((r) => r.billed_total);
    const totalBackDuesCash = sum((r) => r.back_dues_cash);
    const totalBackDuesUpi = sum((r) => r.back_dues_upi);
    const totalBackDuesCollected = round2(totalBackDuesCash + totalBackDuesUpi);
    const totalSameDayCollected = round2(totalCashSales + totalUpiSales);
    const finalTotal = round2(totalCash + totalUpi);

    return {
      ...(rawSummary || {}),
      total_cash: totalCash,
      total_upi: totalUpi,
      total_dues: totalDues,
      final_total: finalTotal,
      total_cash_sales: totalCashSales,
      total_upi_sales: totalUpiSales,
      total_billed: totalBilled,
      total_same_day_collected: totalSameDayCollected,
      total_back_dues_cash: totalBackDuesCash,
      total_back_dues_upi: totalBackDuesUpi,
      total_back_dues_collected: totalBackDuesCollected,
      total_collected: finalTotal,
    };
  }

  const totalCash = round2(rawSummary?.total_cash);
  const totalUpi = round2(rawSummary?.total_upi);
  const totalDues = round2(rawSummary?.total_dues);
  const hasSplit =
    rawSummary?.total_cash_sales !== undefined ||
    rawSummary?.total_billed !== undefined ||
    rawSummary?.total_back_dues_collected !== undefined;

  const totalBackDuesCash = hasSplit ? round2(rawSummary?.total_back_dues_cash) : 0;
  const totalBackDuesUpi = hasSplit ? round2(rawSummary?.total_back_dues_upi) : 0;
  const totalBackDuesCollected = hasSplit
    ? round2(rawSummary?.total_back_dues_collected ?? totalBackDuesCash + totalBackDuesUpi)
    : 0;
  const totalCashSales = hasSplit ? round2(rawSummary?.total_cash_sales) : totalCash;
  const totalUpiSales = hasSplit ? round2(rawSummary?.total_upi_sales) : totalUpi;
  const totalSameDayCollected = round2(totalCashSales + totalUpiSales);
  const totalBilled = hasSplit
    ? round2(rawSummary?.total_billed ?? totalSameDayCollected + totalDues)
    : round2(totalCashSales + totalUpiSales + totalDues);
  const finalTotal = round2(totalCash + totalUpi);

  return {
    ...(rawSummary || {}),
    total_cash: totalCash,
    total_upi: totalUpi,
    total_dues: totalDues,
    final_total: finalTotal,
    total_cash_sales: totalCashSales,
    total_upi_sales: totalUpiSales,
    total_billed: totalBilled,
    total_same_day_collected: totalSameDayCollected,
    total_back_dues_cash: totalBackDuesCash,
    total_back_dues_upi: totalBackDuesUpi,
    total_back_dues_collected: totalBackDuesCollected,
    total_collected: finalTotal,
  };
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const raw = String(val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Generates clean CSV content separating same-day billed sales, pending dues,
 * back-due collections, and total cash-in-hand / bank receipts.
 */
export function buildMonthlyBusinessCsv(
  rows: MonthlyBusinessRow[],
  summary: MonthlyBusinessSummary | null,
  periodLabel: string
): string {
  const csvRows: string[] = [];
  csvRows.push([
    escapeCsvCell("Date"),
    escapeCsvCell("Cash Sale (INR)"),
    escapeCsvCell("UPI Sale (INR)"),
    escapeCsvCell("Pending Dues (INR)"),
    escapeCsvCell("Total Billed Sale (INR)"),
    escapeCsvCell("Back Dues Cash (INR)"),
    escapeCsvCell("Back Dues UPI (INR)"),
    escapeCsvCell("Back Dues Collected (INR)"),
    escapeCsvCell("Total Cash Counter (INR)"),
    escapeCsvCell("Total UPI Counter (INR)"),
    escapeCsvCell("Total Collected (INR)"),
  ].join(","));

  rows.forEach((r) => {
    const fullDate = `${r.formatted_date || r.date}${r.day_name ? ` (${r.day_name.slice(0, 3)})` : ""}`;
    csvRows.push([
      escapeCsvCell(fullDate),
      escapeCsvCell(Number(r.cash_sales || 0).toFixed(2)),
      escapeCsvCell(Number(r.upi_sales || 0).toFixed(2)),
      escapeCsvCell(Number(r.dues || 0).toFixed(2)),
      escapeCsvCell(Number(r.billed_total || 0).toFixed(2)),
      escapeCsvCell(Number(r.back_dues_cash || 0).toFixed(2)),
      escapeCsvCell(Number(r.back_dues_upi || 0).toFixed(2)),
      escapeCsvCell(Number(r.back_dues_collected || 0).toFixed(2)),
      escapeCsvCell(Number(r.cash || 0).toFixed(2)),
      escapeCsvCell(Number(r.upi || 0).toFixed(2)),
      escapeCsvCell(Number(r.total_collected || 0).toFixed(2)),
    ].join(","));
  });

  csvRows.push([
    escapeCsvCell(`SUB TOTAL / FINAL TOTAL (${periodLabel})`),
    escapeCsvCell(Number(summary?.total_cash_sales || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_upi_sales || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_dues || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_billed || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_back_dues_cash || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_back_dues_upi || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_back_dues_collected || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_cash || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.total_upi || 0).toFixed(2)),
    escapeCsvCell(Number(summary?.final_total || 0).toFixed(2)),
  ].join(","));

  return csvRows.join("\n");
}
