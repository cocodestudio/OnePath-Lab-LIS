export interface ReportResultSnapshot {
  val: string;
  abnormal: boolean;
  remarks: string;
}

export interface ReportResultUpdateItem {
  id: string;
  result_value: string;
  is_abnormal: boolean;
  remarks: string | null;
}

export interface BuildReportResultsPayloadInput {
  values: Record<string, string>;
  abnormalOverrides: Record<string, boolean>;
  paramRemarks: Record<string, string>;
  results: Array<{ id: string; test?: any }>;
  isValueAbnormal: (test: any, value: string) => { abnormal: boolean };
  savedSnapshot?: Record<string, ReportResultSnapshot> | null;
}

/**
 * Extracts normalized persisted DB values into a snapshot map prior to client-side
 * template seeding or formula auto-calculation, ensuring auto-filled values still save.
 */
export function buildSavedSnapshotFromResults(
  results: Array<any>,
  sanitizeValue?: (item: any, val: string) => string
): Record<string, ReportResultSnapshot> {
  const snapshot: Record<string, ReportResultSnapshot> = {};
  if (!Array.isArray(results)) {
    return snapshot;
  }

  for (const r of results) {
    if (!r?.id) continue;
    const rawVal = String(r.resultValue ?? r.result_value ?? "").trim();
    const cleanedVal = sanitizeValue ? sanitizeValue(r, rawVal) : rawVal;
    snapshot[r.id] = {
      val: cleanedVal,
      abnormal: Boolean(r.isAbnormal || r.is_abnormal),
      remarks: String(r.remarks ?? "").trim(),
    };
  }

  return snapshot;
}

/**
 * Builds a lean, diff-filtered payload for PUT /lis/reports/{id}, eliminating
 * duplicate camelCase/snake_case bloat and skipping unchanged parameters.
 */
export function buildReportResultsPayload({
  values,
  abnormalOverrides,
  paramRemarks,
  results,
  isValueAbnormal,
  savedSnapshot,
}: BuildReportResultsPayloadInput): {
  payload: ReportResultUpdateItem[];
  currentSnapshot: Record<string, ReportResultSnapshot>;
} {
  const resultsById = new Map<string, { id: string; test?: any }>();
  if (Array.isArray(results)) {
    for (const item of results) {
      if (item?.id) {
        resultsById.set(item.id, item);
      }
    }
  }

  const payload: ReportResultUpdateItem[] = [];
  const currentSnapshot: Record<string, ReportResultSnapshot> = {};

  for (const [id, rawResultValue] of Object.entries(values ?? {})) {
    const val = String(rawResultValue ?? "").trim();
    const isOverridden = Boolean(abnormalOverrides?.[id]);
    const rItem = resultsById.get(id);
    const calculatedAbnormal = rItem?.test ? Boolean(isValueAbnormal(rItem.test, val).abnormal) : false;
    const abnormal = isOverridden || calculatedAbnormal;
    const remarks = String(paramRemarks?.[id] ?? "").trim();

    currentSnapshot[id] = { val, abnormal, remarks };

    const prev = savedSnapshot?.[id];
    const isUnchanged =
      prev !== undefined &&
      prev.val === val &&
      prev.abnormal === abnormal &&
      prev.remarks === remarks;

    if (isUnchanged) {
      continue;
    }

    payload.push({
      id,
      result_value: val,
      is_abnormal: abnormal,
      remarks: remarks || null,
    });
  }

  return { payload, currentSnapshot };
}
