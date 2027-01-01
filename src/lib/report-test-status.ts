import { compareClinicalTests } from "./clinical-order";
import { filterReportableResults, resolveExcludedReportDepartments } from "./report-visibility";

export type ClinicalTestStatus = "NEW" | "IN_PROGRESS" | "FINAL" | "APPROVED";

export interface DistinctTestWithStatus {
  id: string;
  name: string;
  category: string;
  status: ClinicalTestStatus;
  hasAbnormal: boolean;
  resultIds: string[];
  filledCount: number;
  totalCount: number;
}

export interface ReportTestProgressSummary {
  totalTests: number;
  approvedCount: number;
  finalCount: number;
  inProgressCount: number;
  newCount: number;
  tests: DistinctTestWithStatus[];
}

export interface TestWiseWorkloadRow {
  rowKey: string;
  report: any;
  testId: string;
  testName: string;
  category: string;
  status: ClinicalTestStatus;
  hasAbnormal: boolean;
  filledCount: number;
  totalCount: number;
  isFirstInReport: boolean;
  reportTotalTests: number;
}

export function normalizeClinicalTestStatus(rawStatus?: string | null): ClinicalTestStatus {
  const s = String(rawStatus || "").trim().toUpperCase();
  if (s === "APPROVED" || s === "COMPLETED") return "APPROVED";
  if (s === "FINAL") return "FINAL";
  if (s === "IN_PROGRESS") return "IN_PROGRESS";
  return "NEW";
}

function resolveRootMainTest(testObj: any): { id: string; name: string; category: string } {
  let curr = testObj;
  while (curr?.parent) {
    curr = curr.parent;
  }
  const name = String(curr?.name || testObj?.name || "Laboratory Test");
  const id = String(curr?.id || testObj?.id || name);
  const category = String(curr?.category || testObj?.category || "General");
  return { id, name, category };
}

function isResultValueFilled(r: any): boolean {
  const raw = r?.resultValue ?? r?.result_value;
  if (raw === null || raw === undefined) return false;
  const trimmed = String(raw).trim();
  return trimmed !== "" && trimmed !== "<p></p>" && trimmed !== "<p><br></p>";
}

/**
 * Derives the status for one main test group cleanly, preserving 100% backward compatibility
 * with legacy report_tests rows where per-test status is null.
 */
export function deriveMainTestGroupStatus(
  items: any[],
  parentReportStatus?: string | null,
  groupMetaStatus?: string | null
): ClinicalTestStatus {
  if (!Array.isArray(items) || items.length === 0) {
    return groupMetaStatus
      ? normalizeClinicalTestStatus(groupMetaStatus)
      : normalizeClinicalTestStatus(parentReportStatus);
  }

  const explicitStatuses = items
    .map((it) => it?.status)
    .filter((s) => s !== null && s !== undefined && String(s).trim() !== "")
    .map((s) => normalizeClinicalTestStatus(s));

  if (explicitStatuses.length === items.length) {
    if (explicitStatuses.every((s) => s === "APPROVED")) return "APPROVED";
    if (explicitStatuses.every((s) => s === "FINAL" || s === "APPROVED")) return "FINAL";
    if (explicitStatuses.some((s) => s === "APPROVED" || s === "FINAL" || s === "IN_PROGRESS")) {
      return "IN_PROGRESS";
    }
    return "NEW";
  }

  // Partial explicit or legacy null rows -> safe fallback
  const parentNorm = normalizeClinicalTestStatus(parentReportStatus);
  const anyFilled = items.some(isResultValueFilled);

  if (explicitStatuses.length > 0) {
    if (explicitStatuses.every((s) => s === "APPROVED")) return "APPROVED";
    if (explicitStatuses.some((s) => s !== "NEW") || anyFilled) return "IN_PROGRESS";
    return "NEW";
  }

  if (groupMetaStatus !== null && groupMetaStatus !== undefined && String(groupMetaStatus).trim() !== "") {
    return normalizeClinicalTestStatus(groupMetaStatus);
  }

  if (parentNorm === "APPROVED" || parentNorm === "FINAL") {
    return parentNorm;
  }
  return anyFilled ? "IN_PROGRESS" : "NEW";
}

/**
 * Groups report results into distinct main tests with per-test status, abnormality, and fill progress.
 */
