export interface NormalizedOutsourceTestItem {
  id?: string;
  name: string;
  code?: string;
  price: number;
  category?: string;
}

export interface OutsourceBillSummary {
  total: number;
  discount: number;
  paidAmount: number;
  due: number;
  status: string;
  paymentMode: string;
}

export interface NormalizedOutsourceMetaState {
  hasOutsource: boolean;
  isPureOutsource: boolean;
  tests: NormalizedOutsourceTestItem[];
  partnerLab: string | null;
  notes: string;
  bill: OutsourceBillSummary | null;
}

export interface OutsourceCaseLike {
  id: string;
  reg_no?: string;
  date?: string;
  created_at?: string;
  patient?: {
    id?: string;
    name?: string;
    age?: number;
    gender?: string;
    phone?: string;
    custom_id?: string;
    designation?: string;
  } | null;
  doctor?: string;
  partner_lab?: string;
  notes?: string;
  investigations?: string;
  tests?: Array<{
    id?: string;
    name: string;
    code?: string;
    price?: number;
    category?: string;
  }>;
  bill?: {
    id?: string;
    custom_id?: string;
    total?: number;
    paid_amount?: number;
    discount?: number;
    due?: number;
    status?: string;
    payment_mode?: string;
  } | null;
}

/**
 * Filter outsource cases immediately in memory as the user types.
 * Multi-word name tokens (e.g. "rahul sharma") match across patient name ("Mr. Rahul Kumar Sharma"),
 * while single-token queries also match Reg No, phone, investigation names, or partner lab.
 */
export function filterOutsourceCasesInstant<T extends OutsourceCaseLike>(cases: T[], rawQuery: string): T[] {
  if (!Array.isArray(cases) || cases.length === 0) return [];
  const normalized = (rawQuery || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) return cases;

  const tokens = normalized.split(" ").filter(Boolean);

  return cases.filter((c) => {
    const patientName = String(c.patient?.name || "").toLowerCase();
    const regNo = String(c.reg_no || c.patient?.custom_id || "").toLowerCase();
    const phone = String(c.patient?.phone || "").toLowerCase();
    const investigations = String(c.investigations || "").toLowerCase();
    const partnerLab = String(c.partner_lab || "").toLowerCase();
    const doctor = String(c.doctor || "").toLowerCase();

    if (
      patientName.includes(normalized) ||
      regNo.includes(normalized) ||
      phone.includes(normalized) ||
      investigations.includes(normalized) ||
      partnerLab.includes(normalized)
    ) {
      return true;
    }

    if (tokens.length > 1) {
      const combined = `${patientName} ${regNo} ${phone} ${doctor}`;
      return tokens.every((tok) => combined.includes(tok));
    }

    return false;
  });
}

/**
 * Parse patient meta safely and extract outsource tests, partner lab, notes, and fallback outsource bill.
 * Supports BOTH snake_case (cached/raw DB meta) and camelCase (Laravel CamelCaseApi responses).
 */
export function normalizeOutsourceTestsForEdit(rawMeta: unknown): NormalizedOutsourceMetaState {
  let meta: Record<string, any> = {};
  if (typeof rawMeta === "string") {
    try {
      const parsed = JSON.parse(rawMeta);
      if (parsed && typeof parsed === "object") meta = parsed;
    } catch {
      meta = {};
    }
  } else if (rawMeta && typeof rawMeta === "object") {
    meta = rawMeta as Record<string, any>;
  }

  const rawTestsCandidate =
    meta.outsourceTests ??
    meta.outsource_tests ??
    meta.outsourceCases ??
    meta.outsource_cases;
  const rawTests = Array.isArray(rawTestsCandidate) ? rawTestsCandidate : [];

  const tests: NormalizedOutsourceTestItem[] = [];
  for (const item of rawTests) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) {
        tests.push({ name: trimmed, code: "OUT-CUST", price: 0, category: "Outsource" });
      }
    } else if (item && typeof item === "object") {
      const name = String(item.name ?? item.test_name ?? item.testName ?? "").trim();
      if (!name) continue;
      tests.push({
        id: item.id ?? item.test_id ?? item.testId ?? undefined,
        name,
        code: item.code ?? item.test_code ?? item.testCode ?? undefined,
        price: Math.max(0, Number(item.price ?? item.outsource_price ?? item.outsourcePrice ?? 0) || 0),
        category: item.category ?? "Outsource",
      });
    }
  }

  const partnerLabVal = meta.outsourcePartnerLab ?? meta.outsource_partner_lab;
  const partnerLabRaw = typeof partnerLabVal === "string" ? partnerLabVal.trim() : "";

  const notesVal = meta.outsourceNotes ?? meta.outsource_notes;
  const notes = typeof notesVal === "string" ? notesVal : "";

  let bill: OutsourceBillSummary | null = null;
  const rawBill = meta.outsourceBill ?? meta.outsource_bill;
  if (rawBill && typeof rawBill === "object") {
    const total = Math.max(0, Number(rawBill.total ?? 0) || 0);
    const discount = Math.max(0, Number(rawBill.discount ?? 0) || 0);
    const paidAmount = Math.max(0, Number(rawBill.paid_amount ?? rawBill.paidAmount ?? 0) || 0);
    const due = maxDueFromBill(rawBill, total, discount, paidAmount);
    const status = String(rawBill.status || (due <= 0 ? "PAID" : (paidAmount > 0 ? "PARTIAL" : "UNPAID")));
    const paymentMode = String(rawBill.payment_mode ?? rawBill.paymentMode ?? "CASH");
    bill = { total, discount, paidAmount, due, status, paymentMode };
  }

  const hasOutsourceFlag = Boolean(
    meta.hasOutsource ?? meta.has_outsource ?? meta.isOutsource ?? meta.is_outsource
  );
  const hasOutsource = hasOutsourceFlag || tests.length > 0;
  const isPureOutsource = Boolean(meta.isOutsource ?? meta.is_outsource) && hasOutsource;

  return {
    hasOutsource,
    isPureOutsource,
    tests,
    partnerLab: partnerLabRaw || null,
    notes,
    bill,
  };
}

