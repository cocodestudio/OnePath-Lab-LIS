/**
 * Pure matching & unit-normalization helpers for 3-Part / 5-Part Hematology
 * and Biochemistry analyzer auto-fill into laboratory reports.
 */

export interface MachineMatchContext {
  testCategory?: string | null;
  parentName?: string | null;
  grandParentName?: string | null;
  specimen?: string | null;
  instrumentCategory?: string | null;
  instrumentName?: string | null;
}

export function normalizeMachineParamKey(rawKey: string): string {
  return String(rawKey || "")
    .trim()
    .replace(/^\*+/, "")
    .toUpperCase();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWholeWord(text: string, word: string): boolean {
  return new RegExp(`\\b${escapeRegExp(word)}\\b`, "i").test(text);
}

type AnalyzerDomain = "HAEMATOLOGY" | "BIOCHEMISTRY" | "URINE" | "UNKNOWN";

function classifyAnalyzerDomain(instrumentCategory?: string | null, instrumentName?: string | null): AnalyzerDomain {
  const combined = `${instrumentCategory || ""} ${instrumentName || ""}`.toLowerCase();
  if (!combined.trim()) return "UNKNOWN";
  if (/\b(urine|urinalysis|uri)\b/.test(combined)) return "URINE";
  if (/\b(haematology|hematology|cell counter|cbc|3-part|5-part|aveacon|mindray bc|sysmex|kohden|celltac|horiba|erba h)\b/.test(combined)) {
    return "HAEMATOLOGY";
  }
  if (/\b(biochemistry|chemistry|unikon|beacon|erba|mindray bs|roche cobas)\b/.test(combined)) {
    return "BIOCHEMISTRY";
  }
  return "UNKNOWN";
}

const HAEM_PARAM_KEYS = new Set([
  "HGB", "HB", "WBC", "RBC", "HCT", "PCV", "MCV", "MCH", "MCHC",
  "PLT", "MPV", "PDW-CV", "PDW-SD", "PDW", "PCT", "P-LCR", "PLCR", "P-LCC", "PLCC",
  "NEU%", "NEUT%", "NEUTP", "LYM%", "LYMPH%", "LYMP", "MON%", "MONO%", "MONOP",
  "EOS%", "EOSP", "BAS%", "BASO%", "BASOP",
  "NEU#", "NEUTA", "ANC", "LYM#", "LYMA", "ALC", "MON#", "MONOA", "AMC",
  "EOS#", "EOSA", "AEC", "BAS#", "BASOA", "ABC",
  "RDW-CV", "RDW_CV", "RDWCV", "RDW-SD", "RDW_SD", "RDWSD", "RDWI",
  "MENTZR", "MENTZER", "IGP", "IGA", "ALYP", "ALYA", "NRBC", "NRBC%", "RETIC", "RET%",
]);

const BIOCHEM_PARAM_KEYS = new Set([
  "GLU", "GLUC", "SGOT", "AST", "GOT", "SGPT", "ALT", "GPT",
  "BILI_TOTAL", "BILT", "TBIL", "BILI_DIRECT", "BILD", "DBIL", "BILI_INDIRECT", "IBIL", "IDBIL",
  "UREA", "BUN", "CREAT", "CREA", "CREA-E", "CREAE", "URIC", "UA",
  "CHOL", "TCHOL", "CHO", "ALP", "AKP", "ALKP", "AMY", "CAL",
  "HDLDI", "HDL", "HDL-C", "LDLDI", "LDL", "LDL-C", "VLDL", "TRIG", "TG",
  "TP", "PROT", "ALB", "GLOB", "AGRATIO", "BNCRRAT", "GGT", "PHOS", "MG",
  "NA", "K", "CL", "LDH", "CK", "CKMB", "IRON", "TIBC", "CRP", "HBA1C",
]);

function isExcludedManualOrNonMatchingSpecimen(
  param: string,
  name: string,
  context?: MachineMatchContext,
  analyzerDomain: AnalyzerDomain = "UNKNOWN"
): boolean {
  const combinedText = `${name} ${context?.parentName || ""} ${context?.grandParentName || ""} ${context?.testCategory || ""} ${context?.specimen || ""}`.toLowerCase();

  // 1. ESR is strictly a separate manual/dedicated test — NEVER auto-fill from CBC cell counters or Biochemistry
  const isEsrField =
    /\besr\b/.test(combinedText) ||
    combinedText.includes("erythrocyte sedimentation") ||
    combinedText.includes("sedimentation rate") ||
    combinedText.includes("westergren") ||
    combinedText.includes("wintrobe");
  if (isEsrField) {
    return !(param === "ESR" && analyzerDomain !== "HAEMATOLOGY" && analyzerDomain !== "BIOCHEMISTRY");
  }

  // 2. Urine Routine / Microscopy / Dipstick fields must NEVER be overwritten by Hematology or Serum Biochemistry runs
  const isUrineField =
    /\b(urine|urinalysis|urobilinogen|microalbumin|albuminuria|glycosuria|ketonuria)\b/.test(combinedText) ||
    /\b(pus cells|epithelial cells|nitrite test|ketone bodies|specific gravity)\b/.test(name) ||
    (hasWholeWord(name, "casts") && !combinedText.includes("blood")) ||
    (hasWholeWord(name, "crystals") && !combinedText.includes("blood")) ||
    (name.includes("red blood cells") && combinedText.includes("urine"));

  if (isUrineField && analyzerDomain !== "URINE") {
    return true;
  }

  // 3. Other non-blood / manual pathology panels (Stool, Semen, Sputum, CSF, Culture, Widal, Serology, Histopathology)
  if (
    /\b(stool|semen|sputum|csf|culture|sensitivity|widal|histopathology|biopsy|vaginal|throat swab|pus)\b/.test(combinedText)
  ) {
    return true;
  }

  // 4. Cross-domain analyzer isolation when instrument domain is known
  if (analyzerDomain === "HAEMATOLOGY" && BIOCHEM_PARAM_KEYS.has(param)) {
    return true;
  }
  if (analyzerDomain === "BIOCHEMISTRY" && HAEM_PARAM_KEYS.has(param)) {
    return true;
  }

  return false;
}

export function matchMachineParamToTest(
  paramKey: string,
  testName: string,
  context?: MachineMatchContext
): boolean {
  const param = normalizeMachineParamKey(paramKey);
  const name = String(testName || "").toLowerCase().trim();

  if (!param || !name) return false;

  const analyzerDomain = classifyAnalyzerDomain(context?.instrumentCategory, context?.instrumentName);
  if (isExcludedManualOrNonMatchingSpecimen(param, name, context, analyzerDomain)) {
    return false;
  }

  // Non-reportable internal analyzer flags / research scatter parameters
  if (param === "PLTFLAG" || param === "IGP" || param === "IGA" || param === "ALYP" || param === "ALYA") {
    return false;
  }

  if (param === "HGB" || param === "HB") {
    if (
      name.includes("mean corpuscular") ||
      hasWholeWord(name, "mch") ||
      hasWholeWord(name, "mchc") ||
      name.includes("hba1c") ||
      name.includes("glycated") ||
      name.includes("ratio")
    ) {
      return false;
    }
    return name.includes("haemoglobin") || name.includes("hemoglobin") || hasWholeWord(name, "hgb") || hasWholeWord(name, "hb");
  }

  if (param === "PLT") {
    if (
      name.includes("volume") ||
      name.includes("mpv") ||
      name.includes("distribution") ||
      name.includes("pdw") ||
      name.includes("pct") ||
      name.includes("plateletcrit") ||
      name.includes("p-lcr") ||
      name.includes("p-lcc") ||
      name.includes("large cell") ||
      name.includes("clump") ||
      name.includes("flag")
    ) {
      return false;
    }
    return name.includes("platelet") || hasWholeWord(name, "plt");
  }

  if (param === "MPV") {
    return hasWholeWord(name, "mpv") || (name.includes("mean platelet") && name.includes("volume"));
  }

  if (param === "PDW-CV") {
    return name.includes("pdw-cv") || (name.includes("pdw") && hasWholeWord(name, "cv"));
  }

  if (param === "PDW-SD" || param === "PDW") {
    return name.includes("pdw-sd") || (hasWholeWord(name, "pdw") && !name.includes("pdw-cv") && !hasWholeWord(name, "cv"));
  }

  if (param === "PCT") {
    if (name.includes("procalcitonin")) return false;
    return hasWholeWord(name, "pct") || name.includes("plateletcrit");
  }

  if (param === "P-LCR" || param === "PLCR") {
    return name.includes("p-lcr") || hasWholeWord(name, "plcr") || name.includes("large cell ratio");
  }

  if (param === "P-LCC" || param === "PLCC") {
    return name.includes("p-lcc") || hasWholeWord(name, "plcc") || name.includes("large cell count");
  }

  if (param === "MCH") {
    if (name.includes("mchc") || name.includes("concentration")) return false;
    return hasWholeWord(name, "mch") || (name.includes("mean corpuscular") && name.includes("hemoglobin") && !name.includes("concentration"));
  }

  if (param === "MCHC") {
    return (
      hasWholeWord(name, "mchc") ||
      name.includes("corpuscular hb concentration") ||
      name.includes("hemoglobin concentration")
    );
  }

  if (param === "MCV") {
    return hasWholeWord(name, "mcv") || name.includes("mean corpuscular volume");
  }

  if (param === "WBC") {
    if (name.includes("pus") || name.includes("urine") || name.includes("esterase") || name.includes("ratio")) {
      return false;
    }
    return (
      hasWholeWord(name, "wbc") ||
      name.includes("leucocyte") ||
      name.includes("leukocyte") ||
      hasWholeWord(name, "tlc") ||
      name.includes("white blood cell")
    );
  }

  if (param === "RBC") {
    if (
      name.includes("wbc") ||
      name.includes("distribution") ||
      name.includes("rdw") ||
      name.includes("sedimentation") ||
      hasWholeWord(name, "esr") ||
      name.includes("urine") ||
      name.includes("pus") ||
      name.includes("retic") ||
      name.includes("nrbc") ||
      name.includes("nucleated") ||
      name.includes("ratio")
    ) {
      return false;
    }
    return (
      hasWholeWord(name, "rbc") ||
      name.includes("red blood cell") ||
      name.includes("total erythrocyte") ||
      name.includes("erythrocyte count") ||
      hasWholeWord(name, "erythrocytes")
    );
  }

  if (param === "HCT" || param === "PCV") {
    return hasWholeWord(name, "hct") || hasWholeWord(name, "pcv") || name.includes("packed cell") || name.includes("hematocrit") || name.includes("haematocrit");
  }

  if (param === "NEU%" || param === "NEUT%" || param === "NEUTP") {
    if (name.includes("absolute") || name.includes("anc") || name.includes("ratio") || name.includes("nlr") || name.includes("neu#") || name.includes("neuta")) {
      return false;
    }
    return name.includes("neutrophil") || name.includes("granulocyte") || name.includes("polymorph");
  }

  if (param === "LYM%" || param === "LYMPH%" || param === "LYMP") {
    if (name.includes("absolute") || name.includes("alc") || name.includes("ratio") || name.includes("nlr") || name.includes("lym#") || name.includes("lyma")) {
      return false;
    }
    return name.includes("lymphocyte");
  }

  if (param === "MON%" || param === "MONO%" || param === "MONOP") {
    if (name.includes("absolute") || name.includes("amc") || name.includes("mon#") || name.includes("monoa")) return false;
    return name.includes("monocyte");
  }

  if (param === "EOS%" || param === "EOSP") {
    if (name.includes("absolute") || name.includes("aec") || name.includes("eos#") || name.includes("eosa")) return false;
    return name.includes("eosinophil");
  }

  if (param === "BAS%" || param === "BASO%" || param === "BASOP") {
    if (name.includes("absolute") || name.includes("abc") || name.includes("bas#") || name.includes("basoa")) return false;
    return name.includes("basophil");
  }

  if (param === "NEU#" || param === "NEUTA" || param === "ANC") {
    return name.includes("neu#") || (name.includes("absolute") && (name.includes("neutrophil") || name.includes("granulocyte") || name.includes("anc")));
  }

  if (param === "LYM#" || param === "LYMA" || param === "ALC") {
    return name.includes("lym#") || (name.includes("absolute") && (name.includes("lymphocyte") || name.includes("alc")));
  }

  if (param === "MON#" || param === "MONOA" || param === "AMC") {
    return name.includes("mon#") || (name.includes("absolute") && (name.includes("monocyte") || name.includes("amc")));
  }

  if (param === "EOS#" || param === "EOSA" || param === "AEC") {
    return name.includes("eos#") || (name.includes("absolute") && (name.includes("eosinophil") || name.includes("aec")));
  }

  if (param === "BAS#" || param === "BASOA" || param === "ABC") {
    return name.includes("bas#") || (name.includes("absolute") && (name.includes("basophil") || name.includes("abc")));
  }

  if (param === "RDWI") {
    return name.includes("rdwi");
  }

  if (param === "RDW-CV" || param === "RDW_CV" || param === "RDWCV") {
    if (name.includes("rdwi") || name.includes("rdw-sd") || name.includes("rdwsd")) return false;
    return name.includes("rdw-cv") || (name.includes("rdw") && !name.includes("sd")) || name.includes("red cell distribution");
  }

  if (param === "RDW-SD" || param === "RDW_SD" || param === "RDWSD") {
    return name.includes("rdw-sd") || name.includes("rdwsd");
  }

  if (param === "MENTZR" || param === "MENTZER") {
    return name.includes("mentzr") || name.includes("mentzer");
  }

  if (param === "GLU" || param === "GLUC") {
    if (name.includes("urine") || name.includes("csf") || name.includes("fluid") || name.includes("stool") || name.includes("g6pd") || name.includes("glycated") || name.includes("hba1c") || name.includes("ratio")) {
      return false;
    }
    return name.includes("glucose") || name.includes("sugar") || hasWholeWord(name, "fbs") || hasWholeWord(name, "rbs") || hasWholeWord(name, "ppbs");
  }

  if (param === "SGPT" || param === "ALT" || param === "GPT") {
    if (name.includes("ratio") || name.includes("urine")) return false;
    return hasWholeWord(name, "sgpt") || hasWholeWord(name, "alt") || hasWholeWord(name, "gpt") || name.includes("alanine amino");
  }

  if (param === "SGOT" || param === "AST" || param === "GOT") {
    if (name.includes("ratio") || name.includes("urine") || hasWholeWord(name, "casts")) return false;
    return hasWholeWord(name, "sgot") || hasWholeWord(name, "ast") || hasWholeWord(name, "got") || name.includes("aspartate amino");
  }

  if (param === "BILI_TOTAL" || param === "BILT" || param === "TBIL") {
    if (name.includes("direct") || name.includes("indirect") || name.includes("urine") || name.includes("ratio")) return false;
    return (name.includes("bilirubin") && name.includes("total")) || (name.includes("total") && name.includes("bilirubin")) || hasWholeWord(name, "bilt") || name.includes("t-bil") || name.includes("bili-t");
  }

  if (param === "BILI_DIRECT" || param === "BILD" || param === "DBIL") {
    if (name.includes("indirect") || name.includes("urine") || name.includes("ratio")) return false;
    return (name.includes("bilirubin") && hasWholeWord(name, "direct")) || (hasWholeWord(name, "direct") && name.includes("bilirubin")) || hasWholeWord(name, "bild") || name.includes("d-bil") || name.includes("bili-d");
  }

  if (param === "BILI_INDIRECT" || param === "IBIL" || param === "IDBIL") {
    if (name.includes("urine") || name.includes("ratio")) return false;
    return (name.includes("bilirubin") && name.includes("indirect")) || hasWholeWord(name, "ibil") || hasWholeWord(name, "idbil");
  }

  if (param === "UREA") {
    if (name.includes("uric") || hasWholeWord(name, "bun") || name.includes("urea nitrogen") || name.includes("ratio") || name.includes("clearance")) {
      return false;
    }
    return hasWholeWord(name, "urea");
  }

  if (param === "BUN") {
    if (name.includes("ratio") || name.includes("creatinine")) return false;
    return hasWholeWord(name, "bun") || name.includes("blood urea nitrogen") || name.includes("urea nitrogen");
  }

  if (param === "CREAT" || param === "CREA" || param === "CREA-E" || param === "CREAE") {
    if (
      name.includes("ratio") ||
      hasWholeWord(name, "bun") ||
      name.includes("clearance") ||
      name.includes("egfr") ||
      hasWholeWord(name, "gfr") ||
      name.includes("urine") ||
      name.includes("microalbumin") ||
      name.includes("kinase") ||
      name.includes("cpk") ||
      name.includes("ck-mb") ||
      name.includes("creatine")
    ) {
      return false;
    }
    return name.includes("creatinine") || name.includes("serum creat");
  }

  if (param === "URIC" || param === "UA") {
    if (name.includes("ratio") || name.includes("urine")) return false;
    return name.includes("uric acid") || name.includes("serum uric") || name.includes("urate");
  }

  if (param === "CHOL" || param === "TCHOL" || param === "CHO") {
    if (name.includes("hdl") || name.includes("ldl") || name.includes("vldl") || name.includes("ratio")) return false;
    return name.includes("cholesterol") || name.includes("total chol");
  }

  if (param === "ALP" || param === "AKP" || param === "ALKP") {
    if (name.includes("ratio")) return false;
    return name.includes("alkaline phosphatase") || hasWholeWord(name, "alp") || name.includes("alk phos") || hasWholeWord(name, "alkp") || hasWholeWord(name, "akp");
  }

  if (param === "AMY") {
    return name.includes("amylase") || name.includes("serum amylase");
  }

  if (param === "CAL" || param === "CA") {
    if (name.includes("ratio") || name.includes("ionized") || name.includes("calculat")) return false;
    return name.includes("calcium") || name.includes("serum calcium");
  }

  if (param === "HDLDI" || param === "HDL" || param === "HDL-C") {
    if (name.includes("ratio") || name.includes("non-hdl") || name.includes("non hdl") || name.includes("vldl")) return false;
    return hasWholeWord(name, "hdl") || name.includes("hdl-c") || name.includes("high density");
  }

  if (param === "LDLDI" || param === "LDL" || param === "LDL-C") {
    if (name.includes("ratio") || name.includes("vldl")) return false;
    return hasWholeWord(name, "ldl") || name.includes("ldl-c") || name.includes("low density");
  }

  if (param === "VLDL") {
    if (name.includes("ratio")) return false;
    return hasWholeWord(name, "vldl") || name.includes("very low density");
  }

  if (param === "TRIG" || param === "TG") {
    if (name.includes("ratio")) return false;
    return name.includes("triglyceride") || hasWholeWord(name, "trig") || hasWholeWord(name, "tg");
  }

  if (param === "TP" || param === "PROT") {
    if (name.includes("urine") || name.includes("micro") || name.includes("c-reactive") || hasWholeWord(name, "crp") || name.includes("lipoprotein") || name.includes("ratio") || name.includes("prothrombin")) {
      return false;
    }
    return (name.includes("total") && name.includes("protein")) || name.includes("serum protein");
  }

  if (param === "ALB") {
    if (name.includes("urine") || name.includes("microalbumin") || name.includes("micro-albumin") || name.includes("globulin") || name.includes("ratio") || name.includes("a/g")) {
      return false;
    }
    return name.includes("albumin") || name.includes("serum albumin");
  }

  if (param === "GLOB") {
    if (name.includes("ratio") || name.includes("a/g") || name.includes("immunoglobulin")) return false;
    return name.includes("globulin") || name.includes("serum globulin");
  }

  if (param === "AGRATIO") {
    return (name.includes("a/g") || name.includes("a:g") || (name.includes("albumin") && name.includes("globulin"))) && name.includes("ratio");
  }

  if (param === "BNCRRAT") {
    return (hasWholeWord(name, "bun") && name.includes("creatinine") && name.includes("ratio"));
  }

  if (param === "PHOS") {
    return name.includes("phosphorus") || name.includes("phosphate");
  }

  if (param === "NA") {
    return name.includes("sodium") || name.includes("serum sodium");
  }

  if (param === "K") {
    return name.includes("potassium") || name.includes("serum potassium");
  }

  if (param === "CL") {
    return name.includes("chloride") || name.includes("serum chloride");
  }

  // Only match unknown fallback keys on whole-word boundary when length >= 3 (prevents substring corruption)
  if (param.length >= 3) {
    return hasWholeWord(name, param.toLowerCase());
  }

  return false;
}

export function normalizeMachineParamValue(
  paramKey: string,
  rawVal: any,
  testName: string,
  testUnit?: string | null,
  refRangeMax?: number | string | null
): string {
  let cleanVal = String(rawVal ?? "").trim();
  if (!cleanVal) return "";

  const keyUpper = normalizeMachineParamKey(paramKey);
  const nameLower = String(testName || "").toLowerCase();
  const unitLower = String(testUnit || "").toLowerCase();
  const maxRef = refRangeMax !== null && refRangeMax !== undefined && refRangeMax !== "" ? Number(refRangeMax) : NaN;

  // Platelet unit conversion: only convert to Lakhs/cumm when test unit is Lakhs/cumm (or reference range max <= 15)
  if (keyUpper === "PLT") {
    const numPlt = parseFloat(cleanVal);
    const wantsLakhs = unitLower.includes("lakh") || (!Number.isNaN(maxRef) && maxRef > 0 && maxRef <= 15);
    if (!Number.isNaN(numPlt)) {
      if (wantsLakhs && numPlt > 20) {
        cleanVal = (numPlt / 100).toFixed(2);
      } else if (!wantsLakhs && numPlt > 0 && numPlt <= 15) {
        cleanVal = String(Math.round(numPlt * 100));
      }
    }
  }

  // WBC unit conversion: support both 10^3/uL (e.g. 8.05) and /cumm (e.g. 8050)
  if (keyUpper === "WBC" || nameLower.includes("tlc") || (nameLower.includes("white blood") && !nameLower.includes("percent"))) {
    const numWbc = parseFloat(cleanVal);
    const wantsThousands = unitLower.includes("10^3") || unitLower.includes("10³") || (!Number.isNaN(maxRef) && maxRef > 0 && maxRef <= 50);
    if (!Number.isNaN(numWbc) && numWbc > 0) {
      if (wantsThousands && numWbc >= 500) {
        cleanVal = (numWbc / 1000).toFixed(2);
      } else if (!wantsThousands && numWbc < 100) {
        cleanVal = String(Math.round(numWbc * 1000));
      }
    }
  }

  // Absolute Leukocyte Counts (ANC, ALC, AMC, AEC, ABC): support both 10^3/uL (10^9/L) and /cumm
  if (
    keyUpper === "NEU#" || keyUpper === "NEUTA" || keyUpper === "ANC" ||
    keyUpper === "LYM#" || keyUpper === "LYMA" || keyUpper === "ALC" ||
    keyUpper === "MON#" || keyUpper === "MONOA" || keyUpper === "AMC" ||
    keyUpper === "EOS#" || keyUpper === "EOSA" || keyUpper === "AEC" ||
    keyUpper === "BAS#" || keyUpper === "BASOA" || keyUpper === "ABC"
  ) {
    const numAbs = parseFloat(cleanVal);
    const wantsThousands = unitLower.includes("10^3") || unitLower.includes("10^9") || unitLower.includes("10³") || (!Number.isNaN(maxRef) && maxRef > 0 && maxRef <= 50);
    if (!Number.isNaN(numAbs) && numAbs > 0) {
      if (wantsThousands && numAbs >= 50) {
        cleanVal = (numAbs / 1000).toFixed(2);
      } else if (!wantsThousands && numAbs < 50) {
        cleanVal = String(Math.round(numAbs * 1000));
      }
    }
  }

  return cleanVal;
}

/**
 * Resolves a clean department label (e.g., "Haematology", "Biochemistry") for an analyzer reading
 * without exposing vendor/counter brand names such as Aveacon or Beacon.
 */
export function resolveAnalyzerDepartmentLabel(run: {
  category?: string | null;
  instrument?: { category?: string | null; name?: string | null } | null;
  instrument_name?: string | null;
  parsed_parameters?: Record<string, any> | null;
} | null | undefined): string {
  const rawCat = String(run?.category || run?.instrument?.category || "").trim();
  const catLower = rawCat.toLowerCase();

  if (catLower) {
    if (catLower.includes("haemat") || catLower.includes("hemat") || catLower.includes("cbc") || catLower.includes("cell")) {
      return "Haematology";
    }
    if (catLower.includes("biochem") || catLower.includes("chem")) {
      return "Biochemistry";
    }
    if (catLower.includes("urine") || catLower.includes("urinal")) {
      return "Urine Examination";
    }
    if (catLower.includes("immun") || catLower.includes("hormon") || catLower.includes("elisa")) {
      return "Immunology";
    }
    if (catLower.includes("coag")) {
      return "Coagulation";
    }
    if (catLower.includes("serol")) {
      return "Serology";
    }
    if (catLower.includes("micro")) {
      return "Microbiology";
    }
    if (catLower.includes("clinical")) {
      return "Clinical Pathology";
    }
    if (!catLower.includes("analyzer") && !catLower.includes("counter")) {
      return rawCat;
    }
  }

  const instrHint = String(run?.instrument_name || run?.instrument?.name || "").toLowerCase();
  if (instrHint.includes("haemat") || instrHint.includes("hemat") || instrHint.includes("cell") || instrHint.includes("cbc") || instrHint.includes("3-part") || instrHint.includes("5-part") || instrHint.includes("aveacon") || instrHint.includes("mindray bc") || instrHint.includes("sysmex") || instrHint.includes("kohden")) {
    return "Haematology";
  }
  if (instrHint.includes("biochem") || instrHint.includes("chem") || instrHint.includes("unikon") || instrHint.includes("beacon") || instrHint.includes("mindray bs")) {
    return "Biochemistry";
  }

  const keys = Object.keys(run?.parsed_parameters || {}).map((k) => normalizeMachineParamKey(k));
  if (keys.some((k) => HAEM_PARAM_KEYS.has(k))) {
    return "Haematology";
  }
  if (keys.some((k) => BIOCHEM_PARAM_KEYS.has(k))) {
    return "Biochemistry";
  }

  return "Lab Department";
}

/**
 * Formats an analyzer timestamp with both Date and Time for unambiguous queue inspection.
 */
export function formatMachineTestedDateTime(rawTimestamp: string | null | undefined): string {
  if (!rawTimestamp) return "—";
  const dt = new Date(rawTimestamp);
  if (Number.isNaN(dt.getTime())) return "—";

  const datePart = dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = dt.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

function splitBarcodeTokenValues(raw: unknown, out: Set<string>) {
  if (!raw) return;
  if (Array.isArray(raw)) {
    for (const item of raw) splitBarcodeTokenValues(item, out);
    return;
  }
  if (typeof raw === "object") {
    for (const val of Object.values(raw as Record<string, unknown>)) {
      splitBarcodeTokenValues(val, out);
    }
    return;
  }
  const str = String(raw).trim();
  if (!str) return;
  for (const part of str.split(/[\s,;\r\n]+/)) {
    const clean = part.trim().toLowerCase();
    if (clean) out.add(clean);
  }
}

/**
 * Collects every normalized barcode / report ID / patient ID token associated with a report,
 * safely splitting comma-joined multi-vial strings (e.g. "ED101,SR101").
 */
export function collectReportBarcodeTokens(report: any): Set<string> {
  const tokens = new Set<string>();
  if (!report) return tokens;

  splitBarcodeTokenValues(report.customId ?? report.custom_id, tokens);
  const reportMeta =
    typeof report.meta === "string"
      ? (() => { try { return JSON.parse(report.meta); } catch { return {}; } })()
      : (report.meta || {});
  splitBarcodeTokenValues(reportMeta.vial_barcode ?? reportMeta.vialBarcode, tokens);
  splitBarcodeTokenValues(reportMeta.vial_barcodes ?? reportMeta.vialBarcodes, tokens);

  const patient = report.patient;
  if (patient) {
    splitBarcodeTokenValues(patient.customId ?? patient.custom_id, tokens);
    splitBarcodeTokenValues(patient.vialBarcode ?? patient.vial_barcode, tokens);
    const patMeta =
      typeof patient.meta === "string"
        ? (() => { try { return JSON.parse(patient.meta); } catch { return {}; } })()
        : (patient.meta || {});
    splitBarcodeTokenValues(patMeta.vial_barcode ?? patMeta.vialBarcode, tokens);
    splitBarcodeTokenValues(patMeta.vial_barcodes ?? patMeta.vialBarcodes, tokens);
  }

  return tokens;
}

/**
 * Determines whether an incoming instrument run belongs to a specific report using exact token
 * equality (supporting multi-vial EDTA + Serum barcodes without substring collisions).
 */
export function doesMachineRunMatchReport(run: any, report: any): boolean {
  if (!run || !report) return false;
  if (run.report_id && report.id && String(run.report_id) === String(report.id)) {
    return true;
  }

  const tokens = collectReportBarcodeTokens(report);
  if (tokens.size === 0) return false;

  const runSid = String(run.sample_id || "").trim().toLowerCase();
  const runBc = String(run.barcode || "").trim().toLowerCase();
  if ((runSid && tokens.has(runSid)) || (runBc && tokens.has(runBc))) {
    // Reject only if explicitly bound to a DIFFERENT report
    if (run.report_id && report.id && String(run.report_id) !== String(report.id)) {
      return false;
    }
    return true;
  }

  return false;
}
