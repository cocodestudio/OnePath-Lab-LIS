/**
 * Default selection helpers for Referring Doctor, Collection Center, and Phlebotomist
 * in Add Patient & Manage Dialogs.
 */

export interface IntakeDefaultSelections {
  defaultRefDoctor: string;
  defaultCollectionCenter: string;
  defaultPhlebotomist: string;
}

export const FALLBACK_INTAKE_DEFAULTS: IntakeDefaultSelections = {
  defaultRefDoctor: "Self",
  defaultCollectionCenter: "Main Lab",
  defaultPhlebotomist: "Self / Lab Staff",
};

const STORAGE_KEY = "lis_default_intake_selections";

function getScopedStorageKey(labId?: string | number | null): string {
  const suffix = labId ? `_${String(labId).trim()}` : "";
  return `${STORAGE_KEY}${suffix}`;
}

export function normalizeIntakeDefaults(raw: any): IntakeDefaultSelections {
  if (!raw || typeof raw !== "object") {
    return { ...FALLBACK_INTAKE_DEFAULTS };
  }
  const ref = String(raw.defaultRefDoctor ?? raw.default_ref_doctor ?? "").trim();
  const cc = String(raw.defaultCollectionCenter ?? raw.default_collection_center ?? "").trim();
  const phlebo = String(raw.defaultPhlebotomist ?? raw.default_phlebotomist ?? "").trim();

  return {
    defaultRefDoctor: ref || FALLBACK_INTAKE_DEFAULTS.defaultRefDoctor,
    defaultCollectionCenter: cc || FALLBACK_INTAKE_DEFAULTS.defaultCollectionCenter,
    defaultPhlebotomist: phlebo || FALLBACK_INTAKE_DEFAULTS.defaultPhlebotomist,
  };
}

export function loadIntakeDefaults(
  labId?: string | number | null,
  reportSettingsDefaults?: any
): IntakeDefaultSelections {
  const fromBackend = reportSettingsDefaults ? normalizeIntakeDefaults(reportSettingsDefaults) : null;

  if (typeof window === "undefined") {
    return fromBackend || { ...FALLBACK_INTAKE_DEFAULTS };
  }

  try {
    const scopedRaw = labId ? localStorage.getItem(getScopedStorageKey(labId)) : null;
    if (scopedRaw) {
      const parsed = JSON.parse(scopedRaw);
      const localNorm = normalizeIntakeDefaults(parsed);
      return {
        defaultRefDoctor:
          (parsed?.defaultRefDoctor ? localNorm.defaultRefDoctor : fromBackend?.defaultRefDoctor) ||
          FALLBACK_INTAKE_DEFAULTS.defaultRefDoctor,
        defaultCollectionCenter:
          (parsed?.defaultCollectionCenter ? localNorm.defaultCollectionCenter : fromBackend?.defaultCollectionCenter) ||
          FALLBACK_INTAKE_DEFAULTS.defaultCollectionCenter,
        defaultPhlebotomist:
          (parsed?.defaultPhlebotomist ? localNorm.defaultPhlebotomist : fromBackend?.defaultPhlebotomist) ||
          FALLBACK_INTAKE_DEFAULTS.defaultPhlebotomist,
      };
    }

    if (fromBackend) {
      return fromBackend;
    }

    const globalRaw = !labId ? localStorage.getItem(STORAGE_KEY) : null;
    if (globalRaw) {
      return normalizeIntakeDefaults(JSON.parse(globalRaw));
    }
  } catch {
    // Ignore malformed localStorage entries cleanly
  }

  return fromBackend || { ...FALLBACK_INTAKE_DEFAULTS };
}

export function saveIntakeDefaults(
  updates: Partial<IntakeDefaultSelections>,
  labId?: string | number | null
): IntakeDefaultSelections {
  const current = loadIntakeDefaults(labId);
  const next = normalizeIntakeDefaults({ ...current, ...updates });

  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      if (labId) {
        localStorage.setItem(getScopedStorageKey(labId), serialized);
      } else {
        localStorage.setItem(STORAGE_KEY, serialized);
      }
    } catch {
      // Ignore quota errors safely
    }
  }

  return next;
}

export function isMatchingDefaultItem(itemName: string, defaultName: string): boolean {
  return String(itemName || "").trim().toLowerCase() === String(defaultName || "").trim().toLowerCase();
}