export function summarizeReportTestProgress(
  rep: any,
  excludedDepartments?: string[]
): ReportTestProgressSummary {
  const effectiveExcludedDepts = excludedDepartments ?? resolveExcludedReportDepartments(rep);
  const rawResults = Array.isArray(rep?.results) ? rep.results : [];
  const results = filterReportableResults(rawResults, effectiveExcludedDepts);
  if (rawResults.length > 0 && results.length === 0) {
    return {
      totalTests: 0,
      approvedCount: 0,
      finalCount: 0,
      inProgressCount: 0,
      newCount: 0,
      tests: [],
    };
  }
  if (results.length === 0) {
    if (rep?.package_name || rep?.packageName) {
      const pkgStatus = normalizeClinicalTestStatus(rep?.status);
      return {
        totalTests: 1,
        approvedCount: pkgStatus === "APPROVED" ? 1 : 0,
        finalCount: pkgStatus === "FINAL" ? 1 : 0,
        inProgressCount: pkgStatus === "IN_PROGRESS" ? 1 : 0,
        newCount: pkgStatus === "NEW" ? 1 : 0,
        tests: [
          {
            id: "pkg",
            name: String(rep.package_name || rep.packageName),
            category: "Package",
            status: pkgStatus,
            hasAbnormal: false,
            resultIds: [],
            filledCount: 0,
            totalCount: 0,
          },
        ],
      };
    }
    return {
      totalTests: 0,
      approvedCount: 0,
      finalCount: 0,
      inProgressCount: 0,
      newCount: 0,
      tests: [],
    };
  }

  const buckets = new Map<string, { id: string; name: string; category: string; items: any[] }>();
  for (const r of results) {
    const root = resolveRootMainTest(r?.test);
    const existing = buckets.get(root.id);
    if (!existing) {
      buckets.set(root.id, { ...root, items: [r] });
    } else {
      existing.items.push(r);
    }
  }

  const metaTestStatuses =
    (rep?.meta?.test_statuses && typeof rep.meta.test_statuses === "object"
      ? rep.meta.test_statuses
      : rep?.meta?.testStatuses && typeof rep.meta.testStatuses === "object"
      ? rep.meta.testStatuses
      : null) || {};

  const tests: DistinctTestWithStatus[] = Array.from(buckets.values())
    .map((b) => {
      const status = deriveMainTestGroupStatus(b.items, rep?.status, metaTestStatuses[b.id]);
      const hasAbnormal = b.items.some((it) => Boolean(it?.isAbnormal || it?.is_abnormal));
      const filledCount = b.items.filter(isResultValueFilled).length;
      return {
        id: b.id,
        name: b.name,
        category: b.category,
        status,
        hasAbnormal,
        resultIds: b.items.map((it) => String(it.id)),
        filledCount,
        totalCount: b.items.length,
      };
    })
    .sort((a, b) => compareClinicalTests({ name: a.name, category: a.category }, { name: b.name, category: b.category }));

  let approvedCount = 0;
  let finalCount = 0;
  let inProgressCount = 0;
  let newCount = 0;
  for (const t of tests) {
    if (t.status === "APPROVED") approvedCount++;
    else if (t.status === "FINAL") finalCount++;
    else if (t.status === "IN_PROGRESS") inProgressCount++;
    else newCount++;
  }

  return {
    totalTests: tests.length,
    approvedCount,
    finalCount,
    inProgressCount,
    newCount,
    tests,
  };
}

/**
 * Expands report list into individual test-wise workload rows (analogous to Column 2 test-wise select
 * while keeping patient booking context grouped cleanly).
 */
export function flattenReportsToTestRows(reports: any[]): TestWiseWorkloadRow[] {
  const rows: TestWiseWorkloadRow[] = [];
  for (const rep of reports || []) {
    if (!rep) continue;
    const summary = summarizeReportTestProgress(rep);
    if (summary.tests.length === 0) continue;
    summary.tests.forEach((t, idx) => {
      rows.push({
        rowKey: `${rep.id}::${t.id}`,
        report: rep,
        testId: t.id,
        testName: t.name,
        category: t.category,
        status: t.status,
        hasAbnormal: t.hasAbnormal,
        filledCount: t.filledCount,
        totalCount: t.totalCount,
        isFirstInReport: idx === 0,
        reportTotalTests: summary.tests.length,
      });
    });
  }
  return rows;
}
