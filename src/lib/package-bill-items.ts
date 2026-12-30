export interface PackageBillItem {
  id?: string;
  name: string;
  code?: string;
  category?: string;
  sampleType?: string;
  price: number;
  barcode?: string;
  isPackage?: boolean;
  parent?: any;
  [key: string]: any;
}

export interface PackageBillMeta {
  id?: string | null;
  name?: string | null;
  code?: string | null;
  price?: number | null;
  test_ids?: string[] | null;
  testIds?: string[] | null;
}

export interface BuildPackageAwareBillItemsInput {
  items: PackageBillItem[];
  packageName?: string | null;
  packageDetails?: PackageBillMeta | null;
  showPackageTests: boolean;
  grossTotal: number;
  primaryBarcode?: string;
}

/**
 * Strip parenthetical test counts like "(14 Tests)" or " - 10 Tests" so package summaries remain hidden.
 */
export function sanitizePackageDisplayTitle(name: string): string {
  return String(name || "")
    .replace(/\s*\(\s*\d+\s*tests?\s*\)/gi, "")
    .replace(/\s*[-–—]\s*\d+\s*tests?\b/gi, "")
    .trim();
}

/**
 * Transform invoice line items according to `showPackageTests`:
 * - When `showPackageTests === false` and a package was booked, collapse all package constituent tests
 *   into 1 single Package row (Package Code + Package Name + Package Total Price), hiding all test counts
 *   and individual test prices while preserving any extra non-package standalone / outsource items.
 */
export function buildPackageAwareBillItems({
  items,
  packageName,
  packageDetails,
  showPackageTests,
  grossTotal,
  primaryBarcode = "",
}: BuildPackageAwareBillItemsInput): PackageBillItem[] {
  const safeItems = Array.isArray(items) ? items : [];
  const effectivePkgName = sanitizePackageDisplayTitle(
    String(packageDetails?.name || packageName || "")
  );

  if (!effectivePkgName || showPackageTests) {
    return safeItems;
  }

  // Check if items are already collapsed to a single explicit package row (plus optional extras)
  const existingPkgItem = safeItems.find((it) => Boolean(it.isPackage || it.is_package));
  const pkgTestIdsRaw = packageDetails?.test_ids ?? packageDetails?.testIds ?? [];
  const pkgTestIdSet = new Set(
    Array.isArray(pkgTestIdsRaw) ? pkgTestIdsRaw.map((id) => String(id)) : []
  );

  const extraItems: PackageBillItem[] = [];
  const consumedPkgItems: PackageBillItem[] = [];

  for (const item of safeItems) {
    if (item.isPackage || item.is_package) {
      consumedPkgItems.push({
        ...item,
        name: sanitizePackageDisplayTitle(item.name || effectivePkgName),
      });
      continue;
    }

    const isOutsource =
      String(item.category || "").toLowerCase() === "outsource" ||
      String(item.id || "").startsWith("out-");

    if (isOutsource) {
      extraItems.push(item);
      continue;
    }

    if (pkgTestIdSet.size > 0) {
      if (item.id && pkgTestIdSet.has(String(item.id))) {
        consumedPkgItems.push(item);
      } else {
        extraItems.push(item);
      }
    } else {
      // Legacy booking without explicit test_ids snapshot: treat all in-house items as the package
      consumedPkgItems.push(item);
    }
  }

  if (existingPkgItem && extraItems.length + consumedPkgItems.length === safeItems.length) {
    // Clean package name and ensure no stray individual test prices leak when already collapsed
    const extrasSum = extraItems.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
    const resolvedPrice =
      packageDetails?.price !== undefined && packageDetails?.price !== null && Number(packageDetails.price) >= 0
        ? Number(packageDetails.price)
        : Number(existingPkgItem.price) > 0
          ? Number(existingPkgItem.price)
          : Math.max(0, grossTotal - extrasSum);

    return [
      {
        ...existingPkgItem,
        name: effectivePkgName,
        price: resolvedPrice,
        isPackage: true,
        barcode: existingPkgItem.barcode || primaryBarcode,
      },
      ...extraItems,
    ];
  }

  const extrasSum = extraItems.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
  const explicitPrice =
    packageDetails?.price !== undefined && packageDetails?.price !== null && Number(packageDetails.price) > 0
      ? Number(packageDetails.price)
      : null;
  const fallbackPkgPrice =
    explicitPrice !== null
      ? explicitPrice
      : grossTotal > 0
        ? Math.max(0, grossTotal - extrasSum)
        : consumedPkgItems.reduce((sum, it) => sum + (Number(it.price) || 0), 0);

  const firstBarcode =
    consumedPkgItems.find((it) => Boolean(it.barcode))?.barcode || primaryBarcode || "";

  const cleanCode =
    (packageDetails?.code && String(packageDetails.code).trim()) ||
    `PKG-${effectivePkgName
      .replace(/[^A-Za-z0-9]/g, "")
      .substring(0, 4)
      .toUpperCase() || "STD"}`;

  const pkgRow: PackageBillItem = {
    id: packageDetails?.id || `PKG-${effectivePkgName}`,
    name: effectivePkgName,
    code: cleanCode,
    category: "Health Package",
    sampleType: "Standard Package",
    price: fallbackPkgPrice,
    barcode: firstBarcode,
    isPackage: true,
  };

  return [pkgRow, ...extraItems];
}

export interface ComputePackageInHouseSubtotalInput<T extends { id: string | number }> {
  selectedPackage: { id?: string | null } | null;
  packagePrice: number;
  selectedTests: T[];
  pkgTestIds: Array<string | number>;
  getTestPrice: (test: T) => number;
}

/**
 * Compute in-house subtotal with constant Package MRP semantics:
 * - Removing individual constituent tests from a selected package never lowers the package MRP.
 * - Any extra standalone tests added outside the package are added cleanly on top of packagePrice.
 */
export function computePackageAwareInHouseSubtotal<T extends { id: string | number }>({
  selectedPackage,
  packagePrice,
  selectedTests,
  pkgTestIds,
  getTestPrice,
}: ComputePackageInHouseSubtotalInput<T>): number {
  const safeTests = Array.isArray(selectedTests) ? selectedTests : [];
  if (!selectedPackage) {
    return safeTests.reduce((sum, t) => sum + (Number(getTestPrice(t)) || 0), 0);
  }

  const pkgSet = new Set((pkgTestIds || []).map((id) => String(id)));
  const extraTestsSum = safeTests.reduce((sum, t) => {
    if (pkgSet.has(String(t.id))) return sum;
    return sum + (Number(getTestPrice(t)) || 0);
  }, 0);

  return Math.max(0, Number(packagePrice) || 0) + extraTestsSum;
}
