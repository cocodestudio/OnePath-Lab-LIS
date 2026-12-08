import type { PatientRateListOption } from "./patient-rate-pricing";

export const STANDARD_TPA_PRESETS = [
  "CGHS",
  "ECHS",
  "ESI",
  "Northern Railway",
  "RCF Insurance",
  "TPA",
] as const;

export const TPA_MANUAL_VALUE = "__MANUAL__";

export interface TpaDropdownOption {
  value: string;
  label: string;
  rateListId?: string;
  isPreset: boolean;
}

function normalizeKey(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Find the best matching Patient Rate List (from Tests > Rate Lists) for a chosen TPA / Insurance name.
 * Exact normalized match takes precedence; unambiguous prefix/token match comes second.
 */
export function findMatchingRateListForTpa(
  tpaValue: string | null | undefined,
  rateLists: PatientRateListOption[]
): PatientRateListOption | null {
  const clean = normalizeKey(tpaValue || "");
  if (!clean || !Array.isArray(rateLists) || rateLists.length === 0) {
    return null;
  }

  // 1. Exact normalized name match
  const exact = rateLists.find((rl) => normalizeKey(rl.name || "") === clean);
  if (exact) {
    return exact;
  }

  // 2. Prefix/token match (e.g., "cghs" matching "cghs rates" or "cghs tier ii")
  const prefixMatches = rateLists.filter((rl) => {
    const rlNorm = normalizeKey(rl.name || "");
    return rlNorm.startsWith(`${clean} `) || rlNorm.includes(` ${clean} `) || rlNorm === clean;
  });
  if (prefixMatches.length >= 1) {
    return prefixMatches[0];
  }

  return null;
}

/**
 * Build deduplicated TPA / Insurance dropdown options combining the 6 mandatory presets
 * with any custom Patient Rate Lists created under Tests > Rate Lists.
 */
export function buildTpaDropdownOptions(rateLists: PatientRateListOption[]): TpaDropdownOption[] {
  const options: TpaDropdownOption[] = [];
  const seen = new Set<string>();

  for (const preset of STANDARD_TPA_PRESETS) {
    const norm = normalizeKey(preset);
    seen.add(norm);
    const matchedRl = findMatchingRateListForTpa(preset, rateLists);
    options.push({
      value: preset,
      label: matchedRl ? `${preset} (Rate List: ${matchedRl.name})` : preset,
      rateListId: matchedRl ? String(matchedRl.id) : undefined,
      isPreset: true,
    });
  }

  for (const rl of rateLists || []) {
    const rawName = (rl.name || "").trim();
    const norm = normalizeKey(rawName);
    if (!norm || seen.has(norm)) continue;
    // Also skip if already matched directly by one of the standard presets above
    const alreadyMapped = options.some((opt) => opt.rateListId === String(rl.id));
    if (alreadyMapped) continue;

    seen.add(norm);
    options.push({
      value: rawName,
      label: `${rawName} (Rate List)`,
      rateListId: String(rl.id),
      isPreset: false,
    });
  }

  return options;
}

/**
 * Resolve whether an existing TPA string belongs to a dropdown option or should open manual input mode.
 */
export function isCustomManualTpaValue(
  tpaValue: string,
  options: TpaDropdownOption[]
): boolean {
  const trimmed = (tpaValue || "").trim();
  if (!trimmed) return false;
  const norm = normalizeKey(trimmed);
  return !options.some((opt) => normalizeKey(opt.value) === norm);
}
