export interface PatientRateListOption {
  id: number;
  name: string;
  description?: string | null;
  is_default?: boolean;
  rates: Record<string, number>;
  codes?: Record<string, string>;
}

export interface ResolvedPatientRateCode {
  code: string;
  baseCode: string;
  isCodeOverridden: boolean;
}

export interface ResolvedPatientRatePrice {
  price: number;
  baseMrp: number;
  rateListName: string | null;
  isOverridden: boolean;
}

/**
 * Extracts the immutable base MRP for a test or package, preferring explicit server-preserved
 * base_mrp/baseMrp metadata so switching away from a pre-scoped default rate list never
 * inherits the previous list's overridden rate.
 */
export function getTrueTestBaseMrp(item: {
  price?: number | string | null;
  baseMrp?: number | string | null;
  base_mrp?: number | string | null;
}): number {
  const candidate = item?.baseMrp ?? item?.base_mrp ?? item?.price ?? 0;
  const num = Number(candidate);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

/**
 * Resolves the effective price for a clinical investigation under an active Patient Rate List.
 */
export function resolveRateListTestPrice(
  test: {
    id: string;
    price?: number | string | null;
    baseMrp?: number | string | null;
    base_mrp?: number | string | null;
  },
  activeList: PatientRateListOption | null | undefined
): ResolvedPatientRatePrice {
  const baseMrp = getTrueTestBaseMrp(test);
  if (!activeList || !activeList.rates) {
    return { price: baseMrp, baseMrp, rateListName: null, isOverridden: false };
  }

  const rawOverride = activeList.rates[String(test.id)];
  if (rawOverride !== undefined && rawOverride !== null && Number.isFinite(Number(rawOverride)) && Number(rawOverride) >= 0) {
    return {
      price: Number(rawOverride),
      baseMrp,
      rateListName: activeList.name,
      isOverridden: true,
    };
  }

  return {
    price: baseMrp,
    baseMrp,
    rateListName: activeList.name,
    isOverridden: false,
  };
}

/**
 * Resolves the effective price for a health package (checking both scoped and base IDs)
 * under an active Patient Rate List.
 */
export function resolveRateListPackagePrice(
  pkg: {
    id?: string;
    price?: number | string | null;
    baseMrp?: number | string | null;
    base_mrp?: number | string | null;
  },
  activeList: PatientRateListOption | null | undefined
): ResolvedPatientRatePrice {
  const baseMrp = getTrueTestBaseMrp(pkg);
  if (!activeList || !activeList.rates || !pkg?.id) {
    return { price: baseMrp, baseMrp, rateListName: null, isOverridden: false };
  }

  const pkgId = String(pkg.id);
  const baseId = pkgId.split("--")[0];
  const rawOverride = activeList.rates[pkgId] ?? activeList.rates[baseId];

  if (rawOverride !== undefined && rawOverride !== null && Number.isFinite(Number(rawOverride)) && Number(rawOverride) >= 0) {
    return {
      price: Number(rawOverride),
      baseMrp,
      rateListName: activeList.name,
      isOverridden: true,
    };
  }

  return {
    price: baseMrp,
    baseMrp,
    rateListName: activeList.name,
    isOverridden: false,
  };
}

/**
 * Resolves the effective display/invoice test code under an active Patient Rate List
 * without mutating the underlying catalog default code.
 */
export function resolveRateListTestCode(
  test: {
    id?: string;
    testCode?: string | null;
    test_code?: string | null;
    code?: string | null;
  },
  activeList: PatientRateListOption | null | undefined
): ResolvedPatientRateCode {
  const baseCode = String(test?.testCode || test?.test_code || test?.code || "").trim();
  const itemId = test?.id ? String(test.id) : "";
  const rawOverride = itemId && activeList?.codes ? activeList.codes[itemId] : undefined;
  const customCode = typeof rawOverride === "string" ? rawOverride.trim() : "";

  if (customCode) {
    return {
      code: customCode,
      baseCode,
      isCodeOverridden: customCode !== baseCode,
    };
  }

  return {
    code: baseCode,
    baseCode,
    isCodeOverridden: false,
  };
}
