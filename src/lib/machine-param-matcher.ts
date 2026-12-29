/**
 * Pure matching & unit-normalization helpers for 3-Part / 5-Part Hematology
 * and Biochemistry analyzer auto-fill into laboratory reports.
 */

export function normalizeMachineParamKey(rawKey: string): string {
  return String(rawKey || "")
    .trim()
    .replace(/^\*+/, "")
    .toUpperCase();
}

export function matchMachineParamToTest(paramKey: string, testName: string): boolean {
  const param = normalizeMachineParamKey(paramKey);
  const name = String(testName || "").toLowerCase().trim();

  if (!param || !name) return false;

  if (param === "HGB") {
    if (
      name.includes("mean corpuscular") ||
      name.includes("mch") ||
      name.includes("mchc") ||
      name.includes("hba1c") ||
      name.includes("glycated")
    ) {
      return false;
    }
    return name.includes("haemoglobin") || name.includes("hemoglobin") || /\b(hgb|hb)\b/.test(name);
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
      name.includes("large cell")
    ) {
      return false;
    }
    return name.includes("platelet") || /\b(plt)\b/.test(name);
  }

  if (param === "MPV") {
    return name.includes("mpv") || (name.includes("mean platelet") && name.includes("volume"));
  }

  if (param === "PDW-CV") {
    return name.includes("pdw-cv") || (name.includes("pdw") && name.includes("cv"));
  }

  if (param === "PDW-SD" || param === "PDW") {
    return name.includes("pdw-sd") || (name.includes("pdw") && !name.includes("pdw-cv") && !name.includes("cv"));
  }

  if (param === "PCT") {
    return name.includes("pct") || name.includes("plateletcrit");
  }

  if (param === "P-LCR" || param === "PLCR") {
    return name.includes("p-lcr") || name.includes("plcr") || name.includes("large cell ratio");
  }

  if (param === "P-LCC" || param === "PLCC") {
    return name.includes("p-lcc") || name.includes("plcc") || name.includes("large cell count");
  }

  if (param === "MCH") {
    if (name.includes("mchc") || name.includes("concentration")) return false;
    return name.includes("mch") || (name.includes("mean corpuscular") && name.includes("hemoglobin"));
  }

  if (param === "MCHC") {
    return (
      name.includes("mchc") ||
      name.includes("corpuscular hb concentration") ||
      name.includes("hemoglobin concentration")
    );
  }

  if (param === "MCV") {
    return name.includes("mcv") || name.includes("mean corpuscular volume");
  }

  if (param === "WBC") {
    return (
      name.includes("wbc") ||
      name.includes("leucocyte") ||
      name.includes("leukocyte") ||
      name.includes("tlc") ||
      name.includes("white blood cell")
    );
  }

  if (param === "RBC") {
    if (name.includes("wbc") || name.includes("distribution") || name.includes("rdw")) return false;
    return name.includes("rbc") || name.includes("red blood cell") || name.includes("erythrocyte");
  }

  if (param === "HCT") {
    return name.includes("hct") || name.includes("pcv") || name.includes("packed cell") || name.includes("hematocrit");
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
    return name.includes("glucose") || name.includes("sugar") || name.includes("fbs") || name.includes("rbs") || name.includes("ppbs");
  }

  if (param === "SGPT" || param === "ALT") {
    return name.includes("sgpt") || name.includes("alt") || name.includes("alanine amino");
  }

  if (param === "SGOT" || param === "AST") {
    return name.includes("sgot") || name.includes("ast") || name.includes("aspartate amino");
  }

  if (param === "BILI_TOTAL" || param === "BILT" || param === "TBIL") {
    return (name.includes("bilirubin") && name.includes("total")) || (name.includes("total") && name.includes("bilirubin")) || name.includes("bilt");
  }

  if (param === "BILI_DIRECT" || param === "BILD" || param === "DBIL") {
    return (name.includes("bilirubin") && name.includes("direct")) || (name.includes("direct") && name.includes("bilirubin")) || name.includes("bild");
  }

  if (param === "UREA" || param === "BUN") {
    return name.includes("urea") && !name.includes("uric");
  }

  if (param === "CREAT" || param === "CREA") {
    return name.includes("creatinine") || name.includes("serum creat");
  }

  if (param === "URIC" || param === "UA") {
    return name.includes("uric acid") || name.includes("serum uric") || name.includes("urate");
  }

  if (param === "CHOL" || param === "TCHOL") {
    if (name.includes("hdl") || name.includes("ldl") || name.includes("vldl")) return false;
    return name.includes("cholesterol") || name.includes("total chol");
  }

  if (param === "ALP") {
    return name.includes("alkaline phosphatase") || name.includes("alp") || name.includes("alk phos");
  }

  if (param === "AMY") {
    return name.includes("amylase") || name.includes("serum amylase");
  }

  if (param === "CAL") {
    return name.includes("calcium") || name.includes("serum calcium");
  }

  if (param === "HDLDI" || param === "HDL" || param === "HDL-C") {
    return name.includes("hdl") || name.includes("high density");
  }

  if (param === "LDLDI" || param === "LDL" || param === "LDL-C") {
    return name.includes("ldl") || name.includes("low density");
  }

  if (param === "TRIG" || param === "TG") {
    return name.includes("triglyceride") || name.includes("trig");
  }

  if (param === "TP" || param === "PROT") {
    return (name.includes("total") && name.includes("protein")) || name.includes("serum protein");
  }

  if (param === "ALB") {
    return name.includes("albumin") || name.includes("serum albumin");
  }

  if (param === "GLOB") {
    return name.includes("globulin") || name.includes("serum globulin");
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

  return name.includes(param.toLowerCase());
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
