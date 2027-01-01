import { departmentsMatch } from "./report-settings";

/**
 * Resolve the root main-test key for a parameter item in a clinical report.
 */
export function getReportMainTestKey(test: any): string {
  if (!test) return "";
  const mt = test.parent?.parent
    ? test.parent.parent
    : test.parent
      ? test.parent
      : test;
  return String(mt?.id || mt?.name || test?.id || test?.name || "");
}

/**
 * Extract excluded reporting department names from report.lab.report_settings or cached settings.
 */
export function resolveExcludedReportDepartments(
  reportOrSettings?: any,
  fallbackSettings?: any
): string[] {
  const candidates = [
    reportOrSettings?.lab?.report_settings,
    reportOrSettings?.lab?.reportSettings,
    reportOrSettings?.report_settings,
    reportOrSettings?.reportSettings,
    reportOrSettings,
    fallbackSettings,
  ];

  for (const cand of candidates) {
    if (!cand) continue;
    let parsed = cand;
    if (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        continue;
      }
    }
    if (typeof parsed !== "object") continue;
    const raw = parsed?.excludedReportDepartments ?? parsed?.excluded_report_departments;
    if (Array.isArray(raw)) {
      return Array.from(new Set(raw.map((d: any) => String(d || "").trim()).filter(Boolean)));
    }
  }

  if (typeof window !== "undefined") {
    try {
      const cached = localStorage.getItem("lis_cached_report_settings");
      if (cached) {
        const parsed = JSON.parse(cached);
        const raw = parsed?.excludedReportDepartments ?? parsed?.excluded_report_departments;
        if (Array.isArray(raw)) {
          return Array.from(new Set(raw.map((d: any) => String(d || "").trim()).filter(Boolean)));
        }
      }
    } catch {
      // Ignore storage read issues
    }
  }

  return [];
}

/**
 * Returns true if a test (or its root panel) is marked Billing-Only or belongs to
 * a department configured under Settings -> Billing-Only Departments.
 */
export function isTestExcludedFromReporting(
  test: any,
  excludedDepartments: string[] = []
): boolean {
  if (!test) return false;

  const root = test.parent?.parent ? test.parent.parent : (test.parent ? test.parent : test);

  if (
    Boolean(test.exclude_from_reporting ?? test.excludeFromReporting) ||
    Boolean(test.parent?.exclude_from_reporting ?? test.parent?.excludeFromReporting) ||
    Boolean(root?.exclude_from_reporting ?? root?.excludeFromReporting)
  ) {
    return true;
  }

  if (!Array.isArray(excludedDepartments) || excludedDepartments.length === 0) {
    return false;
  }

  const labels = [root?.category, test?.category, root?.type, test?.type]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  return excludedDepartments.some((dept) =>
    labels.some((lbl) => departmentsMatch(lbl, dept))
  );
}

/**
 * Filters a report's results list to keep only reportable clinical investigations.
 */
export function filterReportableResults(
  results: any[] | null | undefined,
  excludedDepartments: string[] = []
): any[] {
  if (!Array.isArray(results)) return [];
  if (
    (!excludedDepartments || excludedDepartments.length === 0) &&
    results.every((r) => !isTestExcludedFromReporting(r?.test, []))
  ) {
    return results;
  }
  return results.filter((item) => !isTestExcludedFromReporting(item?.test, excludedDepartments));
}

/**
 * Collect root main-test keys that contain at least one non-hidden parameter.
 * Multi-parameter panels with visible parameters preserve strict hiding of
 * individual hidden sub-parameters, while tests whose booked parameters are
 * 100% hidden in the catalog auto-show cleanly instead of disappearing.
 */
export function getVisibleMainTestIds(
  results: any[] | null | undefined
): Set<string> {
  const visible = new Set<string>();
  if (!Array.isArray(results)) return visible;

  results.forEach((item: any) => {
    const t = item?.test;
    if (!t) return;
    const isHidden = Boolean(
      t.is_hidden ||
        t.isHidden ||
        t.parent?.is_hidden ||
        t.parent?.isHidden ||
        t.parent?.parent?.is_hidden ||
        t.parent?.parent?.isHidden
    );
    if (!isHidden) {
      const key = getReportMainTestKey(t);
      if (key) visible.add(key);
    }
  });

  return visible;
}