function maxDueFromBill(rawBill: Record<string, any>, total: number, discount: number, paidAmount: number): number {
  if (rawBill.due !== undefined && rawBill.due !== null) {
    return Math.max(0, Number(rawBill.due) || 0);
  }
  return Math.max(0, total - discount - paidAmount);
}

/**
 * Check recursively whether a catalog root test (or any nested sub-test parameter) is in selectedIdSet.
 */
export function containsCatalogTestId(test: any, selectedIdSet: Set<string>): boolean {
  if (!test || !test.id) return false;
  if (selectedIdSet.has(String(test.id))) return true;
  const subs = Array.isArray(test.subTests)
    ? test.subTests
    : (Array.isArray(test.sub_tests) ? test.sub_tests : []);
  for (let i = 0; i < subs.length; i++) {
    if (containsCatalogTestId(subs[i], selectedIdSet)) return true;
  }
  return false;
}

/**
 * Resolve root catalog test IDs booked on a report/bill so editing a patient always loads
 * the exact booked panels/tests rather than child parameter UUIDs.
 */
export function resolveRootBookedTestIdsFromReport(
  patReport: any,
  patBill: any,
  catalogTests: any[] = []
): string[] {
  const childToRoot = new Map<string, string>();
  const registerTree = (node: any, rootId: string) => {
    if (!node || !node.id) return;
    childToRoot.set(String(node.id), rootId);
    const subs = Array.isArray(node.subTests)
      ? node.subTests
      : (Array.isArray(node.sub_tests) ? node.sub_tests : []);
    for (let i = 0; i < subs.length; i++) {
      registerTree(subs[i], rootId);
    }
  };
  if (Array.isArray(catalogTests)) {
    for (let i = 0; i < catalogTests.length; i++) {
      const root = catalogTests[i];
      if (root?.id) registerTree(root, String(root.id));
    }
  }

  const bookedMetaIds =
    patReport?.meta?.booked_test_ids ??
    patReport?.meta?.bookedTestIds ??
    patBill?.test_ids ??
    patBill?.testIds;

  if (Array.isArray(bookedMetaIds) && bookedMetaIds.length > 0) {
    const resolved: string[] = [];
    for (const rawId of bookedMetaIds) {
      if (typeof rawId !== "string" || !rawId.trim()) continue;
      const rootId = childToRoot.get(rawId) || rawId;
      if (!resolved.includes(rootId)) resolved.push(rootId);
    }
    if (resolved.length > 0) return resolved;
  }

  if (patReport?.results && Array.isArray(patReport.results)) {
    const resolved: string[] = [];
    for (const res of patReport.results) {
      let testObj = res?.test;
      const directId = testObj?.id ?? res?.test_id ?? res?.testId;
      if (directId && childToRoot.has(String(directId))) {
        const rootId = childToRoot.get(String(directId))!;
        if (!resolved.includes(rootId)) resolved.push(rootId);
        continue;
      }

      while (testObj) {
        const parentId = testObj.parentId ?? testObj.parent_id ?? testObj.parent?.id;
        if (!parentId) break;
        if (childToRoot.has(String(parentId))) {
          testObj = { id: childToRoot.get(String(parentId))! };
          break;
        }
        testObj = testObj.parent ? testObj.parent : { id: parentId };
      }

      const mainId =
        testObj?.id ??
        res?.test?.parent_id ??
        res?.test?.parentId ??
        res?.test_id ??
        res?.testId;
      if (typeof mainId === "string" && mainId && !resolved.includes(mainId)) {
        const finalId = childToRoot.get(mainId) || mainId;
        if (!resolved.includes(finalId)) resolved.push(finalId);
      }
    }
    return resolved;
  }

  return [];
}

/**
 * Build a sessionStorage cache preview payload compatible with /dashboard/patients/register?edit=<id>
 * so clicking Edit Patient from Outsource Cases renders patient demographics and tests in 0ms.
 */
export function buildOutsourceEditCachePayload(c: OutsourceCaseLike) {
  const patientId = c.patient?.id || c.id;
  const regNo = c.patient?.custom_id || c.reg_no || "";
  const normalizedTests = Array.isArray(c.tests)
    ? c.tests
        .filter((t) => t && (typeof t === "string" || t.name))
        .map((t: any) =>
          typeof t === "string"
            ? { name: t, code: "OUT-CUST", price: 0, category: "Outsource" }
            : {
                id: t.id,
                name: t.name,
                code: t.code,
                price: Number(t.price || 0),
                category: t.category || "Outsource",
              }
        )
    : [];

  return {
    id: patientId,
    custom_id: regNo,
    customId: regNo,
    name: c.patient?.name || "Patient",
    designation: c.patient?.designation || "",
    age: c.patient?.age || 0,
    gender: c.patient?.gender || "Male",
    phone: c.patient?.phone || "",
    ref_doctor: c.doctor || "Self",
    refDoctor: c.doctor || "Self",
    created_at: c.created_at || null,
    createdAt: c.created_at || null,
    bills: c.bill ? [c.bill] : [],
    meta: {
      has_outsource: true,
      outsource_tests: normalizedTests,
      outsource_partner_lab: c.partner_lab || "External Partner Lab",
      outsource_notes: c.notes || "",
    },
  };
}
