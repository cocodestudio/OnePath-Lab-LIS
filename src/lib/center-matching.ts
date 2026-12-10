export interface CollectionCenterOption {
  id?: string | number;
  name?: string | null;
  lab_name?: string | null;
  labName?: string | null;
  center_code?: string | null;
  centerCode?: string | null;
  role?: string | null;
  is_b2b?: boolean;
  rate_tier?: string | null;
  rateTier?: string | null;
}

const GENERIC_CENTER_LABELS = new Set([
  "main lab",
  "onepath lab",
  "onepath laboratory",
  "onepath pathology laboratory",
  "lab",
  "self",
]);

/**
 * Resolves a collection center or B2B partner from the dropdown label without
 * loose substring overlaps or colliding with the parent lab's default lab_name.
 */
export function resolveCenterBySelection<T extends CollectionCenterOption>(
  centers: T[],
  selectedLabel: string | null | undefined,
  parentLabName?: string | null
): T | null {
  if (!Array.isArray(centers) || centers.length === 0 || !selectedLabel) {
    return null;
  }

  const selNorm = selectedLabel.trim().toLowerCase();
  if (!selNorm || GENERIC_CENTER_LABELS.has(selNorm)) {
    return null;
  }

  const parentNorm = (parentLabName || "").trim().toLowerCase();

  // 1. Exact center/partner name match (highest precedence)
  const exactByName = centers.find(
    (c) => (c?.name || "").trim().toLowerCase() === selNorm
  );
  if (exactByName) {
    return exactByName;
  }

  // 2. Exact center code match
  const exactByCode = centers.find(
    (c) => (c?.center_code || c?.centerCode || "").trim().toLowerCase() === selNorm
  );
  if (exactByCode) {
    return exactByCode;
  }

  // 3. Exact custom lab_name match only when distinct from parent lab and generic names
  const exactByLabName = centers.find((c) => {
    const cLab = (c?.lab_name || c?.labName || "").trim().toLowerCase();
    if (!cLab || GENERIC_CENTER_LABELS.has(cLab)) return false;
    if (parentNorm && cLab === parentNorm) return false;
    return cLab === selNorm;
  });

  return exactByLabName || null;
}

/**
 * Returns the matched user record ONLY when the exact resolved center is a B2B partner.
 */
export function resolveB2bPartnerBySelection<T extends CollectionCenterOption>(
  centers: T[],
  selectedLabel: string | null | undefined,
  parentLabName?: string | null
): T | null {
  const matched = resolveCenterBySelection(centers, selectedLabel, parentLabName);
  if (!matched) return null;
  const isB2B =
    (matched.role && String(matched.role).toUpperCase().trim() === "B2B") ||
    Boolean(matched.is_b2b);
  return isB2B ? matched : null;
}
