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
