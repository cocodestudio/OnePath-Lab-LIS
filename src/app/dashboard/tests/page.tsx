"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import Search from "@icons-d2/react/icons/magnifier-linear";
import Plus from "@icons-d2/react/icons/add-linear";
import Edit2 from "@icons-d2/react/icons/pen-2-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import ChevronUp from "@icons-d2/react/icons/alt-arrow-up-linear";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import Sliders from "@icons-d2/react/icons/tuning-2-linear";
import Check from "@icons-d2/react/icons/check-linear";
import GripVertical from "@icons-d2/react/icons/grip-vertical-linear";
import Calendar from "@icons-d2/react/icons/calendar-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import CornerDownRight from "@icons-d2/react/vadivam/icons/corner-down-right";
import Eye from "@icons-d2/react/icons/eye-linear";
import X from "@icons-d2/react/icons/close-linear";
import MoreVertical from "@icons-d2/react/icons/menu-dots-vertical-linear";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { fetchFromLaravel, getCleanLetterheadUrl, clearApiCache, getStoredUser } from "@/lib/api-client";
import { getCachedPickerTestsSync, fetchFullTestsFast } from "@/lib/test-catalog-cache";
import { TestPriceExcelActions } from "@/components/test-price-excel-actions";
import { isReadOnlyUser } from "@/lib/rbac-modules";
import { TipTapEditor } from "@/components/tiptap-editor";
import { PrintPreviewDialog } from "@/components/print-preview-dialog";
import { ExistingParameterPickerModal } from "@/components/existing-parameter-picker-modal";
import type { ReportSheetData, ReportTest } from "@/components/report-sheet";
import { normalizeReportSettings } from "@/lib/report-settings";
import { sanitizeHtml } from "@/lib/sanitize";
import { isParamFormulaCalculated, isTestAutoCalculationEnabled } from "@/lib/clinical-formulas/formula-engine";
import {
  isGenuineCustomEditorTest,
  isStandardAnalyteTest,
  getCustomEditorInitialTemplate,
  getSampleCulturePreviewValue,
  DEFAULT_CULTURE_TEMPLATE,
  DEFAULT_WIDAL_TEMPLATE,
  DEFAULT_BIOPSY_TEMPLATE
} from "@/lib/clinical-test-helper";
import { getClinicalInterpretation } from "@/lib/clinical-interpretations";

// Clinical Categorized Predefined Units
const CATEGORIZED_UNITS: Record<string, string[]> = {
  "Hematology": ["g/dL", "cells/cumm", "/cumm", "10^3/µL", "10^6/µL", "mill/µL", "fl", "pg", "%", "mm/hr", "Seconds", "Ratio", "INR"],
  "Biochemistry": ["mg/dL", "g/dL", "U/L", "IU/L", "mmol/L", "µmol/L", "mEq/L", "ng/mL", "µg/dL", "mg/24h", "mL/min", "g/24h"],
  "Immunology & Hormones": ["µIU/mL", "mIU/mL", "pmol/L", "nmol/L", "ng/dL", "pg/mL", "copies/mL", "Index", "S/CO", "AU/mL", "BAU/mL"],
  "Urine & Microscopy": ["/HPF", "/LPF", "Epithelial Cells/HPF", "Pus Cells/HPF", "RBCs/HPF", "Casts/LPF", "Crystals/HPF"],
  "General / Others": ["%", "Ratio", "Index", "Sec", "Min", "Hours", "mg/L", "µg/mL", "Negative/Positive"]
};

// Predefined Inbuilt Laboratory Methods
const INBUILT_METHODS = [
  "Automated Cell Counter (Impedance & Flow Cytometry)",
  "Cyanmethemoglobin Photometric Method",
  "Enzymatic Colorimetric (GOD-POD)",
  "Hexokinase Enzymatic Method",
  "Chemiluminescence Immunoassay (CLIA)",
  "Enzyme-Linked Immunosorbent Assay (ELISA)",
  "High Performance Liquid Chromatography (HPLC)",
  "Ion Selective Electrode (ISE)",
  "Real-Time Reverse Transcription PCR (RT-PCR)",
  "Jaffe's Kinetic Method (Without Deproteinization)",
  "IFCC with Pyridoxal-5-Phosphate",
  "Westergren Modified Method (ESR)",
  "Latex Enhanced Immunoturbidimetry",
  "Reflectance Photometry / Dry Chemistry Strip",
  "Brightfield Optical Microscopy (40x/100x)",
  "Immunochromatographic Rapid Card Assay",
  "Turbidimetric Immunoassay",
  "Atomic Absorption Spectrophotometry",
  "Capillary Zone Electrophoresis",
  "Fluorescence Polarization Immunoassay (FPIA)"
];

// Qualitative Custom Options Templates
const QUICK_OPTION_PRESETS: { title: string; desc: string; options: string[] }[] = [
  {
    title: "Positive / Negative",
    desc: "Standard screening tests (VDRL, Dengue NS1, Malaria, Widal)",
    options: ["Negative", "Positive", "Equivocal / Borderline"]
  },
  {
    title: "Reactive / Non-Reactive",
    desc: "Viral serology & immunology (HIV, HBsAg, HCV, Syphilis)",
    options: ["Non-Reactive", "Reactive", "Weakly Reactive"]
  },
  {
    title: "Present / Absent",
    desc: "Microscopic findings, urine crystals, casts & parasites",
    options: ["Absent", "Present", "Few", "Moderate", "Plenty"]
  },
  {
    title: "Normal / Abnormal",
    desc: "Clinical cytology, histology & functional examinations",
    options: ["Normal", "Abnormal", "Indeterminate"]
  },
  {
    title: "Urine Transparency / Clarity",
    desc: "Physical examination of fluid samples",
    options: ["Clear", "Slightly Hazy", "Hazy", "Turbid", "Flocculent"]
  },
  {
    title: "Semi-Quantitative (Trace to 4+)",
    desc: "Urine protein, sugar, acetone & ketones",
    options: ["Negative", "Trace", "1+ (30 mg/dL)", "2+ (100 mg/dL)", "3+ (300 mg/dL)", "4+ (1000 mg/dL)"]
  },
  {
    title: "Urine / Fluid Appearance",
    desc: "Colorimetric physical observations",
    options: ["Pale Yellow", "Straw / Normal", "Dark Yellow", "Amber", "Reddish / Bloody", "Cloudy White"]
  },
  {
    title: "Sample Adequacy",
    desc: "Biopsy, pap smear & specimen triage",
    options: ["Satisfactory for evaluation", "Unsatisfactory / Inadequate cellularity", "Limited by drying artifact"]
  }
];

function getPaginationRange(current: number, total: number): (number | string)[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, "...", total];
  }
  if (current >= total - 3) {
    return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, "...", current - 1, current, current + 1, "...", total];
}

export interface AgeRangeBand {
  id: string;
  stageName: string;
  minAge: number;
  maxAge: number;
  ageUnit: "days" | "months" | "years";
  gender: "BOTH" | "MALE" | "FEMALE";
  rangeType: "numeric" | "text";
  refMin?: number | string;
  refMax?: number | string;
  textRange?: string;
}

export interface Test {
  id: string;
  name: string;
  testCode?: string;
  category: string;
  fieldType: string;
  customLayout?: string;
  custom_layout?: string;
  type: string;
  price: number;
  interpretation?: string;
  comment?: string;
  notes?: string;
  method?: string;
  unit: string | null;
  genderRefType: string;
  rangeType?: "numeric" | "text";
  textRefRange?: string;
  refRangeMin: number | null;
  refRangeMax: number | null;
  refRangeMinMale: number | null;
  refRangeMaxMale: number | null;
  refRangeMinFemale: number | null;
  refRangeMaxFemale: number | null;
  refRangeMinChild?: number | null;
  refRangeMaxChild?: number | null;
  refRangeMinNewborn?: number | null;
  refRangeMaxNewborn?: number | null;
  ageRanges?: AgeRangeBand[];
  valueType?: string;
  customOptions?: string;
  subTests?: Test[];
  sort_order?: number | null;
  sortOrder?: number | null;
  is_hidden?: boolean | null;
  isHidden?: boolean | null;
  auto_calculation_enabled?: boolean | null;
  autoCalculationEnabled?: boolean | null;
  exclude_from_reporting?: boolean | null;
  excludeFromReporting?: boolean | null;
  is_json_override?: boolean | null;
  isJsonOverride?: boolean | null;
  [key: string]: any;
}

export interface SubTestState {
  id?: string;
  name: string;
  method?: string;
  unit: string;
  genderRefType: string;
  rangeType: "numeric" | "text";
  textRefRange: string;
  refRangeMin: string;
  refRangeMax: string;
  refRangeMinMale: string;
  refRangeMaxMale: string;
  refRangeMinFemale: string;
  refRangeMaxFemale: string;
  refRangeMinChild: string;
  refRangeMaxChild: string;
  refRangeMinNewborn: string;
  refRangeMaxNewborn: string;
  ageRanges?: AgeRangeBand[];
  fieldType?: string;
  valueType?: string;
  customOptions?: string[];
  subTests?: SubTestState[];
}

