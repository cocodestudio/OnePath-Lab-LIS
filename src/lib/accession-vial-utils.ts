import { normalizeVialTypeKey, SPECIMEN_VIAL_TYPES } from "@/lib/report-settings";
import type { PrintableBarcodeLabel } from "@/lib/print-barcode";

export interface AccessionVialMeta {
  key: "EDTA" | "SST" | "FLUORIDE" | "CITRATE" | "URINE" | "STOOL" | "OTHER";
  vialLabel: string;
  printBadge: string;
  capLabel: string;
  capColor: string;
  specimenType: string;
  additive: string;
  department: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export const ACCESSION_VIAL_META: Record<string, AccessionVialMeta> = {
  EDTA: {
    key: "EDTA",
    vialLabel: "Hematology EDTA",
    printBadge: "EDTA",
    capLabel: "Lavender / Purple Top",
    capColor: "#8b5cf6",
    specimenType: "Whole Blood (EDTA)",
    additive: "K2 / K3 EDTA Anticoagulant",
    department: "Hematology (CBC, ESR, HbA1c, Blood Group)",
    accentBg: "bg-purple-500/10",
    accentBorder: "border-purple-500/30",
    accentText: "text-purple-700 dark:text-purple-300",
  },
  SST: {
    key: "SST",
    vialLabel: "Plain Top / Serum (SST)",
    printBadge: "PLAIN TOP (SST)",
    capLabel: "Red / Gold Top",
    capColor: "#e11d48",
    specimenType: "Serum (Plain Top / SST)",
    additive: "Clot Activator & Gel Separator",
    department: "Biochemistry, Serology & Hormones",
    accentBg: "bg-rose-500/10",
    accentBorder: "border-rose-500/30",
    accentText: "text-rose-700 dark:text-rose-300",
  },
  CITRATE: {
    key: "CITRATE",
    vialLabel: "Sodium Citrate 3.2%",
    printBadge: "SODIUM CITRATE",
    capLabel: "Light Blue Top",
    capColor: "#0284c7",
    specimenType: "Citrated Plasma",
    additive: "Buffered Sodium Citrate (1:9)",
    department: "Coagulation (PT/INR, APTT, D-Dimer)",
    accentBg: "bg-sky-500/10",
    accentBorder: "border-sky-500/30",
    accentText: "text-sky-700 dark:text-sky-300",
  },
  FLUORIDE: {
    key: "FLUORIDE",
    vialLabel: "Sodium Fluoride (Glucose)",
    printBadge: "FLUORIDE",
    capLabel: "Grey Top",
    capColor: "#64748b",
    specimenType: "Fluoride Plasma / Blood",
    additive: "Sodium Fluoride + Potassium Oxalate",
    department: "Blood Sugar (FBS, PPBS, RBS, OGTT)",
    accentBg: "bg-slate-500/10",
    accentBorder: "border-slate-500/30",
    accentText: "text-slate-700 dark:text-slate-300",
  },
  URINE: {
    key: "URINE",
    vialLabel: "Urine Container",
    printBadge: "URINE",
    capLabel: "Yellow Cap",
    capColor: "#eab308",
    specimenType: "Urine (Spot / Clean Catch)",
    additive: "Sterile Preservative-Free Container",
    department: "Clinical Pathology & Urine Culture",
    accentBg: "bg-amber-500/10",
    accentBorder: "border-amber-500/30",
    accentText: "text-amber-700 dark:text-amber-300",
  },
  STOOL: {
    key: "STOOL",
    vialLabel: "Stool Container",
    printBadge: "STOOL",
    capLabel: "Amber / Brown Cap",
    capColor: "#92400e",
    specimenType: "Stool Specimen",
    additive: "Sterile Wide-Mouth Container",
    department: "Clinical Pathology & Parasitology",
    accentBg: "bg-orange-500/10",
    accentBorder: "border-orange-500/30",
    accentText: "text-orange-700 dark:text-orange-300",
  },
  OTHER: {
    key: "OTHER",
    vialLabel: "Heparin / Biopsy / Other",
    printBadge: "BIOPSY / OTHER",
    capLabel: "Green / Emerald Cap",
    capColor: "#059669",
    specimenType: "Tissue / Body Fluid / Heparin",
    additive: "Lithium Heparin / 10% Formalin",
    department: "Histopathology, Cytology & Fluids",
    accentBg: "bg-emerald-500/10",
    accentBorder: "border-emerald-500/30",
    accentText: "text-emerald-700 dark:text-emerald-300",
  },
};

export interface VialBarcodeEntry {
  vialKey: string;
  vialLabel: string;
  printBadge: string;
  capLabel: string;
  capColor: string;
  specimenType: string;
  additive: string;
  department: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  barcode: string;
  tests: string[];
}

export function safeParseJsonObject(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

export function getVialMeta(rawVialKey?: string | null): AccessionVialMeta {
  const key = normalizeVialTypeKey(rawVialKey);
  if (key && ACCESSION_VIAL_META[key]) {
    return ACCESSION_VIAL_META[key];
  }
  const fallbackMeta = SPECIMEN_VIAL_TYPES.find((v) => v.key === key);
  return {
    key: "OTHER",
    vialLabel: fallbackMeta?.label || (rawVialKey ? String(rawVialKey) : "Specimen Vial"),
    printBadge: key || "SPECIMEN",
    capLabel: fallbackMeta?.capLabel || "Standard Cap",
    capColor: fallbackMeta?.capColor || "#64748b",
    specimenType: fallbackMeta?.shortLabel || "Laboratory Specimen",
    additive: "Standard Collection Container",
    department: fallbackMeta?.commonTests || "General Diagnostics",
    accentBg: fallbackMeta?.accentBg || "bg-slate-500/10",
    accentBorder: fallbackMeta?.accentBorder || "border-slate-500/30",
    accentText: fallbackMeta?.accentText || "text-slate-700 dark:text-slate-300",
  };
}

export function classifyTestToVialKey(testName?: string | null, category?: string | null): string {
  const nameLower = String(testName || "").toLowerCase();
  const catLower = String(category || "").toLowerCase();

  if (nameLower.includes("urine") || (catLower.includes("clinical pathology") && nameLower.includes("urine"))) {
    return "URINE";
  }
  if (nameLower.includes("stool") || nameLower.includes("occult blood")) {
    return "STOOL";
  }
  if (
    nameLower.includes("pt/inr") ||
    nameLower.includes("pt (") ||
    nameLower.includes("prothrombin") ||
    nameLower.includes("aptt") ||
    nameLower.includes("d-dimer") ||
    nameLower.includes("fibrinogen") ||
    catLower.includes("coagulation")
  ) {
    return "CITRATE";
  }
  if (
    nameLower.includes("fasting blood sugar") ||
    nameLower.includes("fbs") ||
    nameLower.includes("ppbs") ||
    nameLower.includes("post prandial") ||
    nameLower.includes("rbs") ||
    nameLower.includes("random blood sugar") ||
    nameLower.includes("glucose tolerance") ||
    nameLower.includes("ogtt")
  ) {
    return "FLUORIDE";
  }
  if (
    nameLower.includes("biopsy") ||
    nameLower.includes("histopath") ||
    catLower.includes("histopath") ||
    catLower.includes("cytopath") ||
    nameLower.includes("fnac") ||
    nameLower.includes("pap smear") ||
    nameLower.includes("heparin")
  ) {
    return "OTHER";
  }
  if (
    nameLower.includes("cbc") ||
    nameLower.includes("complete blood") ||
    nameLower.includes("hemogram") ||
    nameLower.includes("tlc") ||
    nameLower.includes("dlc") ||
    nameLower.includes("platelet") ||
    nameLower.includes("esr") ||
    nameLower.includes("hba1c") ||
    nameLower.includes("glycosylated") ||
    nameLower.includes("blood group") ||
    nameLower.includes("peripheral smear") ||
    nameLower.includes("reticulocyte") ||
    nameLower.includes("malaria") ||
    catLower.includes("hematology") ||
    catLower.includes("haematology")
  ) {
    return "EDTA";
  }
  return "SST";
}

export function classifyPatientTestsByVial(patient: any): Record<string, string[]> {
  const byVial: Record<string, string[]> = {};
  const seenTestPerVial: Record<string, Set<string>> = {};

  const reports = Array.isArray(patient?.reports) ? patient.reports : [];
  for (const rep of reports) {
    const results = Array.isArray(rep?.results) ? rep.results : [];
    for (const r of results) {
      const t = r?.test;
      if (!t || !t.name) continue;
      const tName = String(t.name).trim();
      if (!tName) continue;
      const vKey = classifyTestToVialKey(tName, t.category);
      if (!byVial[vKey]) {
        byVial[vKey] = [];
        seenTestPerVial[vKey] = new Set();
      }
      if (!seenTestPerVial[vKey].has(tName)) {
        seenTestPerVial[vKey].add(tName);
        byVial[vKey].push(tName);
      }
    }
  }
  return byVial;
}

export function detectRequiredVialKeysForPatient(patient: any): string[] {
  const meta = safeParseJsonObject(patient?.meta);
  const rawVb = safeParseJsonObject(meta.vial_barcodes ?? patient?.vial_barcodes);
  const keys: string[] = [];
  const seen = new Set<string>();

  const pushKey = (k: string) => {
    const norm = normalizeVialTypeKey(k) || k;
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      keys.push(norm);
    }
  };

  Object.keys(rawVb).forEach((k) => {
    if (String(rawVb[k] ?? "").trim()) pushKey(k);
  });

  const byVial = classifyPatientTestsByVial(patient);
  Object.keys(byVial).forEach(pushKey);

  return keys.length > 0 ? keys : ["SST"];
}

/**
 * Resolves a patient's assigned barcode(s) into individual per-vial entries.
 * Never leaves comma-separated multi-vial barcodes combined into one item.
 */
export function resolvePatientVialBarcodes(patient: any): VialBarcodeEntry[] {
  if (!patient) return [];

  const meta = safeParseJsonObject(patient.meta);
  const rawVbMap = safeParseJsonObject(meta.vial_barcodes ?? patient.vial_barcodes);
  const testsByVial = classifyPatientTestsByVial(patient);
  const detectedTubeKeys = Object.keys(testsByVial);

  const entries: VialBarcodeEntry[] = [];
  const coveredCodes = new Set<string>();

  // 1. Authoritative per-vial map (meta.vial_barcodes)
  for (const [rawKey, rawVal] of Object.entries(rawVbMap)) {
    const tokens = String(rawVal ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) continue;

    const vialKey = normalizeVialTypeKey(rawKey) || String(rawKey).toUpperCase();
    const vm = getVialMeta(vialKey);
    const matchedTests = testsByVial[vialKey] || [];

    tokens.forEach((codeToken) => {
      coveredCodes.add(codeToken);
      entries.push({
        vialKey,
        vialLabel: vm.vialLabel,
        printBadge: vm.printBadge,
        capLabel: vm.capLabel,
        capColor: vm.capColor,
        specimenType: vm.specimenType,
        additive: vm.additive,
        department: vm.department,
        accentBg: vm.accentBg,
        accentBorder: vm.accentBorder,
        accentText: vm.accentText,
        barcode: codeToken,
        tests: matchedTests,
      });
    });
  }

  // 2. Fallback / extra tokens from patient.vial_barcode (split comma-joined codes safely)
  const rawCombined = String(
    patient.vial_barcode ?? patient.vialBarcode ?? meta.vial_barcode ?? ""
  ).trim();

  if (rawCombined) {
    const allTokens = rawCombined
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const uncoveredTokens = allTokens.filter((tok) => !coveredCodes.has(tok));
    const unusedTubeKeys = detectedTubeKeys.filter(
      (tk) => !entries.some((e) => e.vialKey === tk)
    );

    uncoveredTokens.forEach((token, idx) => {
      coveredCodes.add(token);

      // Single shared barcode across multiple test tubes? Show combined test context cleanly
      if (
        entries.length === 0 &&
        uncoveredTokens.length === 1 &&
        detectedTubeKeys.length > 1
      ) {
        const primaryKey = detectedTubeKeys[0];
        const vm = getVialMeta(primaryKey);
        const allTestNames = detectedTubeKeys.flatMap((k) => testsByVial[k] || []);
        const badgeSummary = detectedTubeKeys
          .map((k) => getVialMeta(k).printBadge)
          .slice(0, 3)
          .join(" / ");
        entries.push({
          vialKey: primaryKey,
          vialLabel: detectedTubeKeys.map((k) => getVialMeta(k).vialLabel).join(" + "),
          printBadge: badgeSummary,
          capLabel: vm.capLabel,
          capColor: vm.capColor,
          specimenType: vm.specimenType,
          additive: vm.additive,
          department: detectedTubeKeys.map((k) => getVialMeta(k).printBadge).join(", "),
          accentBg: vm.accentBg,
          accentBorder: vm.accentBorder,
          accentText: vm.accentText,
          barcode: token,
          tests: allTestNames,
        });
        return;
      }

      const assignedVialKey = unusedTubeKeys[idx] || detectedTubeKeys[idx] || "OTHER";
      const vm = getVialMeta(assignedVialKey);
      const matchedTests = testsByVial[assignedVialKey] || [];
      const fallbackLabel =
        unusedTubeKeys[idx] || detectedTubeKeys[idx]
          ? vm.vialLabel
          : `Specimen Vial #${entries.length + 1}`;

      entries.push({
        vialKey: assignedVialKey,
        vialLabel: fallbackLabel,
        printBadge:
          unusedTubeKeys[idx] || detectedTubeKeys[idx]
            ? vm.printBadge
            : `VIAL ${entries.length + 1}`,
        capLabel: vm.capLabel,
        capColor: vm.capColor,
        specimenType: vm.specimenType,
        additive: vm.additive,
        department: vm.department,
        accentBg: vm.accentBg,
        accentBorder: vm.accentBorder,
        accentText: vm.accentText,
        barcode: token,
        tests: matchedTests,
      });
    });
  }

  return entries;
}

/**
 * Builds one separate PrintableBarcodeLabel per vial entry for thermal/A4 sticker printing.
 */
export function buildAccessionPrintLabels(
  patient: any,
  labName?: string | null
): PrintableBarcodeLabel[] {
  const entries = resolvePatientVialBarcodes(patient);
  const rep = patient?.reports?.[0];
  const pid =
    rep?.custom_id ||
    rep?.customId ||
    patient?.custom_id ||
    patient?.customId ||
    "";

  return entries.map((entry) => ({
    code: entry.barcode,
    patientName: patient?.name || "Patient",
    patientAge: patient?.age,
    patientGender: patient?.gender,
    patientId: pid,
    refDoctor: patient?.ref_doctor || patient?.refDoctor || "Self",
    collectionCenter: patient?.collected_at || patient?.collectedAt || "Main Lab",
    tubeType: entry.printBadge,
    specimenType: entry.specimenType,
    labName: labName || undefined,
  }));
}