export default function TestMasterPage() {
  const toast = useToast();
  const [tests, setTests] = useState<Test[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [loading, setLoading] = useState<boolean>(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<Test | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Test | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [isReadOnly, setIsReadOnly] = useState(false);

  // Main Test Form State
  const [name, setName] = useState("");
  const [testCode, setTestCode] = useState("");
  const [category, setCategory] = useState("Hematology");
  const [customCategory, setCustomCategory] = useState("");
  const [type, setType] = useState("Pathology");
  const [price, setPrice] = useState("");
  const [autoCalculationEnabled, setAutoCalculationEnabled] = useState(true);
  const [excludeFromReporting, setExcludeFromReporting] = useState(false);
  const [reportFormat, setReportFormat] = useState<"standard" | "custom_editor">("standard");
  const [customLayout, setCustomLayout] = useState("");
  const [interpretation, setInterpretation] = useState("");
  const [comment, setComment] = useState("");
  const [notes, setNotes] = useState("");
  const tiptapLayoutRef = useRef<any>(null);
  const tiptapInterpRef = useRef<any>(null);
  const latestLayoutRef = useRef<string>("");
  const latestInterpretationRef = useRef<string>("");

  // Helper to determine if an HTML string has real clinical content (not just empty tags like <p></p> or <p><br></p>)
  const isMeaningfulContent = (html?: string | null): boolean => {
    if (!html || typeof html !== "string") return false;
    const stripped = html.replace(/<[^>]*>/g, "").trim();
    if (stripped.length > 0) return true;
    if (html.includes("<table") || html.includes("<img") || html.includes("<tr") || html.includes("<td") || html.includes("<th")) return true;
    return false;
  };

  const pickBestHtml = (...candidates: (string | null | undefined)[]): string => {
    for (const c of candidates) {
      if (isMeaningfulContent(c)) return c!.trim();
    }
    for (const c of candidates) {
      if (typeof c === "string" && c.trim().length > 0 && c !== "<p></p>" && c !== "<p><br></p>" && c !== "<p><br/></p>") {
        return c.trim();
      }
    }
    return "";
  };

  // Crash-proof helper to safely read TipTap HTML without ProseMirror "null (reading 'cached')" crashes
  const getSafeEditorHtml = (ref: React.RefObject<any> | any): string | null => {
    try {
      if (ref?.current && !ref.current.isDestroyed && typeof ref.current.getHTML === "function") {
        const html = ref.current.getHTML();
        if (typeof html === "string" && isMeaningfulContent(html)) return html;
      }
    } catch (err) {
      console.warn("getSafeEditorHtml caught error:", err);
    }
    return null;
  };

  const [subTests, setSubTests] = useState<SubTestState[]>([]);

  // Drag and drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Modals
  const [layoutModalOpen, setLayoutModalOpen] = useState(false);
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [generatingAiInterpretation, setGeneratingAiInterpretation] = useState(false);
  const [activeNotesTab, setActiveNotesTab] = useState<"INTERPRETATION" | "COMMENT" | "NOTES">("INTERPRETATION");

  // Custom Options Modal State (Horizontal Landscape)
  const [customOptionsModalOpen, setCustomOptionsModalOpen] = useState(false);
  const [activeCustomOptionsLocation, setActiveCustomOptionsLocation] = useState<{ parentIdx: number; subIdx?: number } | null>(null);
  const [tempCustomOptions, setTempCustomOptions] = useState<string[]>([]);
  const [newOptionInput, setNewOptionInput] = useState("");

  // Age Ranges Modal State (Horizontal Landscape)
  const [ageRangeModalOpen, setAgeRangeModalOpen] = useState(false);
  const [activeAgeRangeLocation, setActiveAgeRangeLocation] = useState<{ parentIdx: number; subIdx?: number } | null>(null);
  const [tempAgeRanges, setTempAgeRanges] = useState<AgeRangeBand[]>([]);

  // Existing / Preloaded Parameter Picker State
  const [existingParamPickerOpen, setExistingParamPickerOpen] = useState(false);
  const [existingParamTargetParentIdx, setExistingParamTargetParentIdx] = useState<number | null>(null);

  // Unit Search Popover / Dropdown State
  const [activeUnitDropdownId, setActiveUnitDropdownId] = useState<string | null>(null);

  // Method Search / Dropdown State
  const [activeMethodDropdownId, setActiveMethodDropdownId] = useState<string | null>(null);
  const [customMethods, setCustomMethods] = useState<string[]>([]);
  const [newMethodInput, setNewMethodInput] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const subtestsEndRef = useRef<HTMLDivElement>(null);

  // Sample Report Preview State
  const [labProfile, setLabProfile] = useState<any>(null);
  const [sampleReportData, setSampleReportData] = useState<ReportSheetData | null>(null);
  const [samplePreviewOpen, setSamplePreviewOpen] = useState(false);
  const [activePreviewTest, setActivePreviewTest] = useState<Test | null>(null);

  // Standard + Extended Diagnostic Departments supported in LIS Catalog
  const PATHOLOGY_DEPARTMENTS = [
    "Hematology",
    "Biochemistry",
    "Clinical Pathology",
    "Serology & Immunology",
    "Microbiology",
    "Histopathology",
    "Cytology",
    "Histopathology & Cytology",
    "Endocrinology",
    "Endocrinology & Hormones",
    "Molecular Biology",
    "Laboratory / Pathology",
    "Oncology Investigation",
    "Radiology / Imaging",
    "Endoscopy / Gastroenterology",
    "ENT Investigation",
    "Ophthalmology Investigation",
    "Neurology Investigation",
    "Pulmonology Investigation",
    "Pulmonology / Bronchoscopy",
    "Diagnostics - Other",
    "Investigation - Other",
  ];

  const dynamicCategories = useMemo(() => {
    return Array.from(
      new Set(
        tests
          .map((t) => t.category?.trim())
          .filter((cat): cat is string => Boolean(cat))
      )
    );
  }, [tests]);

  const standardCategories = useMemo(() => {
    const combined = new Set([...dynamicCategories, ...PATHOLOGY_DEPARTMENTS]);
    return Array.from(combined);
  }, [dynamicCategories]);

  // Combined Inbuilt + Custom + Discovered Methods
  const allMethods = useMemo(() => {
    const set = new Set<string>();
    INBUILT_METHODS.forEach((m) => set.add(m));
    customMethods.forEach((m) => set.add(m));
    tests.forEach((t) => {
      if (t.method?.trim()) set.add(t.method.trim());
      t.subTests?.forEach((s) => {
        if (s.method?.trim()) set.add(s.method.trim());
        s.subTests?.forEach((ss) => {
          if (ss.method?.trim()) set.add(ss.method.trim());
        });
      });
    });
    return Array.from(set);
  }, [customMethods, tests]);

  const handleAddCustomMethod = (methodName: string, selectForLocation?: { parentIdx: number; subIdx?: number }) => {
    const trimmed = methodName.trim();
    if (!trimmed) {
      toast.error("Method Name Required", "Please enter a valid laboratory method name.");
      return;
    }
    const updated = Array.from(new Set([...customMethods, trimmed]));
    setCustomMethods(updated);
    try {
      localStorage.setItem("lis_custom_methods", JSON.stringify(updated));
    } catch {}

    if (selectForLocation) {
      if (selectForLocation.subIdx !== undefined) {
        handleNestedSubTestChange(selectForLocation.parentIdx, selectForLocation.subIdx, "method", trimmed);
      } else {
        handleSubTestChange(selectForLocation.parentIdx, "method", trimmed);
      }
    }
    setNewMethodInput("");
    toast.success("Method Added", `"${trimmed}" added and applied!`);
  };

  useEffect(() => {
    setIsReadOnly(isReadOnlyUser(getStoredUser()));
    const onUserUpdated = () => setIsReadOnly(isReadOnlyUser(getStoredUser()));
    window.addEventListener("user-updated", onUserUpdated);

    // 1. Instant cache load on client mount (0ms)
    try {
      const cached = getCachedPickerTestsSync();
      if (cached.length > 0) {
        setTests(cached);
        setLoading(false);
      }
    } catch {}

    try {
      const savedMethods = localStorage.getItem("lis_custom_methods");
      if (savedMethods) {
        const parsed = JSON.parse(savedMethods);
        if (Array.isArray(parsed)) setCustomMethods(parsed);
      }
    } catch {}

    // 2. Silent revalidation from server in background (no Ctrl+F5 needed)
    fetchTests(false); 

    // Throttled (>= 60s) automatic revalidation on tab focus to reflect Admin department assignments/updates
    let lastAutoRevalidateAt = Date.now();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && Date.now() - lastAutoRevalidateAt >= 60_000) {
        lastAutoRevalidateAt = Date.now();
        fetchTests(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    fetchFromLaravel("/lab")
      .then(data => setLabProfile(data))
      .catch(() => {});

    return () => {
      window.removeEventListener("user-updated", onUserUpdated);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const fetchTests = async (forceRefresh?: boolean | any) => {
    const isForce = forceRefresh === true;
    try {
      if (isForce && tests.length === 0) {
        setLoading(true);
      }
      const testList = await fetchFullTestsFast({ force: isForce, timeoutMs: 30000 });

      if (Array.isArray(testList) && testList.length > 0) {
        setTests(testList);
        return testList;
      } else if (Array.isArray(testList) && testList.length === 0) {
        setTests([]);
        return [];
      }
    } catch (err) {
      console.error("Failed to fetch tests:", err);
      // Graceful fallback to cached tests if network had a glitch
      try {
        const cached = getCachedPickerTestsSync();
        if (cached.length > 0) {
          setTests(cached);
          return cached;
        }
      } catch {}
    } finally {
      setLoading(false);
    }
    return null;
  };

  const handleOpenSampleReport = (test: Test) => {
    setActivePreviewTest(test);
    const currentLab = labProfile;
    let cachedSettings: any = null;
    let cachedLetterhead: string | null = null;
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("lis_cached_report_settings");
        if (raw) cachedSettings = JSON.parse(raw);
        cachedLetterhead = localStorage.getItem("lis_cached_letterhead");
      } catch {}
    }

    const results: ReportTest[] = [];

    const isCulturePanel =
      (test.name || "").toLowerCase().includes("culture") &&
      Boolean(test.subTests?.length || (test as any).sub_tests?.length);
    let sampleCultureIdx = 0;

    // Helper to generate typical physiological sample value
    const generateSampleValue = (item: any): { value: string; isAbnormal: boolean } => {
      if (isCulturePanel) {
        const sampleCultureVal = getSampleCulturePreviewValue(item.name || "", sampleCultureIdx++);
        if (sampleCultureVal !== null) {
          return { value: sampleCultureVal, isAbnormal: false };
        }
      }
      const name = (item.name || "").toLowerCase();

      // Realistic values for standard CBC & haematology parameters matching doctor LIS reports
      if (/hemoglobin|haemoglobin/i.test(name)) return { value: "12.9", isAbnormal: false };
      if (/total leukocyte|tlc|total wbc/i.test(name)) return { value: "8,300", isAbnormal: false };
      if (/neutrophil/i.test(name) && !/absolute/i.test(name)) return { value: "57", isAbnormal: false };
      if (/lymphocyte/i.test(name) && !/absolute/i.test(name)) return { value: "36", isAbnormal: false };
      if (/eosinophil/i.test(name) && !/absolute/i.test(name)) return { value: "03", isAbnormal: false };
      if (/monocyte/i.test(name) && !/absolute/i.test(name)) return { value: "04", isAbnormal: false };
      if (/basophil/i.test(name) && !/absolute/i.test(name)) return { value: "00", isAbnormal: false };
      if (/platelet count/i.test(name)) return { value: "1.74", isAbnormal: false };
      if (/total rbc/i.test(name)) return { value: "5.19", isAbnormal: false };
      if (/hematocrit|hct|pcv/i.test(name)) return { value: "46.6", isAbnormal: false };
      if (/\bmcv\b|mean corpuscular volume/i.test(name)) return { value: "89.8", isAbnormal: false };
      if (/\bmch\b|mean cell haemoglobin$/i.test(name)) return { value: "24.9", isAbnormal: true }; // Low flag L
      if (/\bmchc\b|mean cell haemoglobin con/i.test(name)) return { value: "27.7", isAbnormal: true }; // Low flag L
      if (/rdw|r\.d\.w/i.test(name)) return { value: "12.7", isAbnormal: false };
      if (/\bmpv\b|mean platelet volume/i.test(name)) return { value: "12.5", isAbnormal: true }; // High flag H
      if (/absolute neutrophil|anc/i.test(name)) return { value: "4.73", isAbnormal: false };
      if (/absolute lymphocyte|alc/i.test(name)) return { value: "2.99", isAbnormal: false };
      if (/absolute eosinophil|aec/i.test(name)) return { value: "0.25", isAbnormal: false };
      if (/absolute monocyte|amc/i.test(name)) return { value: "0.33", isAbnormal: false };
      if (/neutrophil lymphocyte ratio|nlr/i.test(name)) return { value: "1.58", isAbnormal: false };
      if (/esr|erythrocyte sedimentation/i.test(name)) return { value: "12", isAbnormal: false };

      if (item.valueType === "Select" || item.rangeType === "CUSTOM_OPTIONS" || item.rangeType === "custom_options") {
        let opts: string[] = [];
        if (Array.isArray(item.customOptions)) opts = item.customOptions;
        else if (typeof item.customOptions === "string") {
          try { opts = JSON.parse(item.customOptions); } catch { opts = []; }
        }
        if (opts.length > 0) {
          const normalOpt = opts.find(o => /normal|negative|non-reactive|nil|clear|absent/i.test(o)) || opts[0];
          return { value: normalOpt, isAbnormal: false };
        }
        return { value: "Negative / Normal", isAbnormal: false };
      }

      if (!isStandardAnalyteTest(item.name || "") && isGenuineCustomEditorTest(item)) {
        return { 
          value: item.interpretation || "<p>Clinical and microscopic evaluation within normal reference limits.</p>", 
          isAbnormal: false 
        };
      }

      const minVal = item.refRangeMinMale ?? item.refRangeMin ?? item.ref_range_min_male ?? item.ref_range_min;
      const maxVal = item.refRangeMaxMale ?? item.refRangeMax ?? item.ref_range_max_male ?? item.ref_range_max;

      const min = minVal != null ? Number(minVal) : null;
      const max = maxVal != null ? Number(maxVal) : null;

      if (min !== null && max !== null && max > min) {
        const mid = (min + max) / 2;
        const formatted = max < 10 ? mid.toFixed(2) : (max < 100 ? mid.toFixed(1) : Math.round(mid).toString());
        return { value: formatted, isAbnormal: false };
      } else if (max !== null && max > 0) {
        const val = max * 0.7;
        const formatted = max < 10 ? val.toFixed(2) : (max < 100 ? val.toFixed(1) : Math.round(val).toString());
        return { value: formatted, isAbnormal: false };
      } else if (min !== null && min > 0) {
        const val = min * 1.3;
        const formatted = min < 10 ? val.toFixed(2) : (min < 100 ? val.toFixed(1) : Math.round(val).toString());
        return { value: formatted, isAbnormal: false };
      }

      if (item.textRefRange || item.text_ref_range) {
        return { value: "Normal / Negative", isAbnormal: false };
      }

      return { value: "Normal", isAbnormal: false };
    };

    const subTestList = test.subTests || (test as any).sub_tests;
    const hasSub = subTestList && subTestList.length > 0;

    if (hasSub) {
      subTestList.forEach((sub: any) => {
        const nestedList = sub.subTests || sub.sub_tests;
        const hasNested = nestedList && nestedList.length > 0;
        if (hasNested) {
          nestedList.forEach((nested: any) => {
            const { value, isAbnormal } = generateSampleValue(nested);
            const isSubHidden = Boolean(sub.isHidden ?? sub.is_hidden);
            const isNestedHidden = Boolean(nested.isHidden ?? nested.is_hidden ?? isSubHidden);
            results.push({
              id: `res-${nested.id || nested.testCode || nested.test_code || Math.random()}`,
              resultValue: value,
              isAbnormal,
              test: {
                ...nested,
                id: nested.id,
                name: nested.name,
                isHidden: isNestedHidden,
                is_hidden: isNestedHidden,
                sort_order: nested.sort_order ?? nested.sortOrder ?? 0,
                sortOrder: nested.sort_order ?? nested.sortOrder ?? 0,
                unit: nested.unit || "",
                category: test.category || sub.category || nested.category,
                parent: {
                  id: sub.id || sub.testCode || sub.test_code,
                  name: sub.name,
                  method: sub.method,
                  interpretation: sub.interpretation,
                  comment: sub.comment,
                  notes: sub.notes,
                  isHidden: isSubHidden,
                  is_hidden: isSubHidden,
                  sort_order: sub.sort_order ?? sub.sortOrder ?? 0,
                  sortOrder: sub.sort_order ?? sub.sortOrder ?? 0,
                  parent: {
                    id: test.id || test.testCode || (test as any).test_code,
                    name: test.name,
                    method: test.method,
                    interpretation: test.interpretation,
                    comment: test.comment,
                    notes: test.notes,
                    isHidden: Boolean(test.isHidden ?? (test as any).is_hidden),
                    is_hidden: Boolean(test.isHidden ?? (test as any).is_hidden),
                  }
                }
              } as any
            });
          });
        } else {
          const { value, isAbnormal } = generateSampleValue(sub);
          const isSubHidden = Boolean(sub.isHidden ?? sub.is_hidden);
          results.push({
            id: `res-${sub.id || sub.testCode || sub.test_code || Math.random()}`,
            resultValue: value,
            isAbnormal,
            test: {
              ...sub,
              id: sub.id,
              name: sub.name,
              isHidden: isSubHidden,
              is_hidden: isSubHidden,
              sort_order: sub.sort_order ?? sub.sortOrder ?? 0,
              sortOrder: sub.sort_order ?? sub.sortOrder ?? 0,
              unit: sub.unit || "",
              category: test.category || sub.category,
              parent: {
                id: test.id || test.testCode || (test as any).test_code,
                name: test.name,
                method: test.method,
                interpretation: test.interpretation,
                comment: test.comment,
                notes: test.notes,
                isHidden: Boolean(test.isHidden ?? (test as any).is_hidden),
                is_hidden: Boolean(test.isHidden ?? (test as any).is_hidden),
              }
            } as any
          });
        }
      });
    } else {
      const { value, isAbnormal } = generateSampleValue(test);
      const isTestHidden = Boolean(test.isHidden ?? (test as any).is_hidden);
      results.push({
        id: `res-${test.id || test.testCode || (test as any).test_code || Math.random()}`,
        resultValue: (!isStandardAnalyteTest(test.name || "") && isGenuineCustomEditorTest(test))
          ? (test.customLayout || test.custom_layout || getCustomEditorInitialTemplate(test) || test.interpretation || value)
          : value,
        isAbnormal,
        test: {
          ...test,
          id: test.id,
          name: test.name,
          isHidden: isTestHidden,
          is_hidden: isTestHidden,
          sort_order: test.sort_order ?? (test as any).sortOrder ?? 0,
          sortOrder: test.sort_order ?? (test as any).sortOrder ?? 0,
          unit: test.unit || "",
          category: test.category,
          parent: undefined
        } as any
      });
    }

    const buildSampleReport = (labData: any): ReportSheetData => {
      const rawSettings = labData?.reportSettings || labData?.report_settings || cachedSettings;
      const normalizedSettings = normalizeReportSettings(rawSettings);

      const rawBg = labData?.printBgImage || labData?.print_bg_image || cachedLetterhead;
      const cleanBg = getCleanLetterheadUrl(rawBg);

      const headerH = labData?.printHeaderHeight ?? labData?.print_header_height ?? (cleanBg ? 185 : 40);
      const footerH = labData?.printFooterHeight ?? labData?.print_footer_height ?? (cleanBg ? 95 : 40);
      const marginL = labData?.printMarginLeft ?? labData?.print_margin_left ?? (cleanBg ? 32 : 40);
      const marginR = labData?.printMarginRight ?? labData?.print_margin_right ?? (cleanBg ? 32 : 40);
      const withLetterhead = Boolean(
        labData?.printWithLetterhead ?? labData?.print_with_letterhead ?? Boolean(cleanBg)
      );

      return {
        id: `sample-${test.id}`,
        testId: test.id,
        mainTestId: test.id,
        customId: `SAMPLE-${test.testCode || "TEST"}`,
        status: "COMPLETED",
        createdAt: new Date().toISOString(),
        patient: {
          name: "Rahul Sharma (Sample Patient)",
          age: 32,
          gender: "MALE",
          phone: "+91 98765 43210",
          refDoctor: "Dr. A. K. Verma, MD (Consultant Physician)",
          customId: "PID-2026-9081",
          address: "Civil Lines, New Delhi"
        },
        lab: {
          name: labData?.name || "OnePath Diagnostic Reference Laboratory",
          email: labData?.email || "info@onepathlab.com",
          address: labData?.address || "Medical Enclave, Main Road, New Delhi",
          phone: labData?.phone || "+91 98123 45678",
          city: labData?.city || "New Delhi",
          state: labData?.state || "Delhi",
          pincode: labData?.pincode || "110001",
          logoUrl: labData?.logoUrl || labData?.logo_url || "/onepath-logo.png",
          printBgImage: cleanBg,
          printHeaderHeight: headerH,
          printFooterHeight: footerH,
          printMarginLeft: marginL,
          printMarginRight: marginR,
          printWithLetterhead: withLetterhead,
          report_settings: normalizedSettings,
          reportSettings: normalizedSettings,
          default_designation: labData?.default_designation || labData?.defaultDesignation || normalizedSettings.defaultDesignation || "Blank",
        } as any,
        printedInterpretations: JSON.stringify([test.id, test.testCode || "", "ALL"]),
        testNotes: {
          [test.id]: {
            notes: test.notes || "",
            remarks: test.comment || "",
          }
        },
        results,
      };
    };

    // Open instantly with currentLab or cached data (no lag on slow network)
    setSampleReportData(buildSampleReport(currentLab));
    setSamplePreviewOpen(true);

    // Refresh lab in background if needed
    fetchFromLaravel("/lab")
      .then(fresh => {
        if (fresh) {
          setLabProfile(fresh);
          setSampleReportData(buildSampleReport(fresh));
        }
      })
      .catch(() => {});
  };

  const handleOpenAddDialog = () => {
    setSaving(false);
    setEditingTest(null);
    setName("");
    setTestCode("TEST-" + Math.floor(1000 + Math.random() * 9000));
    setCategory(standardCategories[0] || "Hematology");
    setCustomCategory("");
    setType("Pathology");
    setPrice("");
    setAutoCalculationEnabled(true);
    setExcludeFromReporting(false);
    setReportFormat("standard");
    setCustomLayout("");
    latestLayoutRef.current = "";
    setInterpretation("");
    latestInterpretationRef.current = "";
    setComment("");
    setNotes("");
    setSubTests([{
      name: "",
      method: "",
      unit: "",
      genderRefType: "BOTH",
      rangeType: "numeric",
      textRefRange: "",
      refRangeMin: "",
      refRangeMax: "",
      refRangeMinMale: "",
      refRangeMaxMale: "",
      refRangeMinFemale: "",
      refRangeMaxFemale: "",
      refRangeMinChild: "",
      refRangeMaxChild: "",
      refRangeMinNewborn: "",
      refRangeMaxNewborn: "",
      ageRanges: [],
      fieldType: "Single Field",
      valueType: "Numeric",
      customOptions: [],
      subTests: []
    }]);
    setError(null);
    setDialogOpen(true);
  };

  const safeParseCustomOptions = (raw: any): string[] => {
    if (Array.isArray(raw)) {
      return raw.map((v) => String(v ?? "").trim()).filter(Boolean);
    }
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((v) => String(v ?? "").trim()).filter(Boolean);
        }
      } catch {
        // Fallback cleanly for comma-separated legacy custom option strings
        return trimmed.split(",").map((s) => s.trim()).filter(Boolean);
      }
    }
    return [];
  };

  const safeParseAgeRanges = (raw: any): AgeRangeBand[] => {
    if (Array.isArray(raw)) return raw;
    if (typeof raw === "string" && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const handleOpenEditDialog = (initialTest: Test) => {
    const populateAndOpen = (test: Test) => {
      try {
        setSaving(false);
        setEditingTest(test);
        setName(test.name || "");
        setTestCode(test.testCode || (test as any).test_code || "");

        const rawCat = String(test.category || "General").trim();
        const matchedCat = standardCategories.find(
          (c) => c.toLowerCase() === rawCat.toLowerCase()
        );
        setCategory(matchedCat ? matchedCat : "Other");
        setCustomCategory(matchedCat ? "" : rawCat);
        setType(test.type || "Pathology");
        setPrice(test.price !== undefined && test.price !== null ? String(test.price) : "");
        setAutoCalculationEnabled(isTestAutoCalculationEnabled(test as any));
        setExcludeFromReporting(Boolean(test.excludeFromReporting ?? (test as any).exclude_from_reporting));

        // 1. Separate customLayout for the result table
        const initialLayout = test.customLayout || test.custom_layout || getCustomEditorInitialTemplate(test) || "";
        setCustomLayout(initialLayout);
        latestLayoutRef.current = initialLayout;

        // 2. Separate clean medical clinical interpretation (never the table!)
        const rawInterp = test.interpretation ?? (test as any).interpretation ?? "";
        const cleanInterp = isMeaningfulContent(rawInterp)
          ? (getClinicalInterpretation(test.name, rawInterp, test.category) || rawInterp)
          : (getClinicalInterpretation(test.name, "", test.category) || "");
        setInterpretation(cleanInterp);
        latestInterpretationRef.current = cleanInterp;

        setComment(test.comment || "");
        setNotes(test.notes || "");

        const isCustom = test.fieldType === "Custom Editor" ||
          (test as any).field_type === "Custom Editor" ||
          Boolean(test.customLayout && test.customLayout.trim().length > 0 && test.customLayout !== "<p></p>") ||
          Boolean((test as any).custom_layout && (test as any).custom_layout.trim().length > 0 && (test as any).custom_layout !== "<p></p>") ||
          isGenuineCustomEditorTest(test);

        setReportFormat(isCustom ? "custom_editor" : "standard");

        const rawSubs = Array.isArray(test.subTests)
          ? test.subTests
          : (Array.isArray((test as any).sub_tests) ? (test as any).sub_tests : []);

        if (isCustom) {
          setSubTests([]);
        } else if (rawSubs.length > 0) {
          setSubTests(rawSubs.filter(Boolean).map((sub: any) => {
            const rawNested = Array.isArray(sub.subTests)
              ? sub.subTests
              : (Array.isArray(sub.sub_tests) ? sub.sub_tests : []);
            return {
              id: sub.id,
              name: sub.name || "",
              method: sub.method || "",
              unit: sub.unit || "",
              genderRefType: sub.genderRefType || sub.gender_ref_type || "BOTH",
              rangeType: ((sub.rangeType || sub.range_type || "numeric") as "numeric" | "text"),
              textRefRange: sub.textRefRange ?? sub.text_ref_range ?? "",
              refRangeMin: sub.refRangeMin?.toString() ?? sub.ref_range_min?.toString() ?? "",
              refRangeMax: sub.refRangeMax?.toString() ?? sub.ref_range_max?.toString() ?? "",
              refRangeMinMale: sub.refRangeMinMale?.toString() ?? sub.ref_range_min_male?.toString() ?? "",
              refRangeMaxMale: sub.refRangeMaxMale?.toString() ?? sub.ref_range_max_male?.toString() ?? "",
              refRangeMinFemale: sub.refRangeMinFemale?.toString() ?? sub.ref_range_min_female?.toString() ?? "",
              refRangeMaxFemale: sub.refRangeMaxFemale?.toString() ?? sub.ref_range_max_female?.toString() ?? "",
              refRangeMinChild: sub.refRangeMinChild?.toString() ?? sub.ref_range_min_child?.toString() ?? "",
              refRangeMaxChild: sub.refRangeMaxChild?.toString() ?? sub.ref_range_max_child?.toString() ?? "",
              refRangeMinNewborn: sub.refRangeMinNewborn?.toString() ?? sub.ref_range_min_newborn?.toString() ?? "",
              refRangeMaxNewborn: sub.refRangeMaxNewborn?.toString() ?? sub.ref_range_max_newborn?.toString() ?? "",
              ageRanges: safeParseAgeRanges(sub.ageRanges ?? sub.age_ranges),
              fieldType: sub.fieldType || sub.field_type || "Single Field",
              valueType: sub.valueType || sub.value_type || "Numeric",
              customOptions: safeParseCustomOptions(sub.customOptions ?? sub.custom_options),
              subTests: rawNested.filter(Boolean).map((ss: any) => ({
                id: ss.id,
                name: ss.name || "",
                method: ss.method || "",
                unit: ss.unit || "",
                genderRefType: ss.genderRefType || ss.gender_ref_type || "BOTH",
                rangeType: ((ss.rangeType || ss.range_type || "numeric") as "numeric" | "text"),
                textRefRange: ss.textRefRange ?? ss.text_ref_range ?? "",
                refRangeMin: ss.refRangeMin?.toString() ?? ss.ref_range_min?.toString() ?? "",
                refRangeMax: ss.refRangeMax?.toString() ?? ss.ref_range_max?.toString() ?? "",
                refRangeMinMale: ss.refRangeMinMale?.toString() ?? ss.ref_range_min_male?.toString() ?? "",
                refRangeMaxMale: ss.refRangeMaxMale?.toString() ?? ss.ref_range_max_male?.toString() ?? "",
                refRangeMinFemale: ss.refRangeMinFemale?.toString() ?? ss.ref_range_min_female?.toString() ?? "",
                refRangeMaxFemale: ss.refRangeMaxFemale?.toString() ?? ss.ref_range_max_female?.toString() ?? "",
                refRangeMinChild: ss.refRangeMinChild?.toString() ?? ss.ref_range_min_child?.toString() ?? "",
                refRangeMaxChild: ss.refRangeMaxChild?.toString() ?? ss.ref_range_max_child?.toString() ?? "",
                refRangeMinNewborn: ss.refRangeMinNewborn?.toString() ?? ss.ref_range_min_newborn?.toString() ?? "",
                refRangeMaxNewborn: ss.refRangeMaxNewborn?.toString() ?? ss.ref_range_max_newborn?.toString() ?? "",
                ageRanges: safeParseAgeRanges(ss.ageRanges ?? ss.age_ranges),
                fieldType: "Single Field",
                valueType: ss.valueType || ss.value_type || "Numeric",
                customOptions: safeParseCustomOptions(ss.customOptions ?? ss.custom_options),
              }))
            };
          }));
        } else {
          setSubTests([{
            name: test.name || "",
            method: test.method || "",
            unit: test.unit || "",
            genderRefType: test.genderRefType || (test as any).gender_ref_type || "BOTH",
            rangeType: ((test.rangeType || (test as any).range_type || "numeric") as "numeric" | "text"),
            textRefRange: test.textRefRange ?? (test as any).text_ref_range ?? "",
            refRangeMin: test.refRangeMin?.toString() ?? (test as any).ref_range_min?.toString() ?? "",
            refRangeMax: test.refRangeMax?.toString() ?? (test as any).ref_range_max?.toString() ?? "",
            refRangeMinMale: test.refRangeMinMale?.toString() ?? (test as any).ref_range_min_male?.toString() ?? "",
            refRangeMaxMale: test.refRangeMaxMale?.toString() ?? (test as any).ref_range_max_male?.toString() ?? "",
            refRangeMinFemale: test.refRangeMinFemale?.toString() ?? (test as any).ref_range_min_female?.toString() ?? "",
            refRangeMaxFemale: test.refRangeMaxFemale?.toString() ?? (test as any).ref_range_max_female?.toString() ?? "",
            refRangeMinChild: test.refRangeMinChild?.toString() ?? (test as any).ref_range_min_child?.toString() ?? "",
            refRangeMaxChild: test.refRangeMaxChild?.toString() ?? (test as any).ref_range_max_child?.toString() ?? "",
            refRangeMinNewborn: test.refRangeMinNewborn?.toString() ?? (test as any).ref_range_min_newborn?.toString() ?? "",
            refRangeMaxNewborn: test.refRangeMaxNewborn?.toString() ?? (test as any).ref_range_max_newborn?.toString() ?? "",
            ageRanges: safeParseAgeRanges(test.ageRanges ?? (test as any).age_ranges),
            fieldType: "Single Field",
            valueType: test.valueType || (test as any).value_type || "Numeric",
            customOptions: safeParseCustomOptions(test.customOptions ?? (test as any).custom_options),
            subTests: []
          }]);
        }

        setError(null);
        setDialogOpen(true);
      } catch (err) {
        console.error("Failed to open edit dialog:", err);
        setError("Some parameters on this test had legacy formatting; please review and save.");
        setDialogOpen(true);
      }
    };

    populateAndOpen(initialTest);

    // If clicked while only lightweight picker cache was hydrated, fetch full details seamlessly
    if ((initialTest as any)?.isPickerOnly && initialTest?.id) {
      fetchFromLaravel(`/tests/${initialTest.id}`, { skipCache: true })
        .then((fullTest) => {
          if (fullTest && fullTest.id) {
            populateAndOpen(fullTest);
          }
        })
        .catch(() => {});
    }
  };

  const handleAiGenerateInterpretation = async () => {
    if (!name.trim()) {
      toast.error("Test Name Required", "Please enter a test name first to generate clinical interpretation.");
      return;
    }
    setGeneratingAiInterpretation(true);
    try {
      const paramList = subTests
        .map((st) => ({
          name: st.name?.trim(),
          unit: st.unit || "",
          ref_range:
            st.rangeType === "numeric"
              ? st.refRangeMin && st.refRangeMax
                ? `${st.refRangeMin} - ${st.refRangeMax}`
                : ""
              : st.textRefRange || "",
        }))
        .filter((p) => p.name);

      const res = await fetchFromLaravel("/ai/generate-interpretation", {
        method: "POST",
        body: JSON.stringify({
          test_name: name.trim(),
          category: category === "Other" && customCategory ? customCategory : category,
          parameters: paramList,
        }),
      });

      if (res && res.interpretation) {
        const cleanGenerated = res.interpretation.trim();
        setInterpretation(cleanGenerated);
        latestInterpretationRef.current = cleanGenerated;
        try {
          if (tiptapInterpRef.current && !tiptapInterpRef.current.isDestroyed) {
            tiptapInterpRef.current.commands.setContent(cleanGenerated);
          }
        } catch (e) {
          console.warn("Could not set TipTap content directly:", e);
        }

        const providerLabel =
          res.provider === "gemini"
            ? "Google Gemini"
            : res.provider === "groq"
            ? "Groq AI"
            : "Pathology Engine";

        toast.success(
          "Clinical Interpretation Ready",
          `Generated via ${providerLabel} with diagnostic reference table.`
        );
      } else {
        toast.error("Generation Failed", "Could not generate clinical interpretation.");
      }
    } catch (err: any) {
      toast.error("AI Error", err.message || "Failed to generate clinical interpretation.");
    } finally {
      setGeneratingAiInterpretation(false);
    }
  };

  const handleAddSubTest = () => {
    setSubTests(prev => [...prev, {
      name: "",
      method: "",
      unit: "",
      genderRefType: "BOTH",
      rangeType: "numeric",
      textRefRange: "",
      refRangeMin: "",
      refRangeMax: "",
      refRangeMinMale: "",
      refRangeMaxMale: "",
      refRangeMinFemale: "",
      refRangeMaxFemale: "",
      refRangeMinChild: "",
      refRangeMaxChild: "",
      refRangeMinNewborn: "",
      refRangeMaxNewborn: "",
      ageRanges: [],
      fieldType: "Single Field",
      valueType: "Numeric",
      customOptions: [],
      subTests: []
    }]);
    setTimeout(() => {
      subtestsEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const handleRemoveSubTest = (index: number) => {
    if (subTests.length === 1) {
      toast.error("A test panel must have at least one parameter.");
      return;
    }
    setSubTests(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubTestChange = (index: number, field: keyof SubTestState, val: any) => {
    setSubTests(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  // Re-order drag and drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    setSubTests(prev => {
      const list = [...prev];
      const [moved] = list.splice(draggedIndex, 1);
      list.splice(targetIndex, 0, moved);
      return list;
    });
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const moveParameterUp = (index: number) => {
    if (index === 0) return;
    setSubTests(prev => {
      const list = [...prev];
      const temp = list[index - 1];
      list[index - 1] = list[index];
      list[index] = temp;
      return list;
    });
  };

  const moveParameterDown = (index: number) => {
    if (index === subTests.length - 1) return;
    setSubTests(prev => {
      const list = [...prev];
      const temp = list[index + 1];
      list[index + 1] = list[index];
      list[index] = temp;
      return list;
    });
  };

  // Sub-parameter (nested parameter) handlers
  const handleAddNestedSubTest = (parentIndex: number) => {
    setSubTests(prev => {
      const updated = [...prev];
      const currentSubs = updated[parentIndex].subTests || [];
      updated[parentIndex] = {
        ...updated[parentIndex],
        fieldType: "Multiple Field",
        subTests: [
          ...currentSubs,
          {
            name: "",
            method: updated[parentIndex].method || "",
            unit: updated[parentIndex].unit || "",
            genderRefType: "BOTH",
            rangeType: "numeric",
            textRefRange: "",
            refRangeMin: "",
            refRangeMax: "",
            refRangeMinMale: "",
            refRangeMaxMale: "",
            refRangeMinFemale: "",
            refRangeMaxFemale: "",
            refRangeMinChild: "",
            refRangeMaxChild: "",
            refRangeMinNewborn: "",
            refRangeMaxNewborn: "",
            ageRanges: [],
            fieldType: "Single Field",
            valueType: "Numeric",
            customOptions: [],
          }
        ]
      };
      return updated;
    });
  };

  const handleNestedSubTestChange = (parentIndex: number, subIndex: number, field: keyof SubTestState, val: any) => {
    setSubTests(prev => {
      const updated = [...prev];
      const currentSubs = [...(updated[parentIndex].subTests || [])];
      currentSubs[subIndex] = { ...currentSubs[subIndex], [field]: val };
      updated[parentIndex] = { ...updated[parentIndex], subTests: currentSubs };
      return updated;
    });
  };

  const handleRemoveNestedSubTest = (parentIndex: number, subIndex: number) => {
    setSubTests(prev => {
      const updated = [...prev];
      const currentSubs = (updated[parentIndex].subTests || []).filter((_, i) => i !== subIndex);
      updated[parentIndex] = { ...updated[parentIndex], subTests: currentSubs };
      return updated;
    });
  };

  // Custom Options Modal Handlers
  const handleOpenCustomOptions = (parentIdx: number, subIdx?: number) => {
    setActiveCustomOptionsLocation({ parentIdx, subIdx });
    let existing: string[] = [];
    if (subIdx !== undefined) {
      existing = subTests[parentIdx]?.subTests?.[subIdx]?.customOptions || [];
    } else {
      existing = subTests[parentIdx]?.customOptions || [];
    }
    setTempCustomOptions([...existing]);
    setNewOptionInput("");
    setCustomOptionsModalOpen(true);
  };

  const handleAddCustomOption = () => {
    const trimmed = newOptionInput.trim();
    if (!trimmed) return;
    if (tempCustomOptions.includes(trimmed)) {
      toast.error("Option already exists");
      return;
    }
    setTempCustomOptions(prev => [...prev, trimmed]);
    setNewOptionInput("");
  };

  const handleApplyPreset = (options: string[]) => {
    setTempCustomOptions([...options]);
  };

  const handleSaveCustomOptions = () => {
    if (activeCustomOptionsLocation) {
      const { parentIdx, subIdx } = activeCustomOptionsLocation;
      if (subIdx !== undefined) {
        handleNestedSubTestChange(parentIdx, subIdx, "customOptions", tempCustomOptions);
      } else {
        handleSubTestChange(parentIdx, "customOptions", tempCustomOptions);
      }
    }
    setCustomOptionsModalOpen(false);
  };

  // Age Ranges Modal Handlers
  const handleOpenAgeRanges = (parentIdx: number, subIdx?: number) => {
    setActiveAgeRangeLocation({ parentIdx, subIdx });
    let existing: AgeRangeBand[] = [];
    if (subIdx !== undefined) {
      existing = subTests[parentIdx]?.subTests?.[subIdx]?.ageRanges || [];
    } else {
      existing = subTests[parentIdx]?.ageRanges || [];
    }

    if (existing.length > 0) {
      setTempAgeRanges(JSON.parse(JSON.stringify(existing)));
    } else {
      // Auto-load standard stages automatically by default
      const standardStages: AgeRangeBand[] = [
        { id: "stage_newborn", stageName: "Newborn", minAge: 0, maxAge: 28, ageUnit: "days", gender: "BOTH", rangeType: "numeric", refMin: "14.0", refMax: "24.0", textRange: "" },
        { id: "stage_infant", stageName: "Infant", minAge: 1, maxAge: 12, ageUnit: "months", gender: "BOTH", rangeType: "numeric", refMin: "11.0", refMax: "15.0", textRange: "" },
        { id: "stage_child", stageName: "Child", minAge: 1, maxAge: 12, ageUnit: "years", gender: "BOTH", rangeType: "numeric", refMin: "11.5", refMax: "15.5", textRange: "" },
        { id: "stage_adult_m", stageName: "Adult Male", minAge: 13, maxAge: 60, ageUnit: "years", gender: "MALE", rangeType: "numeric", refMin: "13.8", refMax: "17.2", textRange: "" },
        { id: "stage_adult_f", stageName: "Adult Female", minAge: 13, maxAge: 60, ageUnit: "years", gender: "FEMALE", rangeType: "numeric", refMin: "12.1", refMax: "15.1", textRange: "" },
        { id: "stage_senior", stageName: "Senior Citizen", minAge: 61, maxAge: 120, ageUnit: "years", gender: "BOTH", rangeType: "numeric", refMin: "12.0", refMax: "16.0", textRange: "" },
      ];
      setTempAgeRanges(standardStages);
    }
    setAgeRangeModalOpen(true);
  };

  const handleLoadStandardAgeStages = () => {
    const standardStages: AgeRangeBand[] = [
      { id: "stage_newborn", stageName: "Newborn", minAge: 0, maxAge: 28, ageUnit: "days", gender: "BOTH", rangeType: "numeric", refMin: "14.0", refMax: "24.0", textRange: "" },
      { id: "stage_infant", stageName: "Infant", minAge: 1, maxAge: 12, ageUnit: "months", gender: "BOTH", rangeType: "numeric", refMin: "11.0", refMax: "15.0", textRange: "" },
      { id: "stage_child", stageName: "Child", minAge: 1, maxAge: 12, ageUnit: "years", gender: "BOTH", rangeType: "numeric", refMin: "11.5", refMax: "15.5", textRange: "" },
      { id: "stage_adult_m", stageName: "Adult Male", minAge: 13, maxAge: 60, ageUnit: "years", gender: "MALE", rangeType: "numeric", refMin: "13.8", refMax: "17.2", textRange: "" },
      { id: "stage_adult_f", stageName: "Adult Female", minAge: 13, maxAge: 60, ageUnit: "years", gender: "FEMALE", rangeType: "numeric", refMin: "12.1", refMax: "15.1", textRange: "" },
      { id: "stage_senior", stageName: "Senior Citizen", minAge: 61, maxAge: 120, ageUnit: "years", gender: "BOTH", rangeType: "numeric", refMin: "12.0", refMax: "16.0", textRange: "" },
    ];
    setTempAgeRanges(standardStages);
  };

  const handleAddAgeRangeStage = () => {
    const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setTempAgeRanges((prev) => [
      ...prev,
      {
        id: `stage_${uid}`,
        stageName: "",
        minAge: 0,
        maxAge: 1,
        ageUnit: "years",
        gender: "BOTH",
        rangeType: "numeric",
        refMin: "",
        refMax: "",
        textRange: "",
      },
    ]);
  };

  const handleAddAgeRangeGenderPair = () => {
    const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setTempAgeRanges((prev) => [
      ...prev,
      {
        id: `stage_${uid}_m`,
        stageName: "",
        minAge: 0,
        maxAge: 1,
        ageUnit: "years",
        gender: "MALE",
        rangeType: "numeric",
        refMin: "",
        refMax: "",
        textRange: "",
      },
      {
        id: `stage_${uid}_f`,
        stageName: "",
        minAge: 0,
        maxAge: 1,
        ageUnit: "years",
        gender: "FEMALE",
        rangeType: "numeric",
        refMin: "",
        refMax: "",
        textRange: "",
      },
    ]);
  };

  const handleImportExistingParameters = (imported: SubTestState[]) => {
    if (!Array.isArray(imported) || imported.length === 0) return;
    if (existingParamTargetParentIdx !== null) {
      const targetIdx = existingParamTargetParentIdx;
      setSubTests((prev) => {
        const updated = [...prev];
        if (!updated[targetIdx]) return prev;
        const currentNested = updated[targetIdx].subTests || [];
        updated[targetIdx] = {
          ...updated[targetIdx],
          fieldType: "Multiple Field",
          subTests: [...currentNested, ...imported],
        };
        return updated;
      });
      toast.success("Sub-Parameters Added", `${imported.length} existing parameter(s) added.`);
    } else {
      setSubTests((prev) => {
        const isOnlyBlankPlaceholder =
          prev.length === 1 &&
          !prev[0].name.trim() &&
          !prev[0].unit.trim() &&
          !prev[0].refRangeMin &&
          !prev[0].refRangeMax;
        return isOnlyBlankPlaceholder ? imported : [...prev, ...imported];
      });
      if (type === "Single" || (subTests.length + imported.length) > 1) {
        setType("Multiple");
      }
      toast.success("Parameters Imported", `${imported.length} preloaded parameter(s) added to panel.`);
    }
  };

  const handleSaveAgeRanges = () => {
    if (activeAgeRangeLocation) {
      const { parentIdx, subIdx } = activeAgeRangeLocation;
      if (subIdx !== undefined) {
        handleNestedSubTestChange(parentIdx, subIdx, "ageRanges", tempAgeRanges);
      } else {
        handleSubTestChange(parentIdx, "ageRanges", tempAgeRanges);
      }
    }
    setAgeRangeModalOpen(false);
  };

  const handleOpenLivePreview = () => {
    const finalCategory = category === "Other" && customCategory.trim() ? customCategory.trim() : category;
    const currentFormTest: any = {
      id: editingTest?.id || "preview-temp-id",
      name: name.trim() || "Diagnostic Test Panel",
      testCode: testCode || "PREVIEW",
      category: finalCategory,
      type: type,
      price: parseFloat(price) || 0,
      interpretation: interpretation.trim() || undefined,
      customLayout: customLayout.trim() || undefined,
      custom_layout: customLayout.trim() || undefined,
      comment: comment.trim() || undefined,
      notes: notes.trim() || undefined,
      subTests: subTests.map((sub, sIdx) => ({
        id: sub.id || `preview-sub-${sIdx}`,
        name: sub.name.trim() || `Parameter #${sIdx + 1}`,
        method: sub.method,
        unit: sub.unit,
        genderRefType: sub.genderRefType,
        rangeType: sub.rangeType,
        textRefRange: sub.textRefRange,
        refRangeMin: sub.refRangeMin ? parseFloat(sub.refRangeMin) : null,
        refRangeMax: sub.refRangeMax ? parseFloat(sub.refRangeMax) : null,
        refRangeMinMale: sub.refRangeMinMale ? parseFloat(sub.refRangeMinMale) : null,
        refRangeMaxMale: sub.refRangeMaxMale ? parseFloat(sub.refRangeMaxMale) : null,
        refRangeMinFemale: sub.refRangeMinFemale ? parseFloat(sub.refRangeMinFemale) : null,
        refRangeMaxFemale: sub.refRangeMaxFemale ? parseFloat(sub.refRangeMaxFemale) : null,
        valueType: sub.valueType,
        sortOrder: sIdx + 1,
        sort_order: sIdx + 1,
        subTests: sub.subTests?.map((ss, ssIdx) => ({
          id: ss.id || `preview-ss-${sIdx}-${ssIdx}`,
          name: ss.name.trim() || `Sub-param #${ssIdx + 1}`,
          method: ss.method,
          unit: ss.unit,
          genderRefType: ss.genderRefType,
          rangeType: ss.rangeType,
          textRefRange: ss.textRefRange,
          refRangeMin: ss.refRangeMin ? parseFloat(ss.refRangeMin) : null,
          refRangeMax: ss.refRangeMax ? parseFloat(ss.refRangeMax) : null,
          refRangeMinMale: ss.refRangeMinMale ? parseFloat(ss.refRangeMinMale) : null,
          refRangeMaxMale: ss.refRangeMaxMale ? parseFloat(ss.refRangeMaxMale) : null,
          refRangeMinFemale: ss.refRangeMinFemale ? parseFloat(ss.refRangeMinFemale) : null,
          refRangeMaxFemale: ss.refRangeMaxFemale ? parseFloat(ss.refRangeMaxFemale) : null,
          valueType: ss.valueType,
          sortOrder: ssIdx + 1,
          sort_order: ssIdx + 1,
        }))
      }))
    };
    handleOpenSampleReport(currentFormTest);
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please provide a valid Test Name.");
      return;
    }
    const safeCustomLayout = pickBestHtml(getSafeEditorHtml(tiptapLayoutRef), latestLayoutRef.current, customLayout);
    const safeInterpretation = pickBestHtml(getSafeEditorHtml(tiptapInterpRef), latestInterpretationRef.current, interpretation);

    const isCustomEditor = reportFormat === "custom_editor" ||
      (!editingTest && (name || "").toLowerCase().includes("culture"));

    const parseRangeVal = (v: any): number | null => {
      if (v === "" || v === null || v === undefined) return null;
      const num = parseFloat(v);
      return isNaN(num) ? null : num;
    };

    if (!isCustomEditor && subTests.some(s => !s.name.trim())) {
      setError("Every parameter must have a name.");
      return;
    }

    setSaving(true);
    setError(null);

    const finalCategory = category === "Other" && customCategory.trim() ? customCategory.trim() : category;

    // Main Test payload
    const isSingleField = !isCustomEditor && subTests.length === 1 && (!subTests[0].subTests || subTests[0].subTests.length === 0);
    const primarySub = subTests[0];

    const payload: any = {
      name: name.trim(),
      test_code: testCode.trim() || undefined,
      category: finalCategory,
      type,
      price: parseFloat(price) || 0,
      custom_layout: isCustomEditor ? (safeCustomLayout || undefined) : undefined,
      interpretation: safeInterpretation || undefined,
      comment: comment.trim() || undefined,
      notes: notes.trim() || undefined,
      field_type: isCustomEditor ? "Custom Editor" : (isSingleField ? "Single Field" : "Multiple Field"),
      auto_calculation_enabled: autoCalculationEnabled,
      autoCalculationEnabled,
      exclude_from_reporting: excludeFromReporting,
      excludeFromReporting,
      is_json_override: true,
    };

    if (isCustomEditor) {
      payload.sub_tests = [];
    } else {
      // If single field, apply parameter ranges & method to main test record too
      if (isSingleField && primarySub) {
      payload.method = primarySub.method?.trim() || undefined;
      payload.unit = primarySub.unit.trim() || null;
      payload.gender_ref_type = primarySub.genderRefType;
      payload.range_type = primarySub.rangeType;
      payload.text_ref_range = primarySub.textRefRange || null;
      payload.value_type = primarySub.valueType;
      payload.custom_options = primarySub.customOptions;
      payload.age_ranges = primarySub.ageRanges;

      if (primarySub.rangeType === "numeric") {
        payload.ref_range_min = parseRangeVal(primarySub.refRangeMin);
        payload.ref_range_max = parseRangeVal(primarySub.refRangeMax);
        payload.ref_range_min_male = parseRangeVal(primarySub.refRangeMinMale);
        payload.ref_range_max_male = parseRangeVal(primarySub.refRangeMaxMale);
        payload.ref_range_min_female = parseRangeVal(primarySub.refRangeMinFemale);
        payload.ref_range_max_female = parseRangeVal(primarySub.refRangeMaxFemale);
        payload.ref_range_min_child = parseRangeVal(primarySub.refRangeMinChild);
        payload.ref_range_max_child = parseRangeVal(primarySub.refRangeMaxChild);
        payload.ref_range_min_newborn = parseRangeVal(primarySub.refRangeMinNewborn);
        payload.ref_range_max_newborn = parseRangeVal(primarySub.refRangeMaxNewborn);
      } else {
        payload.ref_range_min = null;
        payload.ref_range_max = null;
        payload.ref_range_min_male = null;
        payload.ref_range_max_male = null;
        payload.ref_range_min_female = null;
        payload.ref_range_max_female = null;
        payload.ref_range_min_child = null;
        payload.ref_range_max_child = null;
        payload.ref_range_min_newborn = null;
        payload.ref_range_max_newborn = null;
      }
    }

    // Map sub tests (supporting nested sub-tests with sequential sort_order and preserved IDs)
    payload.sub_tests = subTests.map((sub, sIdx) => {
      const mappedSub: any = {
        id: sub.id || undefined,
        name: sub.name.trim(),
        category: finalCategory,
        type: type,
        method: sub.method?.trim() || undefined,
        unit: sub.unit.trim() || null,
        gender_ref_type: sub.genderRefType,
        range_type: sub.rangeType,
        text_ref_range: sub.textRefRange || null,
        ref_range_min: parseRangeVal(sub.refRangeMin),
        ref_range_max: parseRangeVal(sub.refRangeMax),
        ref_range_min_male: parseRangeVal(sub.refRangeMinMale),
        ref_range_max_male: parseRangeVal(sub.refRangeMaxMale),
        ref_range_min_female: parseRangeVal(sub.refRangeMinFemale),
        ref_range_max_female: parseRangeVal(sub.refRangeMaxFemale),
        ref_range_min_child: parseRangeVal(sub.refRangeMinChild),
        ref_range_max_child: parseRangeVal(sub.refRangeMaxChild),
        ref_range_min_newborn: parseRangeVal(sub.refRangeMinNewborn),
        ref_range_max_newborn: parseRangeVal(sub.refRangeMaxNewborn),
        age_ranges: sub.ageRanges,
        field_type: (sub.subTests && sub.subTests.length > 0) ? "Multiple Field" : "Single Field",
        value_type: sub.valueType,
        custom_options: sub.customOptions,
        sort_order: sIdx + 1,
        auto_calculation_enabled: autoCalculationEnabled,
        autoCalculationEnabled,
        interpretation: safeInterpretation || undefined,
      };

      if (sub.subTests && sub.subTests.length > 0) {
        mappedSub.sub_tests = sub.subTests.map((ss, ssIdx) => ({
          id: ss.id || undefined,
          name: ss.name.trim(),
          category: finalCategory,
          type: type,
          method: ss.method?.trim() || undefined,
          unit: ss.unit.trim() || null,
          gender_ref_type: ss.genderRefType,
          range_type: ss.rangeType,
          text_ref_range: ss.textRefRange || null,
          ref_range_min: parseRangeVal(ss.refRangeMin),
          ref_range_max: parseRangeVal(ss.refRangeMax),
          ref_range_min_male: parseRangeVal(ss.refRangeMinMale),
          ref_range_max_male: parseRangeVal(ss.refRangeMaxMale),
          ref_range_min_female: parseRangeVal(ss.refRangeMinFemale),
          ref_range_max_female: parseRangeVal(ss.refRangeMaxFemale),
          ref_range_min_child: parseRangeVal(ss.refRangeMinChild),
          ref_range_max_child: parseRangeVal(ss.refRangeMaxChild),
          ref_range_min_newborn: parseRangeVal(ss.refRangeMinNewborn),
          ref_range_max_newborn: parseRangeVal(ss.refRangeMaxNewborn),
          age_ranges: ss.ageRanges,
          field_type: "Single Field",
          value_type: ss.valueType,
          custom_options: ss.customOptions,
          auto_calculation_enabled: autoCalculationEnabled,
          autoCalculationEnabled,
          sort_order: ssIdx + 1,
        }));
      }

      return mappedSub;
    });
    }

    try {
      if (editingTest) {
        const testIdentifier = editingTest.id || editingTest.testCode;
        await fetchFromLaravel(`/tests/${testIdentifier}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        clearApiCache("/tests");
        if (typeof window !== "undefined") {
          try { localStorage.removeItem("lis_cached_tests"); } catch {}
        }
        setTests(prev => prev.map(t => (t.id === testIdentifier || t.testCode === testIdentifier) ? {
          ...t,
          ...payload,
          id: t.id,
          testCode: payload.test_code || t.testCode,
          fieldType: payload.field_type,
          field_type: payload.field_type,
          autoCalculationEnabled,
          auto_calculation_enabled: autoCalculationEnabled,
          excludeFromReporting,
          exclude_from_reporting: excludeFromReporting,
          customLayout: isCustomEditor ? safeCustomLayout : t.customLayout,
          custom_layout: isCustomEditor ? safeCustomLayout : t.custom_layout,
          interpretation: safeInterpretation,
          subTests: isCustomEditor ? [] : (payload.sub_tests || []),
        } : t));
        toast.success("Test updated successfully in database!");
      } else {
        const createdTest = await fetchFromLaravel("/tests", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        clearApiCache("/tests");
        if (typeof window !== "undefined") {
          try { localStorage.removeItem("lis_cached_tests"); } catch {}
        }
        if (createdTest && createdTest.id) {
          const formatted = {
            ...createdTest,
            interpretation: createdTest.interpretation || safeInterpretation,
          };
          setTests(prev => [formatted, ...prev.filter(t => t.id !== formatted.id)]);
        }
        toast.success("New test created successfully!");
      }
      setSaving(false);
      setDialogOpen(false);
      setEditingTest(null);
      await fetchTests(true);
    } catch (err: any) {
      console.error("Save test error:", err);
      setError(err.message || "Failed to save test. Please check all fields.");
      toast.error(err.message || "Failed to save test");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTest = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fetchFromLaravel(`/tests/${deleteTarget.id}`, { method: "DELETE" });
      clearApiCache("/tests");
      if (typeof window !== "undefined") {
        try { localStorage.removeItem("lis_cached_tests"); } catch {}
      }
      toast.success(`Deleted ${deleteTarget.name}`);
      setDeleteTarget(null);
      await fetchTests(true);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete test");
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedCategory, pageSize]);

  const filteredTests = useMemo(() => {
    const q = (search || "").trim().toLowerCase();
    return tests.filter(t => {
      const nameMatch = !q || (t.name || "").toLowerCase().includes(q);
      const codeMatch = !q || Boolean(t.testCode && t.testCode.toLowerCase().includes(q));
      const subMatch = !q || Boolean(t.subTests && t.subTests.some(s => (s.name || "").toLowerCase().includes(q)));
      const catMatch = !q || Boolean(t.category && t.category.toLowerCase().includes(q));
      const matchQuery = nameMatch || codeMatch || subMatch || catMatch;

      const testCat = (t.category || "").trim().toLowerCase();
      const selCat = selectedCategory.toLowerCase();
      const matchCat =
        selectedCategory === "ALL" ||
        testCat === selCat ||
        (selCat.includes("histopath") && testCat.includes("histopath")) ||
        (selCat.includes("cytopath") && testCat.includes("cytopath")) ||
        (selCat.includes("endocrin") && testCat.includes("endocrin"));
      return matchQuery && matchCat;
    });
  }, [tests, search, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredTests.length / pageSize));
  const paginatedTests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTests.slice(start, start + pageSize);
  }, [filteredTests, currentPage, pageSize]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 animate-fade-in" suppressHydrationWarning>
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border/80 pb-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <FlaskConical className="h-6 w-6 text-primary shrink-0" />
            <span>Test Master & Medical Catalog</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Configure laboratory tests, age-graded reference ranges, multiple parameters, methods, and clinical interpretations.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto shrink-0">
          <TestPriceExcelActions onPricesUpdated={() => fetchTests(true)} />
          {!isReadOnly && (
            <Button
              onClick={handleOpenAddDialog}
              className="col-span-2 sm:col-span-1 h-9 sm:h-9.5 w-full sm:w-auto justify-center rounded-xl px-4 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>+ Add New Test</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-center gap-3 bg-card border border-border/80 p-3.5 rounded-xl shadow-xs">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search test name, test code, or parameter..."
            className="w-full h-10 pl-10 pr-4 rounded-lg border border-border bg-background text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-3 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* Category Pills Dropdown */}
        <div className="w-full md:w-64">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="h-10 rounded-lg text-xs font-semibold bg-background border-border">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent className="rounded-lg text-xs">
              <SelectItem value="ALL">All Categories ({tests.length})</SelectItem>
              {standardCategories.map(cat => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Tests Table */}
      {loading ? (
        <div className="bg-card border border-border/90 rounded-xl shadow-xs overflow-hidden">
          <div className="hidden md:block table-responsive-container">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-muted/50 text-[11px] font-bold text-muted-foreground uppercase border-b border-border/80">
                <tr>
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4 font-bold">TEST NAME</th>
                  <th className="py-3 px-4 font-bold">CODE</th>
                  <th className="py-3 px-4 font-bold">CATEGORY</th>
                  <th className="py-3 px-4 font-bold">PARAMETERS</th>
                  <th className="py-3 px-4 font-bold">PRICE</th>
                  <th className="py-3 px-4 font-bold text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-3.5 px-4"><div className="h-4 w-4 rounded bg-muted" /></td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-44 rounded bg-muted mb-1.5" />
                      <div className="h-3 w-28 rounded bg-muted" />
                    </td>
                    <td className="py-3.5 px-4"><div className="h-4 w-16 rounded bg-muted" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-24 rounded-full bg-muted" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-16 rounded bg-muted" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-14 rounded bg-muted" /></td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <div className="h-7 w-7 rounded-md bg-muted" />
                        <div className="h-7 w-7 rounded-md bg-muted" />
                        <div className="h-7 w-7 rounded-md bg-muted" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden p-4 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-3.5 rounded-xl border border-border/70 space-y-2 bg-background/50">
                <div className="h-4 w-40 rounded bg-muted" />
                <div className="h-3 w-24 rounded bg-muted" />
                <div className="flex justify-between items-center pt-2 border-t border-border/40">
                  <div className="h-4 w-14 rounded bg-muted" />
                  <div className="h-6 w-20 rounded-md bg-muted" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : filteredTests.length === 0 ? (
        <div className="py-20 text-center bg-card border border-border/80 rounded-xl p-8 space-y-3">
          <FlaskConical className="h-12 w-12 mx-auto text-muted-foreground opacity-30" />
          <h3 className="text-base font-bold text-foreground">No matching tests found</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Try adjusting your search keywords or click "+ Add New Test" to create a custom diagnostic test panel.
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border/90 rounded-xl shadow-xs overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden md:block table-responsive-container">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-muted/50 text-[11px] font-bold text-muted-foreground uppercase border-b border-border/80">
                <tr>
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4 font-bold">TEST NAME</th>
                  <th className="py-3 px-4 font-bold">CODE</th>
                  <th className="py-3 px-4 font-bold">CATEGORY</th>
                  <th className="py-3 px-4 font-bold">PARAMETERS</th>
                  <th className="py-3 px-4 font-bold">PRICE</th>
                  <th className="py-3 px-4 font-bold text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {paginatedTests.map(test => {
                  const hasSub = test.subTests && test.subTests.length > 0;
                  const hasInterp = isMeaningfulContent(test.interpretation);
                  const canExpand = hasSub || hasInterp;
                  const isExpanded = !!expandedRows[test.id];

                  return (
                    <React.Fragment key={test.id}>
                      <tr className="hover:bg-muted/30 transition-colors">
                        <td className="py-3.5 px-3 text-center">
                          {canExpand && (
                            <button
                              onClick={() => setExpandedRows(prev => ({ ...prev, [test.id]: !prev[test.id] }))}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                              title={isExpanded ? "Collapse" : "Expand parameters and interpretation"}
                            >
                              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </button>
                          )}
                        </td>
                        <td className="notranslate py-3.5 px-4 font-semibold text-foreground" translate="no">
                          <div className="flex items-center gap-2">
                            <span className="notranslate" translate="no">{test.name}</span>
                            {hasInterp && (
                              <button
                                type="button"
                                title="Has clinical interpretation (Click to view/edit)"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditDialog(test);
                                  setNotesModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded-md font-bold cursor-pointer hover:bg-blue-500/25 transition-colors"
                              >
                                <FileText className="h-3 w-3 shrink-0" />
                                <span>Interp</span>
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="notranslate py-3.5 px-4 font-mono font-bold text-primary" translate="no">
                          {test.testCode || "—"}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-muted border border-border/80 text-foreground">
                            {test.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-muted-foreground">
                          {hasSub ? `${test.subTests!.length} Parameters` : "Single Field"}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                          ₹{Number(test.price || 0).toFixed(0)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenSampleReport(test)}
                              className="p-1.5 rounded-md border border-border/80 bg-background text-primary hover:bg-primary/10 transition-colors cursor-pointer shadow-xs"
                              title="View Sample Report (Live Preview)"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEditDialog(test);
                              }}
                              className="p-1.5 rounded-md border border-border/80 bg-background text-foreground hover:bg-accent cursor-pointer shadow-xs"
                              title="Edit test"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(test)}
                              className="p-1.5 rounded-md border border-border/80 bg-background text-destructive hover:bg-destructive/10 cursor-pointer shadow-xs"
                              title="Delete test"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Sub-tests & Clinical Interpretation row */}
                      {isExpanded && canExpand && (
                        <tr className="bg-muted/20">
                          <td colSpan={7} className="py-3 px-8">
                            <div className="rounded-lg border border-border/70 bg-card p-3 space-y-3">
                              {hasSub && (
                                <div className="space-y-2">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                    Test Parameters ({test.subTests!.length})
                                  </p>
                                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                    {test.subTests!.map((sub, sIdx) => (
                                      <div key={sIdx} className="p-2.5 rounded-md border border-border/60 bg-background text-xs space-y-1">
                                        <div className="flex items-center justify-between">
                                          <span className="notranslate font-bold text-foreground" translate="no">{sub.name}</span>
                                          <span className="notranslate font-mono text-[11px] text-muted-foreground" translate="no">{sub.unit || "No Unit"}</span>
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">
                                          {sub.rangeType === "text" ? (
                                            <span className="text-blue-600 dark:text-blue-400 font-mono">{sub.textRefRange || "Text Range"}</span>
                                          ) : sub.genderRefType === "GENDER_SPECIFIC" ? (
                                            <span>M: {sub.refRangeMinMale || 0}-{sub.refRangeMaxMale || 0} | F: {sub.refRangeMinFemale || 0}-{sub.refRangeMaxFemale || 0}</span>
                                          ) : (
                                            <span>Range: {sub.refRangeMin || 0} - {sub.refRangeMax || 0}</span>
                                          )}
                                        </div>
                                        {sub.method && (
                                          <div className="text-[11px] text-muted-foreground italic truncate">
                                            Method: {sub.method}
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {hasInterp && (
                                <div className="rounded-lg border border-blue-500/30 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-xs">
                                      <FileText className="h-3.5 w-3.5" />
                                      <span>Clinical Diagnostic Interpretation &amp; Pathological Guidelines</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleOpenEditDialog(test);
                                        setNotesModalOpen(true);
                                      }}
                                      className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                                    >
                                      Edit Interpretation →
                                    </button>
                                  </div>
                                  <div
                                    className="text-xs text-foreground/90 max-h-56 overflow-y-auto leading-relaxed border-t border-blue-500/15 pt-2"
                                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(test.interpretation || "") }}
                                  />
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View (Optimized for small screens) */}
          <div className="block md:hidden divide-y divide-border/60">
            {paginatedTests.map(test => {
              const hasSub = test.subTests && test.subTests.length > 0;
              const hasInterp = isMeaningfulContent(test.interpretation);
              const canExpand = hasSub || hasInterp;
              const isExpanded = !!expandedRows[test.id];

              return (
                <div key={test.id} className="p-4 space-y-2.5 bg-card hover:bg-muted/10 transition-colors">
                  {/* Top row: Name & Actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="notranslate font-bold text-sm text-foreground break-words" translate="no">{test.name}</span>
                        {hasInterp && (
                          <button
                            type="button"
                            onClick={() => {
                              handleOpenEditDialog(test);
                              setNotesModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 px-1.5 py-0.5 rounded font-bold shrink-0 cursor-pointer transition-colors"
                            title="Edit Clinical Interpretation"
                          >
                            <FileText className="h-3 w-3 shrink-0" />
                            <span>Interp</span>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap pt-0.5">
                        <span className="notranslate font-mono text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded" translate="no">
                          {test.testCode || "—"}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-muted border border-border/80 text-foreground">
                          {test.category}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenSampleReport(test)}
                        className="p-1.5 rounded-md border border-border/80 bg-background text-primary hover:bg-primary/10 transition-colors cursor-pointer shadow-xs"
                        title="Live Preview"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditDialog(test);
                        }}
                        className="p-1.5 rounded-md border border-border/80 bg-background text-foreground hover:bg-accent cursor-pointer shadow-xs"
                        title="Edit test"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(test)}
                        className="p-1.5 rounded-md border border-border/80 bg-background text-destructive hover:bg-destructive/10 cursor-pointer shadow-xs"
                        title="Delete test"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Middle row: Price & Parameter count */}
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-border/40">
                    <span className="text-muted-foreground">
                      {hasSub ? `${test.subTests!.length} Parameters` : "Single Field"}
                    </span>
                    <span className="font-mono font-bold text-sm text-foreground">
                      ₹{Number(test.price || 0).toFixed(0)}
                    </span>
                  </div>

                  {/* Expand Sub-tests & Interpretation Button (Mobile) */}
                  {canExpand && (
                    <div>
                      <button
                        onClick={() => setExpandedRows(prev => ({ ...prev, [test.id]: !prev[test.id] }))}
                        className="flex items-center justify-between w-full py-1.5 px-2.5 rounded-md bg-muted/40 hover:bg-muted/70 text-xs font-semibold text-muted-foreground transition-colors cursor-pointer"
                      >
                        <span>
                          {isExpanded
                            ? "Hide Details"
                            : hasSub && hasInterp
                              ? `View ${test.subTests!.length} Parameters & Interp`
                              : hasSub
                                ? `View ${test.subTests!.length} Parameters`
                                : "View Interpretation"}
                        </span>
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-2 pl-1">
                          {hasSub && (
                            <div className="space-y-1.5">
                              {test.subTests!.map((sub, sIdx) => (
                                <div key={sIdx} className="p-2 rounded border border-border/60 bg-background text-xs space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="notranslate font-semibold text-foreground" translate="no">{sub.name}</span>
                                    <span className="notranslate font-mono text-[11px] text-muted-foreground" translate="no">{sub.unit || "No Unit"}</span>
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {sub.rangeType === "text" ? (
                                      <span className="text-blue-600 dark:text-blue-400 font-mono">{sub.textRefRange || "Text"}</span>
                                    ) : sub.genderRefType === "GENDER_SPECIFIC" ? (
                                      <span>M: {sub.refRangeMinMale || 0}-{sub.refRangeMaxMale || 0} | F: {sub.refRangeMinFemale || 0}-{sub.refRangeMaxFemale || 0}</span>
                                    ) : (
                                      <span>Range: {sub.refRangeMin || 0} - {sub.refRangeMax || 0}</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {hasInterp && (
                            <div className="rounded-lg border border-blue-500/30 bg-blue-50/40 dark:bg-blue-950/20 p-2.5 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-[11px]">
                                  <FileText className="h-3 w-3" />
                                  <span>Clinical Interpretation</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleOpenEditDialog(test);
                                    setNotesModalOpen(true);
                                  }}
                                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                                >
                                  Edit →
                                </button>
                              </div>
                              <div
                                className="text-[11px] text-foreground/90 max-h-40 overflow-y-auto leading-relaxed border-t border-blue-500/15 pt-1.5"
                                dangerouslySetInnerHTML={{ __html: sanitizeHtml(test.interpretation || "") }}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          <div className="border-t border-border/80 px-4 py-3 bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-muted-foreground w-full sm:w-auto justify-between sm:justify-start">
              <span>
                Showing <strong className="text-foreground font-semibold">{filteredTests.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}</strong> to{" "}
                <strong className="text-foreground font-semibold">
                  {Math.min(currentPage * pageSize, filteredTests.length)}
                </strong>{" "}
                of <strong className="text-foreground font-semibold">{filteredTests.length}</strong> tests
              </span>

              <div className="flex items-center gap-1.5 ml-2">
                <span className="text-[11px] text-muted-foreground hidden sm:inline">Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="h-7 px-2 rounded-md bg-background border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1 justify-center">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="px-2 py-1 rounded-md border border-border/80 bg-background text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted cursor-pointer transition-colors"
                title="First Page"
              >
                «
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-md border border-border/80 bg-background text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted cursor-pointer transition-colors"
                title="Previous Page"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>

              {/* Page indicator buttons */}
              <div className="flex items-center gap-1 mx-1">
                {getPaginationRange(currentPage, totalPages).map((p, idx) =>
                  p === "..." ? (
                    <span key={`ellipsis-${idx}`} className="px-1 text-muted-foreground font-mono">
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p as number)}
                      className={`h-7 min-w-[28px] px-2 rounded-md font-mono font-bold text-xs transition-colors cursor-pointer ${
                        currentPage === p
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "border border-border/80 bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
              </div>

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-md border border-border/80 bg-background text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted cursor-pointer transition-colors"
                title="Next Page"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="px-2 py-1 rounded-md border border-border/80 bg-background text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted cursor-pointer transition-colors"
                title="Last Page"
              >
                »
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MAJESTIC RESPONSIVE DIALOG WINDOW (Fullscreen on mobile, 95vw on desktop)
      ========================================================================= */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setSaving(false); }}>
        <DialogContent className="inset-0 top-0 left-0 translate-x-0 translate-y-0 sm:top-[50%] sm:left-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] w-full max-w-full sm:max-w-[95vw] sm:w-[95vw] h-[100dvh] sm:h-[92vh] max-h-[100dvh] sm:max-h-[94vh] p-0 gap-0 overflow-hidden rounded-none sm:rounded-2xl border-0 sm:border border-border/90 bg-card shadow-2xl flex flex-col" hideClose>
          {/* Top Bar with Back Arrow, Title, Three-Dots Dropdown on Mobile, and Primary CTA */}
          <div className="min-h-14 sm:min-h-16 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-2 sm:py-0 border-b border-border/80 bg-card px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-border/80 bg-background text-xs font-bold text-foreground hover:bg-muted transition-colors cursor-pointer shadow-xs shrink-0"
              >
                <ArrowLeft className="h-4 w-4 text-primary" />
                <span className="hidden sm:inline">Back</span>
              </button>

              <div className="h-5 w-px bg-border/80 hidden sm:block" />

              <div className="min-w-0">
                <DialogTitle className="text-sm sm:text-base font-bold text-foreground flex items-center gap-1.5 sm:gap-2 truncate">
                  <span className="notranslate truncate" translate="no">{editingTest ? `Edit Test: ${editingTest.name}` : "Create Diagnostic Test Panel"}</span>
                  <span className="px-1.5 sm:px-2 py-0.5 rounded bg-primary/10 text-primary text-[11px] font-mono font-bold shrink-0">
                    {testCode || "NEW"}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground hidden sm:block">
                  Configure clinical parameters, units, age/gender intervals, methods, and interpretations.
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Desktop Secondary Action Buttons (>= sm) */}
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenLivePreview}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors cursor-pointer shadow-xs"
                  title="Open live report layout preview and parameter manager"
                >
                  <Eye className="h-3.5 sm:h-4 w-3.5 sm:w-4 text-emerald-500" />
                  <span>Live Preview</span>
                </button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  className="rounded-lg px-3 sm:px-4 h-8 sm:h-10 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
              </div>

              {/* Mobile Three-Dots Dropdown (< sm) */}
              <div className="flex sm:hidden">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="p-2 rounded-lg border border-border/80 bg-background text-muted-foreground hover:text-foreground cursor-pointer"
                      title="More actions"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem
                      onClick={() => setNotesModalOpen(true)}
                      className="gap-2 text-xs cursor-pointer font-medium"
                    >
                      <FileText className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                      <span className="truncate">
                        {isMeaningfulContent(latestInterpretationRef.current || interpretation)
                          ? "Clinical Interpretation ✓"
                          : "Clinical Interpretation"}
                      </span>
                    </DropdownMenuItem>
                    {reportFormat === "custom_editor" && (
                      <DropdownMenuItem
                        onClick={() => setLayoutModalOpen(true)}
                        className="gap-2 text-xs cursor-pointer font-medium"
                      >
                        <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span>Customize Table Layout</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={handleOpenLivePreview} className="gap-2 text-xs cursor-pointer">
                      <Eye className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      <span>Live Preview</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setDialogOpen(false)} className="gap-2 text-xs cursor-pointer text-muted-foreground">
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                      <span>Cancel &amp; Close</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Primary Action Button (Always visible on all screen sizes) */}
              <Button
                type="button"
                onClick={handleSaveTest}
                disabled={saving}
                className="rounded-lg px-3 sm:px-6 h-8 sm:h-10 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-md flex items-center gap-1.5 sm:gap-2 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {saving ? <Loader2 className="h-3.5 sm:h-4 w-3.5 sm:w-4 animate-spin" /> : <Check className="h-3.5 sm:h-4 w-3.5 sm:w-4" />}
                <span>{editingTest ? "Save Changes" : "Create Test"}</span>
              </Button>
            </div>
          </div>

          {/* Form Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-8 space-y-4 sm:space-y-6 text-xs bg-muted/10">
            {error && (
              <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold flex items-center gap-2.5 shadow-xs">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Master Overview Card (Clean Standard 4-Column Grid with Comfortable Height) */}
            <div className="p-4 sm:p-6 bg-card border border-border/80 rounded-xl shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-5 w-5 text-primary" />
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                    1. Test Classification & Overview
                  </h3>
                </div>
                <span className="text-xs text-muted-foreground">General test panel metadata</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* 1. Test Name */}
                <div className="space-y-2">
                  <label className="font-bold text-xs text-foreground block">Test / Panel Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Complete Blood Count (CBC) or Lipid Profile"
                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-semibold focus:ring-2 focus:ring-primary/20 outline-none text-sm transition-all shadow-xs"
                  />
                </div>

                {/* 2. Test Code */}
                <div className="space-y-2">
                  <label className="font-bold text-xs text-foreground block">Test Code *</label>
                  <input
                    type="text"
                    required
                    value={testCode}
                    onChange={(e) => setTestCode(e.target.value.toUpperCase())}
                    placeholder="e.g. SYS_CBC_01"
                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-primary font-mono font-bold focus:ring-2 focus:ring-primary/20 outline-none text-sm transition-all shadow-xs"
                  />
                </div>

                {/* 3. Category */}
                <div className="space-y-2">
                  <label className="font-bold text-xs text-foreground block">Category / Department *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-medium focus:ring-2 focus:ring-primary/20 outline-none text-sm transition-all shadow-xs"
                  >
                    {standardCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                {/* 4. Price */}
                <div className="space-y-2">
                  <label className="font-bold text-xs text-foreground block">Standard Price (₹)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-3 text-muted-foreground font-bold text-sm">₹</span>
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="350"
                      className="w-full h-11 pl-9 pr-4 rounded-lg border border-border bg-background text-foreground font-mono font-bold focus:ring-2 focus:ring-primary/20 outline-none text-sm transition-all shadow-xs"
                    />
                  </div>
                </div>

                {/* 5. Report Format / Layout */}
                <div className="space-y-2">
                  <label className="font-bold text-xs text-foreground block">Result Layout Format</label>
                  <div className="grid grid-cols-2 gap-1.5 h-11 p-1 bg-muted/40 rounded-lg border border-border">
                    <button
                      type="button"
                      onClick={() => setReportFormat("standard")}
                      className={`h-full rounded-md text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        reportFormat === "standard"
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                      }`}
                    >
                      <Sliders className="h-3 w-3" />
                      <span>Parameters</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReportFormat("custom_editor");
                        if (!customLayout.trim() || customLayout === "<p></p>") {
                          const tmpl = getCustomEditorInitialTemplate({ name, category, field_type: "Custom Editor" });
                          setCustomLayout(tmpl);
                          latestLayoutRef.current = tmpl;
                        }
                        if (!interpretation.trim() || interpretation === "<p></p>") {
                          const cleanInterp = getClinicalInterpretation(name, "") || "";
                          setInterpretation(cleanInterp);
                          latestInterpretationRef.current = cleanInterp;
                        }
                      }}
                      className={`h-full rounded-md text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        reportFormat === "custom_editor"
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                      }`}
                    >
                      <FileText className="h-3 w-3" />
                      <span>Custom Table</span>
                    </button>
                  </div>
                </div>

                {/* Custom Category if other */}
                {category === "Other" && (
                  <div className="lg:col-span-5 space-y-2">
                    <label className="font-bold text-xs text-foreground block">Specify Department</label>
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Enter custom department"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground outline-none text-sm shadow-xs"
                    />
                  </div>
                )}

                {/* Auto Calculation Toggle (Clinical Formulas & AUTO Badge Control) */}
                {(() => {
                  const hasFormulaBackedParams =
                    isParamFormulaCalculated({ name, testCode } as any) ||
                    subTests.some(
                      (sub) =>
                        isParamFormulaCalculated({ name: sub.name, testCode } as any) ||
                        (Array.isArray(sub.subTests) &&
                          sub.subTests.some((ss) => isParamFormulaCalculated({ name: ss.name, testCode } as any)))
                    );

                  return (
                    <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/30 px-4 py-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-foreground">
                            Auto Calculation (Clinical Formulas)
                          </span>
                          {hasFormulaBackedParams && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                              Formula-Enabled Test
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {autoCalculationEnabled
                            ? "ON — Derived formula parameters auto-calculate and show the AUTO badge in Enter Results."
                            : "OFF — Automatic calculation is disabled and the AUTO badge is hidden in Enter Results."}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            autoCalculationEnabled ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                          }`}
                        >
                          {autoCalculationEnabled ? "ON" : "OFF"}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={autoCalculationEnabled}
                          aria-label="Toggle Auto Calculation"
                          data-testid="toggle-auto-calculation"
                          onClick={() => setAutoCalculationEnabled((prev) => !prev)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                            autoCalculationEnabled ? "bg-emerald-600" : "bg-muted-foreground/30"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition-transform ${
                              autoCalculationEnabled ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Billing-Only Toggle (Exclude from Enter Results & Report Printing) */}
                <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/30 px-4 py-3">
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-bold text-xs text-foreground block">
                      Billing Only (Exclude from Enter Results &amp; Reporting)
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      {excludeFromReporting
                        ? "ON — Billed normally in Registration & Invoices, hidden from Enter Results and Pathology Reports."
                        : "OFF — Shown in Enter Results & Reports (unless its entire department is excluded in Settings)."}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        excludeFromReporting ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
                      }`}
                    >
                      {excludeFromReporting ? "BILLING ONLY" : "REPORTABLE"}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={excludeFromReporting}
                      aria-label="Toggle Billing Only Exclude from Reporting"
                      data-testid="toggle-exclude-from-reporting"
                      onClick={() => setExcludeFromReporting((prev) => !prev)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        excludeFromReporting ? "bg-amber-600" : "bg-muted-foreground/30"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition-transform ${
                          excludeFromReporting ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Diagnostic Parameters Section OR Custom Table Layout Section */}
            {reportFormat === "custom_editor" ? (
              <div className="p-6 bg-card border border-border/80 rounded-xl shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span>2. Custom Table &amp; Report Layout</span>
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Antibiotic sensitivity table or custom report format. Changes made here or in fullscreen editor are saved permanently to Test Master on save.
                    </p>
                  </div>

                  <Button
                    type="button"
                    onClick={() => setLayoutModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-xs cursor-pointer self-start sm:self-auto"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>Open Fullscreen Editor</span>
                  </Button>
                </div>

                <div className="rounded-xl border border-border overflow-hidden bg-background">
                  <div className="p-2.5 px-4 bg-muted/30 border-b border-border/60 flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground flex items-center gap-2">
                      <span>Report Table &amp; Content Template:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setLayoutModalOpen(true)}
                      className="text-xs text-primary hover:underline font-semibold cursor-pointer"
                    >
                      Expand Fullscreen Editor ↗
                    </button>
                  </div>
                  <div className="p-3 min-h-[320px] max-h-[520px] overflow-y-auto">
                    <TipTapEditor
                      value={customLayout}
                      onChange={(html) => {
                        setCustomLayout(html);
                        latestLayoutRef.current = html;
                      }}
                      editorRef={tiptapLayoutRef}
                      hideHeader={false}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border/80 p-4 rounded-xl shadow-xs">
                  <div>
                    <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-primary" />
                      <span>2. Diagnostic Parameters & Reference Intervals ({subTests.length})</span>
                    </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Drag <GripVertical className="inline h-3.5 w-3.5 text-muted-foreground" /> or use arrows to re-order. Click "+ Sub-param" to create nested group parameters.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setExistingParamTargetParentIdx(null);
                      setExistingParamPickerOpen(true);
                    }}
                    className="rounded-lg px-3.5 py-2.5 border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>+ Pick Preloaded Parameter</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={handleAddSubTest}
                    className="rounded-lg px-4 py-2.5 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>+ Add Parameter</span>
                  </Button>
                </div>
              </div>

              {/* Parameter Cards with Drag & Drop & Sub-Parameters */}
              <div className="space-y-4">
                {subTests.map((sub, sIdx) => {
                  const isTextRange = sub.rangeType === "text";
                  const isCustomOptions = sub.valueType === "Custom Options";
                  const hasNested = sub.subTests && sub.subTests.length > 0;

                  return (
                    <div
                      key={sIdx}
                      draggable
                      onDragStart={(e) => handleDragStart(e, sIdx)}
                      onDragOver={(e) => handleDragOver(e, sIdx)}
                      onDragLeave={() => {
                        if (dragOverIndex === sIdx) setDragOverIndex(null);
                      }}
                      onDragEnd={handleDragEnd}
                      onDrop={(e) => handleDrop(e, sIdx)}
                      className={`p-4 sm:p-6 bg-card border rounded-xl shadow-xs space-y-4 transition-all relative ${
                        draggedIndex === sIdx
                          ? "opacity-50 border-2 border-primary/60 border-dashed bg-primary/5 shadow-inner"
                          : dragOverIndex === sIdx
                          ? "border-2 border-primary ring-2 ring-primary/25 bg-accent/20"
                          : "border-border/90 hover:border-primary/50"
                      }`}
                    >
                      {/* Row 1: Drag handle, Reorder Arrows, Number, Name, Unit, Value Type, Range Mode, Sub-param CTA, Delete */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
                        {/* Drag Handle & Parameter Name */}
                        <div className="lg:col-span-5 flex items-center gap-2.5">
                          <div className="flex items-center gap-0.5 text-muted-foreground">
                            <span className="cursor-grab active:cursor-grabbing p-1.5 hover:text-foreground" title="Drag to reorder">
                              <GripVertical className="h-4 w-4" />
                            </span>
                            <div className="flex flex-col">
                              <button
                                type="button"
                                disabled={sIdx === 0}
                                onClick={() => moveParameterUp(sIdx)}
                                className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                title="Move up"
                              >
                                <ChevronUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={sIdx === subTests.length - 1}
                                onClick={() => moveParameterDown(sIdx)}
                                className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                title="Move down"
                              >
                                <ChevronDown className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <span className="h-8 w-8 rounded-lg bg-primary/10 text-primary font-bold flex items-center justify-center text-xs shrink-0">
                            #{sIdx + 1}
                          </span>

                          <input
                            type="text"
                            required
                            value={sub.name}
                            onChange={(e) => handleSubTestChange(sIdx, "name", e.target.value)}
                            placeholder="Parameter Name (e.g. Hemoglobin / Differential Count)"
                            className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-semibold text-sm focus:ring-2 focus:ring-primary/20 outline-none shadow-xs"
                          />
                        </div>

                        {/* Unit Picker with Popover */}
                        <div className="lg:col-span-2 relative">
                          <input
                            type="text"
                            value={sub.unit}
                            onChange={(e) => handleSubTestChange(sIdx, "unit", e.target.value)}
                            placeholder="Unit (g/dL)"
                            className="w-full h-11 px-3.5 pr-8 rounded-lg border border-border bg-background text-foreground font-mono text-sm focus:ring-2 focus:ring-primary/20 outline-none shadow-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setActiveUnitDropdownId(activeUnitDropdownId === `p_${sIdx}` ? null : `p_${sIdx}`)}
                            className="absolute right-2.5 top-3.5 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>

                          {/* Unit Popover */}
                          {activeUnitDropdownId === `p_${sIdx}` && (
                            <div className="absolute z-50 right-0 top-12 w-72 bg-card border border-border rounded-xl shadow-2xl p-3 space-y-2 animate-fade-in">
                              <div className="flex items-center justify-between border-b border-border pb-1.5">
                                <span className="font-bold text-xs text-foreground">Select Clinical Unit</span>
                                <button onClick={() => setActiveUnitDropdownId(null)} className="text-xs text-muted-foreground">✕</button>
                              </div>
                              <div className="max-h-52 overflow-y-auto space-y-2.5 text-xs">
                                {Object.entries(CATEGORIZED_UNITS).map(([catName, unitList]) => (
                                  <div key={catName} className="space-y-1">
                                    <p className="font-bold text-[11px] uppercase text-muted-foreground">{catName}</p>
                                    <div className="flex flex-wrap gap-1">
                                      {unitList.map(u => (
                                        <button
                                          key={u}
                                          type="button"
                                          onClick={() => {
                                            handleSubTestChange(sIdx, "unit", u);
                                            setActiveUnitDropdownId(null);
                                          }}
                                          className="px-2 py-0.5 rounded bg-muted hover:bg-primary/10 hover:text-primary text-[11px] font-mono transition-colors cursor-pointer"
                                        >
                                          {u}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Value Input Type */}
                        <div className="lg:col-span-2">
                          <select
                            value={sub.valueType}
                            onChange={(e) => handleSubTestChange(sIdx, "valueType", e.target.value)}
                            className="w-full h-11 px-3.5 rounded-lg border border-border bg-background text-foreground font-medium text-xs focus:ring-2 focus:ring-primary/20 outline-none shadow-xs"
                          >
                            <option value="Numeric">Numeric Input</option>
                            <option value="Custom Options">Custom Options</option>
                            <option value="Text">Free Text / Paragraph</option>
                          </select>
                        </div>

                        {/* Range Mode Switch (Numeric vs Text) */}
                        <div className="lg:col-span-2 flex items-center bg-muted/60 p-1 rounded-lg border border-border/70 h-11">
                          <button
                            type="button"
                            onClick={() => handleSubTestChange(sIdx, "rangeType", "numeric")}
                            className={`flex-1 h-9 rounded-md text-xs font-bold transition-all cursor-pointer text-center flex items-center justify-center ${
                              !isTextRange ? "bg-background text-primary shadow-xs" : "text-muted-foreground"
                            }`}
                          >
                            Numeric
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSubTestChange(sIdx, "rangeType", "text")}
                            className={`flex-1 h-9 rounded-md text-xs font-bold transition-all cursor-pointer text-center flex items-center justify-center ${
                              isTextRange ? "bg-background text-primary shadow-xs" : "text-muted-foreground"
                            }`}
                          >
                            Text
                          </button>
                        </div>

                        {/* Delete */}
                        <div className="lg:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveSubTest(sIdx)}
                            className="p-2.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                            title="Delete parameter"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Method Selector & Action Buttons (Age bands, Custom Choices, Sub-param) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 pt-3 border-t border-border/50 text-xs items-center">
                        {/* Parameter Specific Method Selector with Dropdown */}
                        <div className={`${isCustomOptions ? "lg:col-span-4" : "lg:col-span-6"} sm:col-span-2 relative`}>
                          <input
                            type="text"
                            value={sub.method || ""}
                            onChange={(e) => handleSubTestChange(sIdx, "method", e.target.value)}
                            placeholder="Method / Analytical Technique (e.g. Automated Flow Cytometry / GOD-POD / CLIA)"
                            className="w-full h-11 px-4 pr-9 rounded-lg border border-border bg-background text-foreground text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 shadow-xs placeholder:text-muted-foreground/60"
                          />
                          <button
                            type="button"
                            onClick={() => setActiveMethodDropdownId(activeMethodDropdownId === `m_${sIdx}` ? null : `m_${sIdx}`)}
                            className="absolute right-3 top-3.5 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>

                          {/* Method Dropdown */}
                          {activeMethodDropdownId === `m_${sIdx}` && (
                            <div className="absolute z-50 left-0 right-0 top-12 bg-card border border-border rounded-xl shadow-2xl max-h-64 overflow-y-auto p-1.5 space-y-0.5 animate-fade-in">
                              {/* Quick Add Custom Method Sticky Bar */}
                              <div className="p-2 border-b border-border bg-muted/60 rounded-lg sticky top-0 z-10 space-y-1.5 mb-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-[11px] text-foreground flex items-center gap-1.5">
                                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                                    <span>+ Add Custom Method</span>
                                  </span>
                                  <span className="text-[11px] text-muted-foreground font-mono">Press Enter or Add</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={newMethodInput}
                                    onChange={(e) => setNewMethodInput(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleAddCustomMethod(newMethodInput, { parentIdx: sIdx });
                                        setActiveMethodDropdownId(null);
                                      }
                                    }}
                                    placeholder="e.g. Chemiluminescence / Western Blot..."
                                    className="flex-1 h-8 px-2.5 rounded-md border border-border bg-background text-xs outline-none focus:ring-1 focus:ring-primary font-medium"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleAddCustomMethod(newMethodInput, { parentIdx: sIdx });
                                      setActiveMethodDropdownId(null);
                                    }}
                                    className="px-3 h-8 rounded-md bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 cursor-pointer shrink-0 transition-colors"
                                  >
                                    + Add
                                  </button>
                                </div>
                              </div>

                              <div className="px-2 py-1 text-[11px] font-bold uppercase text-muted-foreground">
                                Available Methods ({allMethods.length})
                              </div>

                              {allMethods.map(m => (
                                <div
                                  key={m}
                                  onClick={() => {
                                    handleSubTestChange(sIdx, "method", m);
                                    setActiveMethodDropdownId(null);
                                  }}
                                  className="p-2 rounded-md hover:bg-muted cursor-pointer text-xs font-medium text-foreground transition-colors flex items-center justify-between"
                                >
                                  <span className="truncate">{m}</span>
                                  {customMethods.includes(m) && (
                                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold shrink-0 ml-2">
                                      Custom
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Custom Options Trigger if applicable */}
                        {isCustomOptions && (
                          <div className="lg:col-span-3 sm:col-span-1">
                            <button
                              type="button"
                              onClick={() => handleOpenCustomOptions(sIdx)}
                              className="w-full h-11 px-4 rounded-lg border border-primary/40 bg-primary/10 text-primary font-bold hover:bg-primary/20 flex items-center justify-between cursor-pointer transition-colors shadow-xs text-xs"
                            >
                              <span>Configure Choices ({(sub.customOptions || []).length})</span>
                              <Sliders className="h-4 w-4" />
                            </button>
                          </div>
                        )}

                        {/* Age Bands Button */}
                        <div className={`${isCustomOptions ? "lg:col-span-3" : "lg:col-span-3"} sm:col-span-1`}>
                          <button
                            type="button"
                            onClick={() => handleOpenAgeRanges(sIdx)}
                            className={`w-full h-11 px-4 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs ${
                              (sub.ageRanges || []).length > 0
                                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-border bg-background text-foreground hover:bg-muted/60"
                            }`}
                          >
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span>Age Intervals ({(sub.ageRanges || []).length})</span>
                          </button>
                        </div>

                        {/* Sub-param Add Button */}
                        <div className={`${isCustomOptions ? "lg:col-span-2" : "lg:col-span-3"} sm:col-span-1`}>
                          <button
                            type="button"
                            onClick={() => handleAddNestedSubTest(sIdx)}
                            className="w-full h-11 px-4 rounded-lg border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                            title="Add sub-parameter under this parameter"
                          >
                            <Plus className="h-4 w-4" />
                            <span>+ Add Sub-param</span>
                          </button>
                        </div>
                      </div>

                      {/* Row 3: Reference Intervals / Criteria */}
                      <div className="pt-3 border-t border-border/50">
                        {isTextRange ? (
                          /* Text / Paragraph Normal Range */
                          <div className="space-y-2">
                            <label className="font-bold text-foreground text-xs block">
                              Text / Paragraph Normal Reference Criteria (e.g. "&lt; 200 mg/dL (Desirable)", "Non-Reactive for Antibodies", "Negative")
                            </label>
                            <textarea
                              rows={2}
                              value={sub.textRefRange}
                              onChange={(e) => handleSubTestChange(sIdx, "textRefRange", e.target.value)}
                              placeholder="Enter multi-line descriptive normal range criteria..."
                              className="w-full p-3.5 rounded-lg border border-border bg-background text-foreground font-mono text-sm outline-none focus:ring-2 focus:ring-primary/20 shadow-xs"
                            />
                          </div>
                        ) : (
                          /* Numeric Reference Intervals */
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <label className="font-bold text-foreground text-xs">
                                Standard Reference Interval ({sub.unit || "unit"})
                              </label>
                              {/* Gender Specific Switch */}
                              <div className="flex items-center gap-4 text-xs font-semibold">
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="radio"
                                    name={`fs_gender_${sIdx}`}
                                    checked={sub.genderRefType === "BOTH"}
                                    onChange={() => handleSubTestChange(sIdx, "genderRefType", "BOTH")}
                                  />
                                  <span>General (Both)</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="radio"
                                    name={`fs_gender_${sIdx}`}
                                    checked={sub.genderRefType === "GENDER_SPECIFIC"}
                                    onChange={() => handleSubTestChange(sIdx, "genderRefType", "GENDER_SPECIFIC")}
                                  />
                                  <span>Gender-Specific (Male / Female)</span>
                                </label>
                              </div>
                            </div>

                            {sub.genderRefType === "BOTH" ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                                <div className="space-y-1.5">
                                  <span className="text-xs text-muted-foreground font-bold">Min Normal</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={sub.refRangeMin}
                                    onChange={(e) => handleSubTestChange(sIdx, "refRangeMin", e.target.value)}
                                    placeholder="e.g. 13.0"
                                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-mono text-sm font-semibold outline-none shadow-xs"
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <span className="text-xs text-muted-foreground font-bold">Max Normal</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={sub.refRangeMax}
                                    onChange={(e) => handleSubTestChange(sIdx, "refRangeMax", e.target.value)}
                                    placeholder="e.g. 17.0"
                                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-mono text-sm font-semibold outline-none shadow-xs"
                                  />
                                </div>
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
                                <div className="space-y-1.5">
                                  <span className="text-xs text-blue-600 font-bold">Male Min</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={sub.refRangeMinMale}
                                    onChange={(e) => handleSubTestChange(sIdx, "refRangeMinMale", e.target.value)}
                                    placeholder="13.8"
                                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-mono text-sm font-semibold outline-none shadow-xs"
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <span className="text-xs text-blue-600 font-bold">Male Max</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={sub.refRangeMaxMale}
                                    onChange={(e) => handleSubTestChange(sIdx, "refRangeMaxMale", e.target.value)}
                                    placeholder="17.2"
                                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-mono text-sm font-semibold outline-none shadow-xs"
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <span className="text-xs text-pink-600 font-bold">Female Min</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={sub.refRangeMinFemale}
                                    onChange={(e) => handleSubTestChange(sIdx, "refRangeMinFemale", e.target.value)}
                                    placeholder="12.1"
                                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-mono text-sm font-semibold outline-none shadow-xs"
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <span className="text-xs text-pink-600 font-bold">Female Max</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={sub.refRangeMaxFemale}
                                    onChange={(e) => handleSubTestChange(sIdx, "refRangeMaxFemale", e.target.value)}
                                    placeholder="15.1"
                                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground font-mono text-sm font-semibold outline-none shadow-xs"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Nested Sub-parameters List if any */}
                      {hasNested && (
                        <div className="mt-4 pt-4 border-t-2 border-primary/20 pl-4 sm:pl-8 space-y-3 bg-muted/20 p-4 rounded-xl">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-foreground uppercase tracking-wider flex items-center gap-1.5">
                              <CornerDownRight className="h-4 w-4 text-primary" />
                              <span>Sub-Parameters of {sub.name || `Parameter #${sIdx + 1}`} ({sub.subTests!.length})</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setExistingParamTargetParentIdx(sIdx);
                                  setExistingParamPickerOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-lg border border-primary/40 bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 flex items-center gap-1 cursor-pointer shadow-xs"
                              >
                                <Search className="h-3.5 w-3.5" />
                                <span>+ Pick Existing</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddNestedSubTest(sIdx)}
                                className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 flex items-center gap-1 cursor-pointer shadow-xs"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>+ Add Sub-parameter</span>
                              </button>
                            </div>
                          </div>

                          <div className="space-y-3">
                            {sub.subTests!.map((nested, nIdx) => (
                              <div key={nIdx} className="p-4 rounded-lg bg-card border border-border shadow-xs space-y-2.5">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                                  <div className="sm:col-span-4 flex items-center gap-2">
                                    <span className="px-2 py-1 rounded bg-muted text-xs font-mono font-bold text-muted-foreground">
                                      {sIdx + 1}.{nIdx + 1}
                                    </span>
                                    <input
                                      type="text"
                                      required
                                      value={nested.name}
                                      onChange={(e) => handleNestedSubTestChange(sIdx, nIdx, "name", e.target.value)}
                                      placeholder="Sub-param Name (e.g. Neutrophils)"
                                      className="w-full h-10 px-3.5 rounded-lg border border-border bg-background text-sm font-semibold shadow-xs"
                                    />
                                  </div>

                                  <div className="sm:col-span-2">
                                    <input
                                      type="text"
                                      value={nested.unit}
                                      onChange={(e) => handleNestedSubTestChange(sIdx, nIdx, "unit", e.target.value)}
                                      placeholder="Unit (%)"
                                      className="w-full h-10 px-3 rounded-lg border border-border bg-background text-xs font-mono shadow-xs"
                                    />
                                  </div>

                                  <div className="sm:col-span-3 relative">
                                    <input
                                      type="text"
                                      value={nested.method || ""}
                                      onChange={(e) => handleNestedSubTestChange(sIdx, nIdx, "method", e.target.value)}
                                      placeholder="Method (Optional)"
                                      className="w-full h-10 px-3 pr-7 rounded-lg border border-border bg-background text-xs shadow-xs"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setActiveMethodDropdownId(activeMethodDropdownId === `m_${sIdx}_${nIdx}` ? null : `m_${sIdx}_${nIdx}`)}
                                      className="absolute right-2 top-3 text-muted-foreground hover:text-foreground cursor-pointer"
                                    >
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    </button>

                                    {activeMethodDropdownId === `m_${sIdx}_${nIdx}` && (
                                      <div className="absolute z-50 left-0 right-0 top-11 bg-card border border-border rounded-xl shadow-2xl max-h-56 overflow-y-auto p-1.5 space-y-0.5 animate-fade-in text-xs">
                                        <div className="p-2 border-b border-border bg-muted/60 rounded-lg sticky top-0 z-10 space-y-1.5 mb-1">
                                          <div className="flex items-center justify-between">
                                            <span className="font-bold text-[11px] text-foreground flex items-center gap-1">
                                              <Sparkles className="h-3 w-3 text-primary" />
                                              <span>+ Add Method</span>
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1">
                                            <input
                                              type="text"
                                              value={newMethodInput}
                                              onChange={(e) => setNewMethodInput(e.target.value)}
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  e.preventDefault();
                                                  e.stopPropagation();
                                                  handleAddCustomMethod(newMethodInput, { parentIdx: sIdx, subIdx: nIdx });
                                                  setActiveMethodDropdownId(null);
                                                }
                                              }}
                                              placeholder="New method..."
                                              className="flex-1 h-7 px-2 rounded-md border border-border bg-background text-[11px] outline-none"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => {
                                                handleAddCustomMethod(newMethodInput, { parentIdx: sIdx, subIdx: nIdx });
                                                setActiveMethodDropdownId(null);
                                              }}
                                              className="px-2 h-7 rounded-md bg-primary text-primary-foreground font-bold text-[11px] hover:bg-primary/90 cursor-pointer shrink-0"
                                            >
                                              Add
                                            </button>
                                          </div>
                                        </div>

                                        {allMethods.map(m => (
                                          <div
                                            key={m}
                                            onClick={() => {
                                              handleNestedSubTestChange(sIdx, nIdx, "method", m);
                                              setActiveMethodDropdownId(null);
                                            }}
                                            className="p-1.5 rounded-md hover:bg-muted cursor-pointer text-xs font-medium text-foreground transition-colors flex items-center justify-between"
                                          >
                                            <span className="truncate">{m}</span>
                                            {customMethods.includes(m) && (
                                              <span className="text-[11px] px-1 py-0.5 rounded bg-primary/10 text-primary font-bold shrink-0 ml-1">
                                                Custom
                                              </span>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="sm:col-span-2 flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      step="any"
                                      value={nested.refRangeMin}
                                      onChange={(e) => handleNestedSubTestChange(sIdx, nIdx, "refRangeMin", e.target.value)}
                                      placeholder="Min"
                                      className="w-full h-10 px-2.5 rounded-lg border border-border bg-background text-xs font-mono text-center shadow-xs"
                                    />
                                    <span>-</span>
                                    <input
                                      type="number"
                                      step="any"
                                      value={nested.refRangeMax}
                                      onChange={(e) => handleNestedSubTestChange(sIdx, nIdx, "refRangeMax", e.target.value)}
                                      placeholder="Max"
                                      className="w-full h-10 px-2.5 rounded-lg border border-border bg-background text-xs font-mono text-center shadow-xs"
                                    />
                                  </div>

                                  <div className="sm:col-span-1 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveNestedSubTest(sIdx, nIdx)}
                                      className="p-2 text-muted-foreground hover:text-destructive cursor-pointer"
                                      title="Delete sub-parameter"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={subtestsEndRef} />
              </div>
            </div>
            )}
          </div>

          {/* Bottom Action Footer Bar */}
          <div className="min-h-14 sm:min-h-16 py-2 sm:py-0 border-t border-border/80 bg-card px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-muted-foreground min-w-0">
              <div className="flex items-center gap-1.5 truncate">
                {reportFormat === "custom_editor" ? (
                  <span className="font-semibold text-primary truncate">Custom Table Mode</span>
                ) : (
                  <span className="font-semibold whitespace-nowrap">{subTests.length} Param{subTests.length !== 1 ? "s" : ""}</span>
                )}
                <span>•</span>
                <span className="font-semibold text-foreground truncate">
                  {category === "Other" && customCategory ? customCategory : category}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Desktop Secondary Action Buttons (>= sm) */}
              <div className="hidden sm:flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  disabled={saving}
                  className="rounded-lg px-3 sm:px-4 h-8 sm:h-10 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>

                {reportFormat === "custom_editor" && (
                  <button
                    type="button"
                    onClick={() => setLayoutModalOpen(true)}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-lg border border-primary/40 bg-primary/10 text-xs font-bold text-primary hover:bg-primary/20 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <FileText className="h-3.5 sm:h-4 w-3.5 sm:w-4 text-primary" />
                    <span>Customize Table Layout</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setNotesModalOpen(true)}
                  disabled={saving}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer shadow-xs disabled:opacity-50 ${
                    isMeaningfulContent(latestInterpretationRef.current || interpretation)
                      ? "border-blue-500/50 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/30"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  }`}
                  title="Configure or generate clinical interpretation and diagnostic remarks"
                >
                  <FileText className="h-3.5 sm:h-4 w-3.5 sm:w-4 text-blue-500" />
                  <span>
                    {isMeaningfulContent(latestInterpretationRef.current || interpretation)
                      ? "Clinical Interpretation ✓"
                      : "Clinical Interpretation"}
                  </span>
                </button>
              </div>

              {/* Mobile Three-Dots Dropdown (< sm) */}
              <div className="flex sm:hidden">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="p-2 rounded-lg border border-border/80 bg-background text-muted-foreground hover:text-foreground cursor-pointer"
                      title="More options"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem
                      onClick={() => setNotesModalOpen(true)}
                      className="gap-2 text-xs cursor-pointer font-medium"
                    >
                      <FileText className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                      <span className="truncate">
                        {isMeaningfulContent(latestInterpretationRef.current || interpretation)
                          ? "Clinical Interpretation ✓"
                          : "Clinical Interpretation"}
                      </span>
                    </DropdownMenuItem>

                    {reportFormat === "custom_editor" && (
                      <DropdownMenuItem
                        onClick={() => setLayoutModalOpen(true)}
                        className="gap-2 text-xs cursor-pointer font-medium"
                      >
                        <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span>Customize Table Layout</span>
                      </DropdownMenuItem>
                    )}

                    <DropdownMenuItem onClick={handleOpenLivePreview} className="gap-2 text-xs cursor-pointer">
                      <Eye className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      <span>Live Preview</span>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => setDialogOpen(false)}
                      className="gap-2 text-xs cursor-pointer text-muted-foreground"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                      <span>Cancel &amp; Close</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Primary Action Button (Always visible on all screen sizes) */}
              <Button
                type="button"
                onClick={handleSaveTest}
                disabled={saving}
                className="rounded-lg px-3 sm:px-6 h-8 sm:h-10 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-md flex items-center gap-1.5 sm:gap-2 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {saving ? <Loader2 className="h-3.5 sm:h-4 w-3.5 sm:w-4 animate-spin" /> : <Check className="h-3.5 sm:h-4 w-3.5 sm:w-4" />}
                <span>{saving ? "Saving..." : (editingTest ? "Save Changes" : "Create Test")}</span>
              </Button>
            </div>
          </div>

          {/* Saving Progress Overlay */}
          {saving && (
            <div className="absolute inset-0 bg-background/80 flex flex-col items-center justify-center gap-3 z-50">
              <div className="p-6 bg-card border border-border shadow-2xl rounded-2xl flex flex-col items-center gap-3 max-w-xs text-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <div>
                  <p className="text-sm font-bold text-foreground">Saving Test Changes</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Updating parameters and database records...</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          HORIZONTAL / LANDSCAPE CUSTOM OPTIONS MODAL DIALOG
      ========================================================================= */}
      <Dialog open={customOptionsModalOpen} onOpenChange={setCustomOptionsModalOpen}>
        <DialogContent className="max-w-4xl w-full p-0 gap-0 overflow-hidden rounded-2xl border-border/80 shadow-2xl bg-card" hideClose>
          <div className="p-4 px-6 border-b border-border/80 bg-card flex items-center justify-between">
            <div>
              <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Sliders className="h-4 w-4 text-primary" />
                <span>Configure Qualitative Dropdown Options</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Select pre-built clinical choice sets or define custom qualitative values.
              </DialogDescription>
            </div>
            <button
              onClick={() => setCustomOptionsModalOpen(false)}
              className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted transition-colors cursor-pointer border border-border/70 shadow-xs"
              title="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 max-h-[75vh] overflow-y-auto">
            {/* Left Pane: Quick Pre-built Packs */}
            <div className="md:col-span-6 space-y-3 border-r border-border/70 pr-4">
              <p className="font-bold text-xs text-foreground uppercase tracking-wider">
                ⚡ Quick Clinical Preset Packs
              </p>
              <div className="space-y-2">
                {QUICK_OPTION_PRESETS.map((p, pIdx) => (
                  <div
                    key={pIdx}
                    onClick={() => handleApplyPreset(p.options)}
                    className="p-3 rounded-lg border border-border/80 bg-card hover:border-primary/50 hover:bg-muted/40 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-foreground group-hover:text-primary transition-colors">
                        {p.title}
                      </span>
                      <span className="text-[11px] font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                        Apply &rarr;
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{p.desc}</p>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {p.options.map(opt => (
                        <span key={opt} className="px-2 py-0.5 rounded bg-muted text-[11px] font-mono text-muted-foreground">
                          {opt}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Pane: Active Selected Choices */}
            <div className="md:col-span-6 space-y-4">
              <div>
                <p className="font-bold text-xs text-foreground uppercase tracking-wider">
                  Active Options List ({tempCustomOptions.length})
                </p>
                <p className="text-xs text-muted-foreground">
                  These choices will be displayed as a dropdown when entering results.
                </p>
              </div>

              {/* Add custom input */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newOptionInput}
                  onChange={(e) => setNewOptionInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddCustomOption(); } }}
                  placeholder="Type new option (e.g. 2+ (100 mg/dL))..."
                  className="flex-1 h-10 px-3.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
                />
                <Button
                  type="button"
                  onClick={handleAddCustomOption}
                  className="rounded-lg px-4 h-10 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
                >
                  Add
                </Button>
              </div>

              {/* Active Badges */}
              <div className="min-h-[140px] p-3 rounded-lg bg-muted/30 border border-border/70 flex flex-wrap gap-1.5 items-start content-start">
                {tempCustomOptions.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic m-auto">No options added yet. Click a preset pack or type above.</p>
                ) : (
                  tempCustomOptions.map((opt, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-card border border-border shadow-xs text-xs font-semibold text-foreground"
                    >
                      <span>{opt}</span>
                      <button
                        type="button"
                        onClick={() => setTempCustomOptions(prev => prev.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive text-xs cursor-pointer"
                      >
                        ✕
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="p-4 px-6 border-t border-border bg-muted/30 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCustomOptionsModalOpen(false)}
              className="rounded-lg px-4 text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveCustomOptions}
              className="rounded-lg px-6 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
            >
              Save Options
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          HORIZONTAL / LANDSCAPE AGE-BASED REFERENCE RANGES DIALOG
      ========================================================================= */}
      <Dialog open={ageRangeModalOpen} onOpenChange={setAgeRangeModalOpen}>
        <DialogContent className="max-w-4xl w-full p-0 gap-0 overflow-hidden rounded-2xl border-border/80 shadow-2xl bg-card" hideClose>
          <div className="p-4 px-6 border-b border-border/80 bg-card flex items-center justify-between">
            <div>
              <DialogTitle className="font-display text-base font-bold text-foreground flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                <span>Age-Graded Reference Ranges (Newborn, Child, Adult, Senior)</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Standard age intervals automatically pre-configured. Edit values or adjust age spans.
              </DialogDescription>
            </div>
            <button
              onClick={() => setAgeRangeModalOpen(false)}
              className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted transition-colors cursor-pointer border border-border/70 shadow-xs"
              title="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={handleAddAgeRangeStage}
                  className="rounded-lg px-3.5 py-2 text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ Add Age Stage</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddAgeRangeGenderPair}
                  className="rounded-lg px-3.5 py-2 text-xs font-bold border-primary/40 bg-primary/5 text-primary hover:bg-primary/15 cursor-pointer flex items-center gap-1.5"
                  title="Adds both Male and Female rows for an age group"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ Add Male &amp; Female Pair</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleLoadStandardAgeStages}
                  className="rounded-lg px-3.5 py-2 text-xs font-bold border-border text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Reset Standard (6)</span>
                </Button>
              </div>

              <span className="text-xs text-muted-foreground font-medium">
                {tempAgeRanges.length} Age Stages Active
              </span>
            </div>

            <div className="space-y-2.5">
              {tempAgeRanges.map((band, bIdx) => (
                <div key={band.id || bIdx} className="p-3.5 rounded-lg bg-card border border-border shadow-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    {/* Stage Name */}
                    <div className="sm:col-span-3 space-y-1.5">
                      <label className="font-bold text-[11px] text-muted-foreground uppercase">Stage / Name</label>
                      <input
                        type="text"
                        value={band.stageName}
                        onChange={(e) => {
                          const updated = [...tempAgeRanges];
                          updated[bIdx].stageName = e.target.value;
                          setTempAgeRanges(updated);
                        }}
                        placeholder="e.g. Newborn"
                        className="w-full h-10 px-3 rounded-lg border border-border bg-background font-bold text-xs shadow-xs"
                      />
                    </div>

                    {/* Age Span */}
                    <div className="sm:col-span-4 space-y-1.5">
                      <label className="font-bold text-[11px] text-muted-foreground uppercase">Age Span (From - To)</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          value={band.minAge}
                          onChange={(e) => {
                            const updated = [...tempAgeRanges];
                            updated[bIdx].minAge = Number(e.target.value);
                            setTempAgeRanges(updated);
                          }}
                          className="w-16 h-10 px-2.5 rounded-lg border border-border bg-background font-mono text-center text-xs shadow-xs"
                        />
                        <span className="text-muted-foreground font-semibold">to</span>
                        <input
                          type="number"
                          min="0"
                          value={band.maxAge}
                          onChange={(e) => {
                            const updated = [...tempAgeRanges];
                            updated[bIdx].maxAge = Number(e.target.value);
                            setTempAgeRanges(updated);
                          }}
                          className="w-16 h-10 px-2.5 rounded-lg border border-border bg-background font-mono text-center text-xs shadow-xs"
                        />
                        <select
                          value={band.ageUnit}
                          onChange={(e) => {
                            const updated = [...tempAgeRanges];
                            updated[bIdx].ageUnit = e.target.value as any;
                            setTempAgeRanges(updated);
                          }}
                          className="h-10 px-3 rounded-lg border border-border bg-background text-xs font-semibold shadow-xs"
                        >
                          <option value="days">Days</option>
                          <option value="months">Months</option>
                          <option value="years">Years</option>
                        </select>
                      </div>
                    </div>

                    {/* Gender */}
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="font-bold text-[11px] text-muted-foreground uppercase">Gender</label>
                      <select
                        value={band.gender}
                        onChange={(e) => {
                          const updated = [...tempAgeRanges];
                          updated[bIdx].gender = e.target.value as any;
                          setTempAgeRanges(updated);
                        }}
                        className="w-full h-10 px-3 rounded-lg border border-border bg-background text-xs font-medium shadow-xs"
                      >
                        <option value="BOTH">Both (M/F)</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                      </select>
                    </div>

                    {/* Range Min & Max */}
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="font-bold text-[11px] text-muted-foreground uppercase">Ref Range</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={band.refMin || ""}
                          onChange={(e) => {
                            const updated = [...tempAgeRanges];
                            updated[bIdx].refMin = e.target.value;
                            setTempAgeRanges(updated);
                          }}
                          placeholder="Min"
                          className="w-16 h-10 px-2 rounded-lg border border-border bg-background font-mono text-xs text-center shadow-xs"
                        />
                        <span className="font-bold text-muted-foreground">-</span>
                        <input
                          type="text"
                          value={band.refMax || ""}
                          onChange={(e) => {
                            const updated = [...tempAgeRanges];
                            updated[bIdx].refMax = e.target.value;
                            setTempAgeRanges(updated);
                          }}
                          placeholder="Max"
                          className="w-16 h-10 px-2 rounded-lg border border-border bg-background font-mono text-xs text-center shadow-xs"
                        />
                      </div>
                    </div>

                    {/* Delete */}
                    <div className="sm:col-span-1 flex justify-end pt-4 sm:pt-0">
                      <button
                        type="button"
                        onClick={() => setTempAgeRanges(prev => prev.filter((_, i) => i !== bIdx))}
                        className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={handleAddAgeRangeStage}
                className="w-full py-2.5 rounded-xl border border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 text-primary font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ Add Another Custom Age Stage (Days / Months / Years)</span>
              </button>
            </div>
          </div>

          <div className="p-4 px-6 border-t border-border bg-muted/30 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAgeRangeModalOpen(false)}
              className="rounded-lg px-4 text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveAgeRanges}
              className="rounded-lg px-6 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
            >
              Save Age Intervals
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preloaded / Existing Parameter Picker Modal */}
      <ExistingParameterPickerModal
        isOpen={existingParamPickerOpen}
        onClose={() => setExistingParamPickerOpen(false)}
        tests={tests}
        onImport={handleImportExistingParameters}
        title={
          existingParamTargetParentIdx !== null
            ? "Pick Existing Sub-Parameters"
            : "Pick Preloaded / Existing Parameters"
        }
      />

      {/* =========================================================================
          FULLSCREEN CUSTOM TABLE & REPORT LAYOUT MODAL
      ========================================================================= */}
      <Dialog open={layoutModalOpen} onOpenChange={setLayoutModalOpen}>
        <DialogContent className="max-w-6xl w-[95vw] h-[88vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border-border/80 shadow-2xl bg-card">
          <div className="p-4 px-6 border-b border-border/80 bg-card flex items-center justify-between shrink-0">
            <div>
              <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <span>Custom Table &amp; Report Layout: {name || "Test"}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Design or customize the result entry table, antibiotic sensitivity grid, or clinical format.
              </DialogDescription>
            </div>
            <button
              onClick={() => setLayoutModalOpen(false)}
              className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted transition-colors cursor-pointer border border-border/70 shadow-xs"
              title="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 flex-1 overflow-y-auto bg-muted/10">
            <div className="space-y-2 h-full flex flex-col">
              <div className="flex items-center justify-between shrink-0">
                <label className="font-bold text-xs text-foreground block">
                  Report Table &amp; Content Template:
                </label>
                <span className="text-[11px] text-muted-foreground">
                  This table format will be used for entering patient test results.
                </span>
              </div>
              <div className="bg-white dark:bg-zinc-950 rounded-xl border border-border overflow-hidden flex-1 shadow-sm">
                <TipTapEditor
                  value={customLayout}
                  onChange={(html) => {
                    setCustomLayout(html);
                    latestLayoutRef.current = html;
                  }}
                  editorRef={tiptapLayoutRef}
                  hideHeader={false}
                />
              </div>
            </div>
          </div>

          <div className="p-4 px-6 border-t border-border bg-muted/30 flex items-center justify-between shrink-0">
            <span className="text-[11px] text-muted-foreground">
              Layout changes are saved permanently to this test template.
            </span>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLayoutModalOpen(false)}
                className="rounded-xl px-5 h-10 text-xs font-semibold cursor-pointer"
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  const safeHtml = getSafeEditorHtml(tiptapLayoutRef) || latestLayoutRef.current || customLayout || "";
                  setCustomLayout(safeHtml);
                  latestLayoutRef.current = safeHtml;
                  setLayoutModalOpen(false);

                  if (editingTest) {
                    try {
                      const testIdentifier = editingTest.id || editingTest.testCode;
                      setEditingTest(prev => prev ? {
                        ...prev,
                        customLayout: safeHtml,
                        custom_layout: safeHtml,
                        fieldType: "Custom Editor",
                        field_type: "Custom Editor",
                      } : null);

                      setReportFormat("custom_editor");

                      await fetchFromLaravel(`/tests/${testIdentifier}`, {
                        method: "PUT",
                        body: JSON.stringify({
                          custom_layout: safeHtml,
                          field_type: "Custom Editor",
                          sub_tests: [],
                          is_json_override: true,
                        }),
                      });

                      setTests(prev => prev.map(t => (t.id === testIdentifier || t.testCode === testIdentifier) ? {
                        ...t,
                        customLayout: safeHtml,
                        custom_layout: safeHtml,
                        fieldType: "Custom Editor",
                        field_type: "Custom Editor",
                        subTests: [],
                      } : t));

                      toast.success("Custom table layout saved instantly!");
                      await fetchTests(true);
                    } catch (e: any) {
                      console.error("Auto save layout error:", e);
                      toast.error("Failed to auto-save layout: " + (e.message || "Unknown error"));
                    }
                  }
                }}
                className="rounded-xl px-7 h-10 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-sm"
              >
                Done / Save Layout
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          RICH TIPTAP CLINICAL INTERPRETATION MODAL
      ========================================================================= */}
      <Dialog open={notesModalOpen} onOpenChange={setNotesModalOpen}>
        <DialogContent className="inset-0 top-0 left-0 translate-x-0 translate-y-0 sm:top-[50%] sm:left-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] w-full max-w-full sm:max-w-6xl sm:w-[95vw] h-[100dvh] sm:h-[88vh] max-h-[100dvh] sm:max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden rounded-none sm:rounded-2xl border-0 sm:border border-border/80 shadow-2xl bg-card" hideClose>
          <div className="pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-3.5 sm:p-4 px-4 sm:px-6 border-b border-border/80 bg-card flex items-center justify-between shrink-0">
            <div className="min-w-0 pr-2">
              <DialogTitle className="text-sm sm:text-base font-bold text-foreground flex items-center gap-1.5 sm:gap-2 truncate">
                <FileText className="h-4 w-4 text-primary shrink-0" />
                <span className="truncate">Clinical Interpretation: {name || "Main Test"}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground hidden sm:block">
                Diagnostic guidelines, biological reference intervals, and pathological interpretation printed on patient reports.
              </DialogDescription>
            </div>
            <button
              onClick={() => {
                const safeHtml = pickBestHtml(getSafeEditorHtml(tiptapInterpRef), latestInterpretationRef.current, interpretation);
                if (safeHtml) {
                  setInterpretation(safeHtml);
                  latestInterpretationRef.current = safeHtml;
                }
                setNotesModalOpen(false);
              }}
              className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted transition-colors cursor-pointer border border-border/70 shadow-xs shrink-0"
              title="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3.5 sm:p-6 flex-1 overflow-y-auto bg-muted/10">
            <div className="space-y-2 h-full flex flex-col">
              <div className="flex items-center justify-between shrink-0">
                <label className="font-bold text-xs text-foreground block">
                  Diagnostic Significance &amp; Pathological Guidelines:
                </label>
                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                  Reference tables and clinical remarks will appear directly in patient reports
                </span>
              </div>
              <div className="bg-white dark:bg-zinc-950 rounded-xl border border-border overflow-hidden flex-1 shadow-sm">
                <TipTapEditor
                  value={interpretation}
                  onChange={(html) => {
                    setInterpretation(html);
                    latestInterpretationRef.current = html;
                  }}
                  editorRef={tiptapInterpRef}
                  hideHeader={true}
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 sm:p-4 px-4 sm:px-6 border-t border-border bg-muted/30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
            <span className="text-[10.5px] sm:text-[11px] text-muted-foreground hidden sm:inline">
              Clinical interpretation is automatically appended to patient diagnostic reports when enabled.
            </span>
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleAiGenerateInterpretation}
                disabled={generatingAiInterpretation}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-purple-500/40 bg-purple-50 hover:bg-purple-100/80 dark:bg-purple-950/30 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Generate comprehensive clinical interpretation with reference table using AI"
              >
                {generatingAiInterpretation ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600 dark:text-purple-400" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                )}
                <span>{generatingAiInterpretation ? "Generating..." : "AI Generate Interpretation"}</span>
              </button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const safeHtml = pickBestHtml(getSafeEditorHtml(tiptapInterpRef), latestInterpretationRef.current, interpretation);
                  if (safeHtml) {
                    setInterpretation(safeHtml);
                    latestInterpretationRef.current = safeHtml;
                  }
                  setNotesModalOpen(false);
                }}
                className="flex-1 sm:flex-initial rounded-xl px-4 sm:px-5 h-9 sm:h-10 text-xs font-semibold cursor-pointer justify-center"
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  const safeHtml = pickBestHtml(getSafeEditorHtml(tiptapInterpRef), latestInterpretationRef.current, interpretation);
                  setInterpretation(safeHtml);
                  latestInterpretationRef.current = safeHtml;
                  setNotesModalOpen(false);

                  if (editingTest) {
                    try {
                      const testIdentifier = editingTest.id || editingTest.testCode;
                      setEditingTest(prev => prev ? {
                        ...prev,
                        interpretation: safeHtml,
                      } : null);

                      await fetchFromLaravel(`/tests/${testIdentifier}`, {
                        method: "PUT",
                        body: JSON.stringify({
                          interpretation: safeHtml,
                          is_json_override: true,
                        }),
                      });

                      setTests(prev => prev.map(t => (t.id === testIdentifier || t.testCode === testIdentifier) ? {
                        ...t,
                        interpretation: safeHtml,
                      } : t));

                      toast.success("Clinical interpretation saved to database!");
                      await fetchTests(true);
                    } catch (e: any) {
                      console.error("Auto save interpretation error:", e);
                      toast.error("Failed to auto-save interpretation: " + (e.message || "Unknown error"));
                    }
                  } else {
                    toast.success("Interpretation saved to test form! Click 'Create Test' to save the complete test.");
                  }
                }}
                className="w-full sm:w-auto rounded-xl px-5 sm:px-7 h-9 sm:h-10 bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-sm justify-center"
              >
                Done / Save Interpretation
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="max-w-md w-full p-6 rounded-xl">
          <DialogTitle className="text-lg font-bold text-destructive flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            <span>Confirm Test Deletion</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Are you sure you want to permanently delete <strong>{deleteTarget?.name}</strong>? This action cannot be undone.
          </DialogDescription>
          <div className="flex justify-end gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="rounded-lg text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDeleteTest}
              className="rounded-lg text-xs font-bold cursor-pointer"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete Test"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          LIVE SAMPLE PATIENT REPORT PREVIEW MODAL
      ========================================================================= */}
      {sampleReportData && (
        <PrintPreviewDialog
          open={samplePreviewOpen}
          onOpenChange={setSamplePreviewOpen}
          report={sampleReportData}
          hideWhatsApp={true}
          hideSmartReport={true}
          onLayoutSaved={async () => {
            clearApiCache("/tests");
            clearApiCache("/reports");
            const fresh = await fetchTests(true);
            if (activePreviewTest && Array.isArray(fresh)) {
              const updated = fresh.find((t: any) =>
                t.id === activePreviewTest.id ||
                (t.testCode && t.testCode === activePreviewTest.testCode) ||
                t.name === activePreviewTest.name
              );
              if (updated) {
                setActivePreviewTest(updated);
                handleOpenSampleReport(updated);
              }
            }
          }}
        />
      )}
    </div>
  );
}
