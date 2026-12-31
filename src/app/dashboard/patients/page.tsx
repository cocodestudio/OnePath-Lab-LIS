"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import Search from "@icons-d2/react/icons/magnifier-linear";
import User from "@icons-d2/react/icons/user-linear";
import Eye from "@icons-d2/react/icons/eye-linear";
import Edit2 from "@icons-d2/react/icons/pen-linear";
import Ban from "@icons-d2/react/icons/forbidden-circle-linear";
import AlertOctagon from "@icons-d2/react/icons/danger-triangle-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import X from "@icons-d2/react/icons/close-linear";
import MapPin from "@icons-d2/react/icons/map-point-linear";
import Stethoscope from "@icons-d2/react/icons/stethoscope-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import ChevronLeft from "@icons-d2/react/icons/alt-arrow-left-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import Barcode from "@icons-d2/react/icons/barcode-linear";
import Copy from "@icons-d2/react/icons/copy-linear";
import Check from "@icons-d2/react/icons/check-linear";
import TestTube2 from "@icons-d2/react/vadivam/icons/test-tube";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";
import Activity from "@icons-d2/react/vadivam/icons/activity";
import Printer from "@icons-d2/react/icons/printer-linear";
import MoreVertical from "@icons-d2/react/icons/menu-dots-vertical-linear";
import Edit3 from "@icons-d2/react/icons/pen-2-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { fetchFromLaravel, getStoredToken, getAuthBaseUrl, updateStoredUser } from "@/lib/api-client";
import { isReadOnlyUser } from "@/lib/rbac-modules";
import { hasPermission } from "@/lib/permissions";
import { ALL_DESIGNATIONS } from "@/lib/report-settings";
import { BarcodeSVG } from "@/components/barcode-svg";
import {
  printBarcodeLabels,
  getSavedThermalLabelPreset,
  saveThermalLabelPreset,
  THERMAL_LABEL_PRESETS,
  type ThermalLabelPresetId,
} from "@/lib/print-barcode";
import { FullscreenPrintReportModal } from "@/components/fullscreen-print-report-modal";
import { DateFilterRibbon } from "@/components/date-filter-ribbon";
import { getTodayStr, getYesterdayStr, getRecordLocalDate, shiftDate as calcShiftDate } from "@/lib/date-utils";
import { formatPatientListDisplayName, extractPurePatientName, isBlankDesignation } from "@/lib/patient-title-helper";

interface Patient {
  id: string;
  custom_id?: string;
  customId?: string;
  name: string;
  designation?: string;
  age: number;
  gender: string;
  phone: string;
  vial_barcode?: string | null;
  vialBarcode?: string | null;
  meta?: any;
  email?: string | null;
  ref_doctor?: string;
  refDoctor?: string;
  second_referral?: string;
  secondReferral?: string;
  address?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  collected_at?: string;
  collectedAt?: string;
  collected_by?: string;
  collectedBy?: string;
  aadhaar_no?: string | null;
  aadhaarNo?: string | null;
  insurance_no?: string | null;
  insuranceNo?: string | null;
  tpa?: string | null;
  hfr_id?: string | null;
  hfrId?: string | null;
  uhid?: string | null;
  passport_number?: string | null;
  passportNumber?: string | null;
  corporate_name?: string | null;
  corporateName?: string | null;
  corporate_plan?: string | null;
  corporatePlan?: string | null;
  gov_panel?: string | null;
  govPanel?: string | null;
  height?: string | null;
  weight?: string | null;
  owner_name?: string | null;
  ownerName?: string | null;
  breed?: string | null;
  species?: string | null;
  abha_number?: string | null;
  abhaNumber?: string | null;
  abha_address?: string | null;
  abhaAddress?: string | null;
  is_abha_verified?: boolean;
  isAbhaVerified?: boolean;
  abha_profile_photo?: string | null;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  [key: string]: any;
}

const defaultDoctors = [
  "Self",
  "Dr. A. K. Verma, MD",
  "Dr. Rajesh Gupta, MBBS",
  "Dr. Priya Sharma, MS",
  "Dr. Suresh Nair, MD",
  "Dr. Ananya Roy, DGO",
];

const defaultCollectionPoints = [
  "Main Lab",
  "City Collection Center",
  "North Wing Clinic",
  "Home Collection",
  "Emergency OPD",
];

const defaultPhlebotomists = [
  "Self / Lab Staff",
  "Rahul Kumar (Phlebo)",
  "Amit Sharma (Phlebo)",
  "Sunita Patel (Nurse)",
  "Vikram Singh (Staff)",
];

export interface TubeDisplayInfo {
  tubeType: string;
  code: string;
  capColor: string;
  capName: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  title: string;
  specimenType: string;
  additive: string;
  department: string;
}

const TUBE_CONFIG: Record<string, {
  capColor: string;
  capName: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  title: string;
  specimenType: string;
  additive: string;
  department: string;
}> = {
  EDTA: {
    capColor: "#8b5cf6",
    capName: "Lavender / Purple Top",
    badgeBg: "bg-purple-500/10",
    badgeBorder: "border-purple-500/30",
    badgeText: "text-purple-600 dark:text-purple-400",
    title: "EDTA Vacutainer",
    specimenType: "Whole Blood (EDTA)",
    additive: "K2/K3 EDTA Anticoagulant",
    department: "Hematology (CBC, ESR, HbA1c, Blood Group)",
  },
  SST: {
    capColor: "#f59e0b",
    capName: "Gold / Red Top",
    badgeBg: "bg-amber-500/10",
    badgeBorder: "border-amber-500/30",
    badgeText: "text-amber-600 dark:text-amber-400",
    title: "SST / Plain Serum Vacutainer",
    specimenType: "Serum (Clotted Blood)",
    additive: "Clot Activator & Gel Separator",
    department: "Biochemistry & Serology (LFT, KFT, Lipids)",
  },
  FLUORIDE: {
    capColor: "#64748b",
    capName: "Grey Top",
    badgeBg: "bg-slate-500/10",
    badgeBorder: "border-slate-500/30",
    badgeText: "text-slate-600 dark:text-slate-400",
    title: "Sodium Fluoride Vacutainer",
    specimenType: "Fluoride Plasma / Blood",
    additive: "Sodium Fluoride + Pot. Oxalate",
    department: "Glucose / Sugar (FBS, PPBS, GTT)",
  },
  CITRATE: {
    capColor: "#0284c7",
    capName: "Light Blue Top",
    badgeBg: "bg-sky-500/10",
    badgeBorder: "border-sky-500/30",
    badgeText: "text-sky-600 dark:text-sky-400",
    title: "Sodium Citrate 3.2% Vacutainer",
    specimenType: "Citrated Plasma",
    additive: "Buffered Sodium Citrate 1:9",
    department: "Coagulation Studies (PT/INR, APTT)",
  },
  URINE: {
    capColor: "#eab308",
    capName: "Yellow Container",
    badgeBg: "bg-yellow-500/10",
    badgeBorder: "border-yellow-500/30",
    badgeText: "text-yellow-600 dark:text-yellow-400",
    title: "Sterile Urine Container",
    specimenType: "Clean Catch Spot Urine",
    additive: "Sterile Preservative-Free",
    department: "Clinical Pathology (Routine & Microscopy)",
  },
  STOOL: {
    capColor: "#92400e",
    capName: "Brown Container",
    badgeBg: "bg-orange-500/10",
    badgeBorder: "border-orange-500/30",
    badgeText: "text-orange-700 dark:text-orange-400",
    title: "Stool Specimen Container",
    specimenType: "Stool Specimen",
    additive: "Sterile Container",
    department: "Parasitology & Occult Blood",
  },
};

function getPatientMeta(patient: any): Record<string, any> {
  if (!patient || !patient.meta) return {};
  if (typeof patient.meta === "object") return patient.meta;
  if (typeof patient.meta === "string") {
    try { return JSON.parse(patient.meta); } catch { return {}; }
  }
  return {};
}

function getPatientVialList(patient: any): TubeDisplayInfo[] {
  if (!patient) return [];
  const meta = getPatientMeta(patient);
  let vb = meta.vial_barcodes;
  if (typeof vb === "string") {
    try { vb = JSON.parse(vb); } catch { vb = {}; }
  }

  const result: TubeDisplayInfo[] = [];
  const seenBarcodes = new Set<string>();

  if (vb && typeof vb === "object" && Object.keys(vb).length > 0) {
    Object.entries(vb).forEach(([rawTube, codeVal]) => {
      const code = String(codeVal || "").trim();
      if (!code) return;
      const upperTube = rawTube.toUpperCase();
      const config = TUBE_CONFIG[upperTube] || {
        capColor: "#6366f1",
        capName: `${rawTube} Tube`,
        badgeBg: "bg-indigo-500/10",
        badgeBorder: "border-indigo-500/30",
        badgeText: "text-indigo-600 dark:text-indigo-400",
        title: `${rawTube} Vacutainer`,
        specimenType: "Laboratory Specimen",
        additive: "Standard Laboratory Prep",
        department: "Clinical Diagnostics",
      };
      result.push({
        tubeType: upperTube,
        code,
        ...config,
      });
      seenBarcodes.add(code);
    });
  }

  // Fallback: Check if vial_barcode column contains barcodes
  const rawBarcode = String(patient.vial_barcode || patient.vialBarcode || meta.vial_barcode || "").trim();
  if (rawBarcode) {
    const parts = rawBarcode.split(",").map(s => s.trim()).filter(Boolean);
    parts.forEach((code, idx) => {
      if (!seenBarcodes.has(code)) {
        const upper = code.toUpperCase();
        let matchedType = "";
        if (upper.includes("EDTA")) matchedType = "EDTA";
        else if (upper.includes("SST") || upper.includes("SERUM") || upper.includes("PLAIN")) matchedType = "SST";
        else if (upper.includes("FLUORIDE") || upper.includes("GLUCOSE")) matchedType = "FLUORIDE";
        else if (upper.includes("CITRATE") || upper.includes("COAG")) matchedType = "CITRATE";
        else if (upper.includes("URINE")) matchedType = "URINE";
        else if (upper.includes("STOOL")) matchedType = "STOOL";
        else {
          const fallbackTubes = ["EDTA", "SST", "FLUORIDE", "CITRATE", "URINE", "STOOL"];
          matchedType = parts.length === 1 ? "PRIMARY" : (fallbackTubes[idx] || `VIAL ${idx + 1}`);
        }

        const config = TUBE_CONFIG[matchedType] || {
          capColor: "#6366f1",
          capName: matchedType === "PRIMARY" ? "Primary Specimen Tube" : `${matchedType} Tube`,
          badgeBg: "bg-indigo-500/10",
          badgeBorder: "border-indigo-500/30",
          badgeText: "text-indigo-600 dark:text-indigo-400",
          title: matchedType === "PRIMARY" ? "Primary Specimen Vial" : `${matchedType} Specimen Tube`,
          specimenType: "Laboratory Specimen",
          additive: "Standard Collection Tube",
          department: "Laboratory Testing",
        };

        result.push({
          tubeType: matchedType,
          code,
          ...config,
        });
        seenBarcodes.add(code);
      }
    });
  }

  return result;
}

export default function PatientsPage() {
  const router = useRouter();
  const toast = useToast();
  const [patients, setPatients] = useState<Patient[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("lis_cached_patients");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [];
  });

  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [filterDate, setFilterDate] = useState(() => getTodayStr());
  const [dateMode, setDateMode] = useState<"single" | "range">("single");
  const [startDate, setStartDate] = useState(() => getTodayStr());
  const [endDate, setEndDate] = useState(() => getTodayStr());
  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("lis_cached_patients");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return false;
        }
      } catch {}
    }
    return true;
  });
  const [isFetching, setIsFetching] = useState<boolean>(true);
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;
  const [currentUser, setCurrentUser] = useState<any>(() => {
    if (typeof window !== "undefined") {
      try {
        const uStr = localStorage.getItem("lis_user");
        if (uStr) return JSON.parse(uStr);
      } catch {}
    }
    return null;
  });

  const userRole = String(currentUser?.role || "").toUpperCase();
  const isB2B = userRole === "B2B" || userRole === "COLLECTION_CENTER" || userRole === "COLLECTION_CENTRE" || userRole === "RECEPTIONIST";
  const isCollectionCenter = userRole === "COLLECTION_CENTER" || userRole === "COLLECTION_CENTRE";
  const isDirectHistoryViewRole = userRole === "RECEPTIONIST" || userRole === "B2B";
  const isReadOnly = isReadOnlyUser(currentUser);
  const canPrintPatientReport = !isReadOnly || hasPermission(currentUser, "can_print_reports");

  const canEditDemographics = (() => {
    if (isReadOnly) return false;
    return hasPermission(currentUser, "can_edit_demographics");
  })();

  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      const authBase = getAuthBaseUrl();
      fetch(`${authBase}/user`, {
        headers: {
          "Accept": "application/json",
          "Authorization": `Bearer ${token}`
        }
      })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.user) {
          setCurrentUser(data.user);
          updateStoredUser(data.user);
        }
      })
      .catch(() => {});
    }
  }, []);

  const [barcodeModalPatient, setBarcodeModalPatient] = useState<Patient | null>(null);
  const [thermalPreset, setThermalPreset] = useState<ThermalLabelPresetId>("50x25");
  useEffect(() => {
    const saved = getSavedThermalLabelPreset();
    setThermalPreset(saved && saved !== "a4" ? saved : "50x25");
  }, []);
  const [copiedBarcode, setCopiedBarcode] = useState<string | null>(null);
  const [deleteBillDialog, setDeleteBillDialog] = useState<{
    isOpen: boolean;
    patient: Patient | null;
    billId: string | null;
    billCustomId: string | null;
    amount: number | null;
    isDeleting: boolean;
  }>({
    isOpen: false,
    patient: null,
    billId: null,
    billCustomId: null,
    amount: null,
    isDeleting: false,
  });

  const handleCopyBarcode = (val: string) => {
    try {
      navigator.clipboard.writeText(val);
      setCopiedBarcode(val);
      setTimeout(() => setCopiedBarcode(null), 2000);
    } catch {}
  };

  const setPreset = (preset: "today" | "yesterday" | "all") => {
    setCurrentPage(1);
    if (preset === "all") { setFilterDate(""); return; }
    if (preset === "yesterday") { setFilterDate(getYesterdayStr()); return; }
    setFilterDate(getTodayStr());
  };

  // Referral & Collection Dropdown Lists
  const [doctorsList, setDoctorsList] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedDocs = localStorage.getItem("lis_referral_doctors");
        if (savedDocs) {
          const parsed = JSON.parse(savedDocs);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return defaultDoctors;
  });
  const [collectionPoints, setCollectionPoints] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedPoints = localStorage.getItem("lis_collection_points");
        if (savedPoints) {
          const parsed = JSON.parse(savedPoints);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return defaultCollectionPoints;
  });
  const [phlebotomists, setPhlebotomists] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedPhlebo = localStorage.getItem("lis_phlebotomists");
        if (savedPhlebo) {
          const parsed = JSON.parse(savedPhlebo);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return defaultPhlebotomists;
  });

  const shiftDate = (days: number) => {
    setCurrentPage(1);
    setFilterDate((prev) => calcShiftDate(prev, days));
  };

  // View dialog state
  const [viewPatient, setViewPatient] = useState<Patient | null>(null);

  // Edit dialog state (Full Demographics)
  const [editPatient, setEditPatient] = useState<Patient | null>(null);
  const [editDesignation, setEditDesignation] = useState("Mr.");
  const [editName, setEditName] = useState("");
  const [editAgeYears, setEditAgeYears] = useState("");
  const [editAgeMonths, setEditAgeMonths] = useState("");
  const [editAgeDays, setEditAgeDays] = useState("");
  const [editGender, setEditGender] = useState("Male");
  const [editPhone, setEditPhone] = useState("");
  const [editRefDoctor, setEditRefDoctor] = useState("Self");
  const [editCollectedAt, setEditCollectedAt] = useState("Main Lab");
  const [editCollectedBy, setEditCollectedBy] = useState("Self / Lab Staff");
  const [editAddress, setEditAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [navigatingEditId, setNavigatingEditId] = useState<string | null>(null);
  const [navigatingViewId, setNavigatingViewId] = useState<string | null>(null);
  const [navigatingResultId, setNavigatingResultId] = useState<string | null>(null);
  const [deletingBillPatientId, setDeletingBillPatientId] = useState<string | null>(null);
  const [openingRejectId, setOpeningRejectId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);

  // Reject sample dialog state
  const [rejectPatient, setRejectPatient] = useState<Patient | null>(null);
  const [rejectReason, setRejectReason] = useState<string>("Hemolyzed / Hemolytic Sample");
  const [customRejectReason, setCustomRejectReason] = useState<string>("");
  const [rejecting, setRejecting] = useState(false);

  // Print report modal state
  const [printReport, setPrintReport] = useState<any | null>(null);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [loadingPrintId, setLoadingPrintId] = useState<string | null>(null);

  const handlePrintPatientReport = async (patient: Patient) => {
    let reportId = patient.reports?.[0]?.id || (patient as any).report_id || (patient as any).reportId;

    setLoadingPrintId(patient.id);
    try {
      if (!reportId) {
        const res = await fetchFromLaravel(`/reports?patient_id=${patient.id}&limit=1`);
        const list = Array.isArray(res) ? res : res?.data;
        if (list && list.length > 0 && list[0]?.id) {
          reportId = list[0].id;
        }
      }

      if (!reportId) {
        toast.error("No Report Found", `No generated test report found for ${formatPatientListDisplayName(patient.name, patient.designation)}.`);
        return;
      }

      const reportData = await fetchFromLaravel(`/reports/${reportId}`);
      if (!reportData) {
        toast.error("Error", "Could not fetch report details for printing.");
        return;
      }

      setPrintReport(reportData);
      setShowPrintModal(true);
    } catch (err: any) {
      toast.error("Print Error", err?.message || "Failed to load report for printing.");
    } finally {
      setLoadingPrintId(null);
    }
  };

  const activePatientDateRef = useRef({ dateMode, filterDate, startDate, endDate });
  activePatientDateRef.current = { dateMode, filterDate, startDate, endDate };

  const fetchPatients = useCallback(async (forceRefresh?: boolean | any, targetDate?: string) => {
    const isForce = forceRefresh === true;
    const currentMode = activePatientDateRef.current.dateMode;
    const effectiveDate = targetDate !== undefined ? targetDate : activePatientDateRef.current.filterDate;
    const currentStart = activePatientDateRef.current.startDate;
    const currentEnd = activePatientDateRef.current.endDate;
    setIsFetching(true);
    try {
      if (patients.length === 0) {
        setLoading(true);
      }
      const params = new URLSearchParams();
      if (currentMode === "range") {
        if (currentStart) params.append("start_date", currentStart);
        if (currentEnd) params.append("end_date", currentEnd);
        params.append("per_page", "250");
      } else {
        if (effectiveDate) {
          params.append("date", effectiveDate);
          params.append("per_page", "200");
        } else {
          params.append("per_page", "150");
        }
      }
      params.append("sort", "created_at");
      params.append("direction", "desc");
      params.append("order", "desc");

      const data = await fetchFromLaravel(`/patients?${params.toString()}`, { skipCache: isForce });

      if (currentMode === "single" && effectiveDate !== activePatientDateRef.current.filterDate) {
        return;
      }

      const list = Array.isArray(data) ? data : (data?.data || []);
      setPatients(list);
      if (currentMode === "single" && effectiveDate === getTodayStr()) {
        try {
          localStorage.setItem("lis_cached_patients", JSON.stringify(list));
        } catch {}
      }
    } catch (err) {
      console.error("Failed to fetch patients:", err);
      if (patients.length === 0) setPatients([]);
    } finally {
      setIsFetching(false);
      setLoading(false);
    }
  }, [patients.length]);

  useEffect(() => {
    fetchPatients(false);
  }, [dateMode, filterDate, startDate, endDate, fetchPatients]);

  const handleInitiateDeleteBill = async (patient: Patient) => {
    setDeletingBillPatientId(patient.id);
    try {
      let billId = patient.bills?.[0]?.id || (patient as any).bill_id || (patient as any).billId;
      let billCustomId = patient.bills?.[0]?.custom_id || patient.bills?.[0]?.customId;
      let amount = patient.bills?.[0]?.total ?? patient.bills?.[0]?.grand_total;

      if (!billId && patient.reports?.[0]?.bill_id) {
        billId = patient.reports[0].bill_id;
      }

      if (!billId) {
        try {
          const res = await fetchFromLaravel(`/bills?patient_id=${patient.id}&limit=1`);
          const list = Array.isArray(res) ? res : res?.data;
          if (list && list.length > 0) {
            billId = list[0].id;
            billCustomId = list[0].custom_id || list[0].customId;
            amount = list[0].total ?? list[0].grand_total;
          }
        } catch (_) {}
      }

      setDeleteBillDialog({
        isOpen: true,
        patient,
        billId: billId ? String(billId) : null,
        billCustomId: billCustomId ? String(billCustomId) : (billId ? `BILL-${String(billId).slice(0, 8)}` : (patient.custom_id || patient.customId || "RECORD")),
        amount: amount != null ? Number(amount) : null,
        isDeleting: false,
      });
    } finally {
      setDeletingBillPatientId(null);
    }
  };

  const handleConfirmDeleteBill = async () => {
    if (!deleteBillDialog.patient?.id && !deleteBillDialog.billId) return;
    setDeleteBillDialog((prev) => ({ ...prev, isDeleting: true }));
    const patId = deleteBillDialog.patient?.id;
    const bId = deleteBillDialog.billId;

    try {
      let res: any = null;
      // 1. Delete patient and all associated bills, reports, tests, and payments atomically from DB
      if (patId) {
        res = await fetchFromLaravel(`/patients/${patId}`, {
          method: "DELETE",
        });
      } else if (bId) {
        res = await fetchFromLaravel(`/bills/${bId}?delete_patient=1`, {
          method: "DELETE",
        });
      }

      toast.success("Record Deleted", res?.message || "Patient, bill, and all associated records permanently removed.");

      // 2. Optimistically remove from client state immediately
      if (patId) {
        setPatients((prev) => prev.filter((p) => p.id !== patId));
        setSearchResults((prev) => (prev ? prev.filter((p) => p.id !== patId) : null));

        // 3. Update localStorage cache so refresh never revives the deleted record
        try {
          const cached = localStorage.getItem("lis_cached_patients");
          if (cached) {
            const list = JSON.parse(cached);
            if (Array.isArray(list)) {
              localStorage.setItem("lis_cached_patients", JSON.stringify(list.filter((p: any) => p.id !== patId)));
            }
          }
        } catch (_) {}
      }

      setDeleteBillDialog({
        isOpen: false,
        patient: null,
        billId: null,
        billCustomId: null,
        amount: null,
        isDeleting: false,
      });

      // 4. Invalidate and re-fetch from server
      await fetchPatients(true);
    } catch (err: any) {
      console.error("Failed to delete patient/bill record:", err);
      toast.error("Delete Failed", err?.message || "Could not delete record. Please try again.");
      setDeleteBillDialog((prev) => ({ ...prev, isDeleting: false }));
    }
  };

    // High-performance debounced live search (350ms) querying backend across all dates
  useEffect(() => {
    const q = search.trim();
    if (!q || q.length < 2) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    let isStale = false;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        params.append("search", q);
        params.append("per_page", "50");
        params.append("sort", "created_at");
        params.append("direction", "desc");
        const res = await fetchFromLaravel(`/patients?${params.toString()}`);
        if (!isStale) {
          const list = Array.isArray(res) ? res : (res?.data || []);
          setSearchResults(list);
        }
      } catch (err) {
        console.error("Patient live search error:", err);
      } finally {
        if (!isStale) {
          setIsSearching(false);
        }
      }
    }, 350);

    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  }, [search]);

  useEffect(() => {
    const handleSync = () => {
      fetchPatients(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchPatients(false);
      }
    };
    window.addEventListener("lis_online_sync", handleSync);
    window.addEventListener("lis_patient_updated", handleSync);
    window.addEventListener("lis_cache_invalidated", handleSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("lis_online_sync", handleSync);
      window.removeEventListener("lis_patient_updated", handleSync);
      window.removeEventListener("lis_cache_invalidated", handleSync);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchPatients]);

  const handleManualRefresh = async () => {
    try {
      await fetchPatients(true);
      toast.success("Refreshed", "Patient list refreshed with latest data.");
    } catch (err: any) {
      toast.error("Refresh Failed", err?.message || "Could not refresh patient list.");
    }
  };

  const safePatients = Array.isArray(patients) ? patients : [];

  // Merge live search results with matching in-memory patients
  const candidatePatients = useMemo(() => {
    if (searchResults && search.trim().length >= 2) {
      const map = new Map<string, any>();
      searchResults.forEach((p: any) => {
        if (p?.id) map.set(String(p.id), p);
      });
      safePatients.forEach((p: any) => {
        if (p?.id && !map.has(String(p.id))) {
          map.set(String(p.id), p);
        }
      });
      return Array.from(map.values());
    }
    return safePatients;
  }, [safePatients, searchResults, search]);

  const filteredPatients = candidatePatients.filter((p: any) => {
    if (!p) return false;
    const patName = formatPatientListDisplayName(p.name, p.designation);
    const rawPatName = p.name || "";
    const patPhone = String(p.phone || "");
    const cleanPhone = patPhone.replace(/\D/g, "");
    const patId = String(p.custom_id || p.customId || p.id || "");
    const patDate = getRecordLocalDate(p.created_at || p.createdAt);
    const patUhid = String(p.uhid || "");
    const patBarcode = String(p.vial_barcode || p.vialBarcode || p.meta?.vial_barcode || "");

    const patAbhaAddress = String(p.abha_address || p.abhaAddress || "");
    const patAbhaNumber = String(p.abha_number || p.abhaNumber || "");

    const q = search.toLowerCase().trim();
    const cleanQ = q.replace(/\D/g, "");

    const matchesSearch = !q ||
      patName.toLowerCase().includes(q) ||
      rawPatName.toLowerCase().includes(q) ||
      patPhone.includes(q) ||
      (cleanQ.length >= 3 && cleanPhone.includes(cleanQ)) ||
      patId.toLowerCase().includes(q) ||
      patUhid.toLowerCase().includes(q) ||
      patBarcode.toLowerCase().includes(q) ||
      patAbhaAddress.toLowerCase().includes(q) ||
      patAbhaNumber.toLowerCase().includes(q) ||
      String(p.ref_doctor || p.refDoctor || "").toLowerCase().includes(q) ||
      (Array.isArray(p.reports) && p.reports.some((r: any) => String(r.custom_id || r.customId || r.id || "").toLowerCase().includes(q))) ||
      (Array.isArray(p.bills) && p.bills.some((b: any) => String(b.custom_id || b.customId || b.id || "").toLowerCase().includes(q)));

    // When searching, bypass date restriction so historical records across all dates are displayed!
    const matchesDate = q.length > 0
      ? true
      : dateMode === "range"
      ? ((!startDate || patDate >= startDate) && (!endDate || patDate <= endDate))
      : (filterDate ? (patDate === filterDate || (p.meta?.sample_date && getRecordLocalDate(p.meta.sample_date) === filterDate)) : true);

    return matchesSearch && matchesDate;
  });

  const handleOpenEdit = (patient: any) => {
    setEditPatient(patient);
    const des = patient.designation && !isBlankDesignation(patient.designation) ? patient.designation : "";
    setEditDesignation(des);
    const pure = extractPurePatientName(patient.name || "");
    setEditName(pure || patient.name || "");
    setEditAgeYears((patient.age || 0).toString());
    let patMeta = patient.meta;
    if (typeof patMeta === "string") {
      try { patMeta = JSON.parse(patMeta); } catch { patMeta = {}; }
    }
    const m = patient.age_months ?? patient.ageMonths ?? patMeta?.age_months ?? patMeta?.ageMonths ?? "";
    const d = patient.age_days ?? patient.ageDays ?? patMeta?.age_days ?? patMeta?.ageDays ?? "";
    setEditAgeMonths(m !== "" && m !== null && m !== undefined ? String(m) : "0");
    setEditAgeDays(d !== "" && d !== null && d !== undefined ? String(d) : "0");
    setEditGender(patient.gender || "Male");
    setEditPhone(patient.phone || "");
    
    const doc = patient.ref_doctor || patient.refDoctor || "Self";
    setEditRefDoctor(doc);
    if (doc && !doctorsList.includes(doc)) {
      setDoctorsList((prev) => [doc, ...prev]);
    }
    
    const coll = patient.collected_at || patient.collectedAt || "Main Lab (Self / Lab Staff)";
    const match = coll.match(/^(.*?)(?:\s*\((.*?)\))?$/);
    const point = match && match[1] ? match[1].trim() : "Main Lab";
    const phlebo = (match && match[2] ? match[2].trim() : null) || patient.collected_by || patient.collectedBy || "Self / Lab Staff";
    
    setEditCollectedAt(point);
    if (point && !collectionPoints.includes(point)) {
      setCollectionPoints((prev) => [point, ...prev]);
    }
    
    setEditCollectedBy(phlebo);
    if (phlebo && !phlebotomists.includes(phlebo)) {
      setPhlebotomists((prev) => [phlebo, ...prev]);
    }
    
    setEditAddress(patient.address || "");
    setEditError(null);
    setEditSuccess(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPatient) return;
    setSaving(true);
    setEditError(null);
    setEditSuccess(null);

    try {
      const calculatedAge = parseInt(editAgeYears) || (parseInt(editAgeMonths) > 0 ? 1 : 0) || 0;
      const cleanName = extractPurePatientName(editName.trim());
      const isBlank = !editDesignation || isBlankDesignation(editDesignation);
      const effectiveDes = isBlank ? null : editDesignation.trim();
      const finalName = effectiveDes ? `${effectiveDes} ${cleanName}`.trim() : cleanName;

      let patMeta = editPatient.meta;
      if (typeof patMeta === "string") {
        try { patMeta = JSON.parse(patMeta); } catch { patMeta = {}; }
      }

      await fetchFromLaravel(`/patients/${editPatient.id}`, {
        method: "PUT",
        body: JSON.stringify({
          designation: effectiveDes,
          name: finalName,
          age: calculatedAge,
          gender: editGender,
          phone: editPhone.trim(),
          ref_doctor: editRefDoctor.trim() || "Self",
          address: editAddress.trim(),
          collected_at: `${editCollectedAt} (${editCollectedBy})`,
          meta: {
            ...(patMeta || {}),
            age_months: editAgeMonths ? parseInt(editAgeMonths) || 0 : 0,
            ageMonths: editAgeMonths ? parseInt(editAgeMonths) || 0 : 0,
            age_days: editAgeDays ? parseInt(editAgeDays) || 0 : 0,
            ageDays: editAgeDays ? parseInt(editAgeDays) || 0 : 0,
          },
        }),
      });

      setEditSuccess("Patient record updated successfully.");
      await fetchPatients();
      setTimeout(() => setEditPatient(null), 800);
    } catch (err: any) {
      setEditError(err.message || "Failed to update patient.");
    } finally {
      setSaving(false);
    }
  };

  const handleRejectSample = async () => {
    if (!rejectPatient) return;
    setRejecting(true);
    try {
      const finalReason = rejectReason === "Other" ? (customRejectReason.trim() || "Sample Rejected") : rejectReason;
      await fetchFromLaravel(`/patients/${rejectPatient.id}/reject-sample`, {
        method: "POST",
        body: JSON.stringify({
          reason: finalReason,
          action: "REJECT"
        })
      });
      toast.success("Sample marked as REJECTED. Patient & billing records remain intact.");
      await fetchPatients();
      setRejectPatient(null);
    } catch (err: any) {
      console.error("Reject sample error:", err);
      toast.error(err.message || "Failed to reject sample");
    } finally {
      setRejecting(false);
    }
  };

  const sortedFilteredPatients = useMemo(() => {
    return [...filteredPatients].sort((a: any, b: any) => {
      const timeA = new Date(a.created_at || a.createdAt || 0).getTime();
      const timeB = new Date(b.created_at || b.createdAt || 0).getTime();
      if (timeA !== timeB) return timeB - timeA; // Descending: newest registered patient shows first on Page 1
      return String(b.id || "").localeCompare(String(a.id || ""));
    });
  }, [filteredPatients]);

  const totalRows = sortedFilteredPatients.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));
  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentRows = sortedFilteredPatients.slice(indexOfFirstRow, indexOfLastRow);

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-5 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">Patients Registry</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Directory of all registered laboratory patients & demographics.</p>
        </div>
      </div>

      {/* Filter / Search Ribbon */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 bg-card border border-border p-3.5 rounded-lg">
        <div className="relative flex-1 w-full min-w-[220px]">
          {isSearching ? (
            <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
          ) : (
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          )}
          <Input
            placeholder="Search patients by name, PID, phone, barcode, UHID, lab ID…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className={`pl-9 ${search ? "pr-9" : "pr-3"} h-10 md:h-9 text-base md:text-xs bg-background`}
          />
          {search && (
            <button
              type="button"
              onClick={() => { setSearch(""); setSearchResults(null); setCurrentPage(1); }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground p-1 rounded-sm cursor-pointer"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Quick Date Filters & Controls */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <DateFilterRibbon
            dateMode={dateMode}
            onDateModeChange={(m) => { setDateMode(m); setCurrentPage(1); }}
            singleDate={filterDate}
            onSingleDateChange={(d) => { setFilterDate(d); setCurrentPage(1); }}
            startDate={startDate}
            onStartDateChange={(d) => { setStartDate(d); setCurrentPage(1); }}
            endDate={endDate}
            onEndDateChange={(d) => { setEndDate(d); setCurrentPage(1); }}
            onShiftSingleDate={shiftDate}
          />

          <Button
            variant="outline"
            size="icon"
            onClick={handleManualRefresh}
            disabled={isFetching || loading}
            className="h-10 w-10 md:h-9 md:w-9 shrink-0 cursor-pointer rounded-md border border-border bg-background hover:bg-muted transition-colors self-end mb-0.5"
            title="Refresh Patient List"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-primary" : "text-muted-foreground"}`} />
          </Button>
        </div>
      </div>

      {/* Patients Table Card */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="table-responsive-container">
          {loading || isFetching ? (
            <table className="w-full min-w-[760px] text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                    <th className="px-5 py-3.5">Patient Details</th>
                    <th className="px-5 py-3.5">Report ID</th>
                    <th className="px-5 py-3.5">Barcode</th>
                    <th className="px-5 py-3.5">Referred By</th>
                    <th className="px-5 py-3.5">Collection Point</th>
                    <th className="px-5 py-3.5">Registered</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {Array.from({ length: 7 }).map((_, idx) => (
                    <tr key={idx} className="animate-fade-in">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg shimmer-gradient shrink-0" />
                          <div className="space-y-1">
                            <div className="h-4 w-32 rounded shimmer-gradient" />
                            <div className="h-3 w-20 rounded shimmer-gradient" />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                      <td className="px-5 py-3.5"><div className="h-4 w-24 rounded shimmer-gradient" /></td>
                      <td className="px-5 py-3.5"><div className="h-4 w-24 rounded shimmer-gradient" /></td>
                      <td className="px-5 py-3.5"><div className="h-4 w-20 rounded shimmer-gradient" /></td>
                      <td className="px-5 py-3.5"><div className="h-4 w-16 rounded shimmer-gradient" /></td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="h-7 w-20 rounded-lg shimmer-gradient ml-auto" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          ) : currentRows.length === 0 ? (
            <div className="text-center py-16 px-4 space-y-3">
              <Users className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-sm font-semibold text-foreground">
                {filterDate ? `No patients registered for ${filterDate === getTodayStr() ? "Today" : filterDate}.` : "No registered patients found."}
              </p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                {safePatients.length > 0
                  ? `You have ${safePatients.length} patient records in your laboratory archive.`
                  : "No patient records exist yet."}
              </p>
              {(filterDate || search) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterDate("");
                    setSearch("");
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 text-xs font-semibold transition-all cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Show All Patients</span>
                </button>
              )}
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-border/80 bg-muted/30 text-muted-foreground font-bold uppercase tracking-wider text-[10px]">
                  <th className="px-5 py-3.5">Patient Details</th>
                  <th className="px-5 py-3.5">Report ID</th>
                  <th className="px-5 py-3.5">Barcode</th>
                  <th className="px-5 py-3.5">Referred By</th>
                  <th className="px-5 py-3.5">Collection Point</th>
                  <th className="px-5 py-3.5">Registered</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {currentRows.map((patient: any) => {
                  const reportDisplayId = patient.reports?.[0]?.custom_id || patient.reports?.[0]?.customId || "—";
                  const patName = formatPatientListDisplayName(patient.name, patient.designation);
                  const patGender = patient.gender || "Male";
                  const patAge = patient.age;
                  const patBarcode = patient.vial_barcode || patient.vialBarcode || patient.meta?.vial_barcode || patient.custom_id || patient.customId || "—";
                  const patRef = patient.ref_doctor || patient.refDoctor || "Self";
                  const b2bCreatorName =
                    patient.creator?.role === "B2B" ? patient.creator?.name :
                    patient.meta?.created_by_role === "B2B" ? (patient.meta?.created_by_name || patient.meta?.b2b_name) :
                    patient.meta?.b2b_name || null;
                  const patColl = b2bCreatorName || patient.collected_at || patient.collectedAt || "Main Lab";
                  const regDate = patient.created_at || patient.createdAt;

                  return (
                    <tr key={patient.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                            {patName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Link
                                href={`/dashboard/patients/${patient.id}`}
                                className="font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
                                onClick={() => {
                                  try {
                                    sessionStorage.setItem(`patient_detail_cache_${patient.id}`, JSON.stringify(patient));
                                  } catch (_) {}
                                }}
                              >
                                {patName}
                              </Link>
                              {patient.meta?.sample_status === 'REJECTED' && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[11px] font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                                  <AlertOctagon className="h-3 w-3" />
                                  Sample Rejected: {patient.meta?.rejection_reason || "Hemolytic"}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {patGender} · {patAge} Yrs
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono tabular-nums">
                        <div className="font-semibold text-primary whitespace-nowrap">{reportDisplayId}</div>
                        {(patient.is_abha_verified || patient.isAbhaVerified || patient.abha_number || patient.abhaNumber) && (
                          <div
                            className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-sm text-[11px] font-semibold bg-primary/10 text-primary border border-primary/25 tracking-wide"
                            title={`Ayushman Bharat Health Account (ABHA): ${patient.abha_number || patient.abhaNumber || "Verified ABDM M1"}`}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>ABHA</span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-foreground font-mono tabular-nums">
                        {(() => {
                          const vialList = getPatientVialList(patient);
                          return (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setBarcodeModalPatient(patient)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-primary/10 hover:bg-primary/20 text-primary font-semibold border border-primary/25 text-xs transition-colors cursor-pointer shrink-0"
                                title="Click to view all specimen vial barcodes"
                              >
                                <Barcode className="h-3.5 w-3.5" />
                                <span>Show Barcodes</span>
                                {vialList.length > 0 && (
                                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold">
                                    {vialList.length}
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-5 py-3.5 text-foreground font-medium">
                        Dr. {patRef}
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground">
                        {patColl}
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground whitespace-nowrap">
                        {regDate ? new Date(regDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isCollectionCenter ? (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-primary cursor-pointer hover:bg-primary/10"
                                title="View Patient Details"
                                disabled={navigatingViewId === patient.id}
                                onClick={() => {
                                  setNavigatingViewId(patient.id);
                                  try {
                                    sessionStorage.setItem("patient_detail_cache_" + patient.id, JSON.stringify(patient));
                                  } catch (_) {}
                                  router.push("/dashboard/patients/" + patient.id);
                                }}
                              >
                                {navigatingViewId === patient.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </Button>

                              <Link
                                href={`/dashboard/patients/register?edit=${patient.id}`}
                                onClick={() => {
                                  setNavigatingEditId(patient.id);
                                  try {
                                    sessionStorage.setItem(`edit_patient_cache_${patient.id}`, JSON.stringify(patient));
                                  } catch (_) {}
                                }}
                              >
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-primary cursor-pointer hover:bg-primary/10"
                                  title="Edit Patient Details & Tests"
                                  disabled={navigatingEditId === patient.id}
                                >
                                  {navigatingEditId === patient.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                  ) : (
                                    <Edit2 className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                              </Link>
                            </>
                          ) : isDirectHistoryViewRole ? (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-primary cursor-pointer hover:bg-primary/10"
                                title="View Patient History"
                                disabled={navigatingViewId === patient.id}
                                onClick={() => {
                                  setNavigatingViewId(patient.id);
                                  try {
                                    sessionStorage.setItem("patient_detail_cache_" + patient.id, JSON.stringify(patient));
                                  } catch (_) {}
                                  router.push("/dashboard/patients/" + patient.id);
                                }}
                              >
                                {navigatingViewId === patient.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </Button>

                              {userRole === "RECEPTIONIST" && (
                                <Link
                                  href={`/dashboard/patients/register?edit=${patient.id}`}
                                  onClick={() => {
                                    setNavigatingEditId(patient.id);
                                    try {
                                      sessionStorage.setItem(`edit_patient_cache_${patient.id}`, JSON.stringify(patient));
                                    } catch (_) {}
                                  }}
                                >
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:text-primary cursor-pointer hover:bg-primary/10"
                                    title="Edit Patient Details & Tests"
                                    disabled={navigatingEditId === patient.id}
                                  >
                                    {navigatingEditId === patient.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                    ) : (
                                      <Edit2 className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </Link>
                              )}
                            </>
                          ) : (
                            (() => {
                              const isDropdownActionActive =
                                navigatingViewId === patient.id ||
                                loadingPrintId === patient.id ||
                                navigatingResultId === patient.id ||
                                deletingBillPatientId === patient.id;

                              const isRowProcessing =
                                isDropdownActionActive ||
                                navigatingEditId === patient.id ||
                                openingRejectId === patient.id;

                              return (
                                <div className={`flex items-center justify-end gap-1.5 transition-all rounded-lg p-0.5 ${
                                  isRowProcessing ? "bg-primary/5 ring-1 ring-primary/25 animate-pulse" : ""
                                }`}>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className={`h-8 w-8 cursor-pointer data-[state=open]:bg-muted transition-all ${
                                          isDropdownActionActive
                                            ? "bg-primary/10 text-primary border border-primary/25 shadow-2xs"
                                            : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                        }`}
                                        title={isDropdownActionActive ? "Action in progress..." : "Patient Options"}
                                        disabled={isDropdownActionActive}
                                      >
                                        {isDropdownActionActive ? (
                                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                        ) : (
                                          <MoreVertical className="h-4 w-4" />
                                        )}
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-48 p-1">
                                      <DropdownMenuItem
                                        className="cursor-pointer gap-2 py-2 text-xs font-medium"
                                        disabled={navigatingViewId === patient.id}
                                        onClick={() => {
                                          setNavigatingViewId(patient.id);
                                          try { sessionStorage.setItem("patient_detail_cache_" + patient.id, JSON.stringify(patient)); } catch (_) {}
                                          router.push("/dashboard/patients/" + patient.id);
                                        }}
                                      >
                                        {navigatingViewId === patient.id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                        ) : (
                                          <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                                        )}
                                        <span>{navigatingViewId === patient.id ? "Opening Profile..." : "View History"}</span>
                                      </DropdownMenuItem>

                                      {canPrintPatientReport && (
                                        <DropdownMenuItem
                                          className="cursor-pointer gap-2 py-2 text-xs font-medium"
                                          onClick={() => handlePrintPatientReport(patient)}
                                          disabled={loadingPrintId === patient.id}
                                        >
                                          {loadingPrintId === patient.id ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                          ) : (
                                            <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                                          )}
                                          <span>{loadingPrintId === patient.id ? "Fetching Report..." : "Print Report"}</span>
                                        </DropdownMenuItem>
                                      )}

                                      {!isReadOnly && (
                                        <>
                                          <DropdownMenuItem
                                            className="cursor-pointer gap-2 py-2 text-xs font-medium"
                                            disabled={navigatingResultId === patient.id}
                                            onClick={() => {
                                              setNavigatingResultId(patient.id);
                                              const reportId = patient.reports?.[0]?.id || patient.report_id || patient.reportId;
                                              if (reportId) {
                                                router.push(`/dashboard/reports/${reportId}/edit`);
                                              } else {
                                                router.push(`/dashboard/reports?search=${encodeURIComponent(patient.custom_id || patient.customId || patient.name)}`);
                                              }
                                            }}
                                          >
                                            {navigatingResultId === patient.id ? (
                                              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                            ) : (
                                              <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                                            )}
                                            <span>{navigatingResultId === patient.id ? "Opening Editor..." : "Enter Result"}</span>
                                          </DropdownMenuItem>

                                          <DropdownMenuItem
                                            className="cursor-pointer gap-2 py-2 text-xs font-medium text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/30"
                                            disabled={deletingBillPatientId === patient.id}
                                            onClick={() => handleInitiateDeleteBill(patient)}
                                          >
                                            {deletingBillPatientId === patient.id ? (
                                              <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
                                            ) : (
                                              <Trash2 className="h-3.5 w-3.5" />
                                            )}
                                            <span>{deletingBillPatientId === patient.id ? "Preparing Delete..." : "Delete Bill"}</span>
                                          </DropdownMenuItem>
                                        </>
                                      )}
                                    </DropdownMenuContent>
                                  </DropdownMenu>

                                  {/* Edit Patient Details & Tests */}
                                  {(() => {
                                    if (isReadOnly || currentUser?.role === 'TECHNICIAN' || currentUser?.role === 'DOCTOR') {
                                      return null;
                                    }

                                    return (
                                      <Link
                                        href={`/dashboard/patients/register?edit=${patient.id}`}
                                        onClick={() => {
                                          setNavigatingEditId(patient.id);
                                          try {
                                            sessionStorage.setItem(`edit_patient_cache_${patient.id}`, JSON.stringify(patient));
                                          } catch (_) {}
                                        }}
                                      >
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className={`h-8 w-8 cursor-pointer transition-all ${
                                            navigatingEditId === patient.id
                                              ? "bg-primary/10 text-primary border border-primary/20 shadow-2xs"
                                              : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                                          }`}
                                          title="Edit Patient Details & Tests"
                                          disabled={navigatingEditId === patient.id}
                                        >
                                          {navigatingEditId === patient.id ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                          ) : (
                                            <Edit2 className="h-3.5 w-3.5" />
                                          )}
                                        </Button>
                                      </Link>
                                    );
                                  })()}

                                  {/* Reject Laboratory Sample */}
                                  {!isReadOnly && !isB2B && (currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'admin' || !currentUser?.role) && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className={`h-8 w-8 cursor-pointer transition-all ${
                                        openingRejectId === patient.id
                                          ? "bg-amber-500/10 text-amber-600 border border-amber-500/30"
                                          : patient.meta?.sample_status === 'REJECTED'
                                          ? 'text-rose-600 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30'
                                          : 'text-muted-foreground hover:text-amber-600 hover:bg-amber-500/10'
                                      }`}
                                      disabled={openingRejectId === patient.id}
                                      onClick={() => {
                                        setOpeningRejectId(patient.id);
                                        setRejectPatient(patient);
                                        setRejectReason(patient.meta?.rejection_reason || "Hemolyzed / Hemolytic Sample");
                                        setCustomRejectReason("");
                                        setTimeout(() => setOpeningRejectId(null), 300);
                                      }}
                                      title={patient.meta?.sample_status === 'REJECTED' ? "Update Sample Rejection" : "Reject Laboratory Sample"}
                                    >
                                      {openingRejectId === patient.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                                      ) : (
                                        <Ban className="h-3.5 w-3.5" />
                                      )}
                                    </Button>
                                  )}
                                </div>
                              );
                            })()
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Bar */}
        {totalRows > 0 && (
          <div className="bg-muted/20 px-4 sm:px-5 py-3 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
            <span className="text-xs text-muted-foreground">
              Showing <strong className="text-foreground">{indexOfFirstRow + 1}</strong>–<strong className="text-foreground">{Math.min(indexOfLastRow, totalRows)}</strong> of <strong className="text-foreground">{totalRows}</strong> patients
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-7 w-7"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="text-xs font-semibold px-2">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="h-7 w-7"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ===================== MODALS ===================== */}

      {/* 2. COMPREHENSIVE VIEW PATIENT DETAILS MODAL */}
      <Dialog open={!!viewPatient} onOpenChange={() => setViewPatient(null)}>
        <DialogContent className="max-w-4xl w-[95vw] sm:max-w-4xl max-h-[92vh] overflow-y-auto p-0 gap-0 rounded-2xl bg-card border border-border/80 shadow-2xl">
          <DialogTitle className="sr-only">Patient Full Profile</DialogTitle>
          
          {/* Header */}
          <div className="flex items-center justify-between px-6 sm:px-7 py-4 border-b border-border bg-card shrink-0">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-md bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm">
                {viewPatient?.name ? viewPatient.name.slice(0, 2).toUpperCase() : <User className="h-5 w-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold text-foreground">
                    {formatPatientListDisplayName(viewPatient?.name, viewPatient?.designation)}
                  </h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-primary/10 text-primary border border-primary/25">
                    VERIFIED PATIENT
                  </span>
                </div>
                <p className="text-xs text-muted-foreground font-mono mt-0.5 tabular-nums">
                  Patient ID: <strong className="text-primary font-bold">{viewPatient?.custom_id || viewPatient?.customId}</strong>
                </p>
              </div>
            </div>
          </div>

          {viewPatient && (
            <div className="p-6 sm:p-7 space-y-6 text-xs bg-card">
              {/* Section 1: Demographics & Personal Profile */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-foreground font-bold text-xs uppercase tracking-wider">
                  <User className="h-4 w-4 text-primary" />
                  <span>Demographics & Personal Profile</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 rounded-xl border border-border/70 bg-background/60">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Patient ID (PID)</p>
                    <p className="font-mono font-bold text-primary text-sm mt-0.5">{viewPatient.custom_id || viewPatient.customId || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Full Name</p>
                    <p className="font-bold text-foreground mt-0.5">
                      {formatPatientListDisplayName(viewPatient?.name, viewPatient?.designation)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Age / Gender</p>
                    <p className="font-bold text-foreground mt-0.5">{viewPatient.age} Yrs · {viewPatient.gender || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Phone Number</p>
                    <p className="font-mono font-bold text-foreground mt-0.5">{viewPatient.phone || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Email Address</p>
                    <p className="font-medium text-foreground mt-0.5 truncate">{viewPatient.email || viewPatient.meta?.email || "—"}</p>
                  </div>
                </div>
              </div>

              {/* Section 2: Clinical & Government Identifiers */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-foreground font-bold text-xs uppercase tracking-wider">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>Clinical & Government Identifiers</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl border border-border/70 bg-background/60">
                  <div className="sm:col-span-2 lg:col-span-3 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                          ABHA Identity (Ayushman Bharat Digital Mission)
                        </span>
                        {(viewPatient.is_abha_verified || viewPatient.isAbhaVerified) && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-800 dark:text-emerald-200">
                            Verified M1
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                        <span className="font-mono font-bold text-foreground">
                          {(viewPatient.abha_number || viewPatient.abhaNumber)
                            ? (viewPatient.abha_number || viewPatient.abhaNumber)?.replace(/(\d{2})(\d{4})(\d{4})(\d{4})/, "$1-$2-$3-$4")
                            : "Not Linked"}
                        </span>
                        {(viewPatient.abha_address || viewPatient.abhaAddress) && (
                          <span className="font-mono text-muted-foreground">
                            ({viewPatient.abha_address || viewPatient.abhaAddress})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Aadhaar / National ID</p>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {viewPatient.aadhaar_no || viewPatient.aadhaarNo || viewPatient.meta?.aadhaar_no || viewPatient.meta?.aadhaarNo || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">UHID</p>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {viewPatient.uhid || viewPatient.meta?.uhid || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">HFR ID (Ayushman Registry)</p>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {viewPatient.hfr_id || viewPatient.hfrId || viewPatient.meta?.hfr_id || viewPatient.meta?.hfrId || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Health Insurance Policy No.</p>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {viewPatient.insurance_no || viewPatient.insuranceNo || viewPatient.meta?.insurance_no || viewPatient.meta?.insuranceNo || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">TPA (Third-Party Administrator)</p>
                    <p className="font-medium text-foreground mt-0.5">
                      {viewPatient.tpa || viewPatient.meta?.tpa || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Passport Number</p>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {viewPatient.passport_number || viewPatient.passportNumber || viewPatient.meta?.passport_number || viewPatient.meta?.passportNumber || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Corporate Client</p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {viewPatient.corporate_name || viewPatient.corporateName || viewPatient.meta?.corporate_name || viewPatient.meta?.corporateName || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Corporate Plan</p>
                    <p className="font-medium text-foreground mt-0.5">
                      {viewPatient.corporate_plan || viewPatient.corporatePlan || viewPatient.meta?.corporate_plan || viewPatient.meta?.corporatePlan || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Government Panel</p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {viewPatient.gov_panel || viewPatient.govPanel || viewPatient.meta?.gov_panel || viewPatient.meta?.govPanel || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 3: Vitals & Body Measurements */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-foreground font-bold text-xs uppercase tracking-wider">
                  <Activity className="h-4 w-4 text-primary" />
                  <span>Clinical Vitals & Measurements</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl border border-border/70 bg-background/60">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Height</p>
                    <p className="font-bold text-foreground mt-0.5">
                      {(viewPatient.height || viewPatient.meta?.height) ? `${viewPatient.height || viewPatient.meta?.height} cm` : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Weight</p>
                    <p className="font-bold text-foreground mt-0.5">
                      {(viewPatient.weight || viewPatient.meta?.weight) ? `${viewPatient.weight || viewPatient.meta?.weight} kg` : "—"}
                    </p>
                  </div>
                  {(viewPatient.owner_name || viewPatient.ownerName || viewPatient.meta?.owner_name || viewPatient.breed || viewPatient.species) && (
                    <>
                      <div>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase">Owner Name (Vet)</p>
                        <p className="font-bold text-foreground mt-0.5">{viewPatient.owner_name || viewPatient.ownerName || viewPatient.meta?.owner_name || "—"}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase">Breed & Species (Vet)</p>
                        <p className="font-bold text-foreground mt-0.5">
                          {viewPatient.breed || viewPatient.meta?.breed || "—"} {viewPatient.species ? `(${viewPatient.species})` : ""}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Section 4: Clinical Referral & Logistics */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-foreground font-bold text-xs uppercase tracking-wider">
                  <Stethoscope className="h-4 w-4 text-primary" />
                  <span>Clinical Referral & Logistics</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl border border-border/70 bg-background/60">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Referring Doctor</p>
                    <p className="font-bold text-foreground mt-0.5">Dr. {viewPatient.ref_doctor || viewPatient.refDoctor || "Self"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Second Referral Doctor</p>
                    <p className="font-medium text-foreground mt-0.5">{viewPatient.second_referral || viewPatient.secondReferral || viewPatient.meta?.second_referral || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Collection Point / Center</p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {(() => {
                        const b2bCreatorName =
                          viewPatient.creator?.role === "B2B" ? viewPatient.creator?.name :
                          viewPatient.meta?.created_by_role === "B2B" ? (viewPatient.meta?.created_by_name || viewPatient.meta?.b2b_name) :
                          viewPatient.meta?.b2b_name || null;
                        return b2bCreatorName || viewPatient.collected_at || viewPatient.collectedAt || "Main Lab";
                      })()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Phlebotomist / Collector</p>
                    <p className="font-medium text-foreground mt-0.5">{viewPatient.collected_by || viewPatient.collectedBy || viewPatient.meta?.collected_by || "Self / Lab Staff"}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Intake Registration Date & Time</p>
                    <p className="font-medium text-foreground mt-0.5">
                      {(viewPatient.created_at || viewPatient.createdAt)
                        ? new Date((viewPatient.created_at || viewPatient.createdAt) as string).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })
                        : "N/A"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 5: Residential & Geographic Address */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-foreground font-bold text-xs uppercase tracking-wider">
                  <MapPin className="h-4 w-4 text-primary" />
                  <span>Residential & Geographic Address</span>
                </div>

                <div className="p-4 rounded-xl border border-border/70 bg-background/60 space-y-2">
                  <p className="text-foreground text-xs leading-relaxed font-medium">
                    {viewPatient.address && viewPatient.address.trim() !== ""
                      ? viewPatient.address
                      : "No physical street address recorded."}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/50 text-[11px]">
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-bold">City / Town</span>
                      <span className="font-semibold text-foreground">{viewPatient.city || viewPatient.meta?.city || "—"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-bold">District</span>
                      <span className="font-semibold text-foreground">{viewPatient.district || viewPatient.meta?.district || "—"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-bold">State</span>
                      <span className="font-semibold text-foreground">{viewPatient.state || viewPatient.meta?.state || "—"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-bold">Pincode</span>
                      <span className="font-mono font-semibold text-foreground">{viewPatient.pincode || viewPatient.meta?.pincode || "—"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 6: Specimen Tubes & Vial Barcodes */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-foreground font-bold text-xs uppercase tracking-wider">
                    <Barcode className="h-4 w-4 text-primary" />
                    <span>Specimen Tubes & Assigned Barcodes</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const b = viewPatient.vial_barcode || viewPatient.vialBarcode || viewPatient.meta?.vial_barcode;
                      if (b) handleCopyBarcode(b);
                    }}
                    className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedBarcode === (viewPatient.vial_barcode || viewPatient.vialBarcode) ? "Copied Primary!" : "Copy Primary Barcode"}</span>
                  </button>
                </div>

                <div className="p-4 rounded-xl border border-border/70 bg-background/60 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-card border border-border/80">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-muted-foreground">Primary Vial Barcode</span>
                      <p className="font-mono font-black text-sm text-primary tracking-wide">
                        {viewPatient.vial_barcode || viewPatient.vialBarcode || viewPatient.meta?.vial_barcode || "—"}
                      </p>
                    </div>
                    {viewPatient.vial_barcode && (
                      <div className="flex items-center gap-1.5 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => {
                            const rep = viewPatient?.reports?.[0];
                            const preset = thermalPreset === "a4" ? "50x25" : thermalPreset;
                            printBarcodeLabels({
                              labels: [{
                                code: viewPatient.vial_barcode!,
                                patientName: viewPatient.name,
                                patientAge: viewPatient.age,
                                patientGender: viewPatient.gender,
                                patientId: rep?.custom_id || rep?.customId || viewPatient.custom_id || viewPatient.customId,
                                refDoctor: viewPatient.ref_doctor || viewPatient.refDoctor,
                                collectionCenter: viewPatient.collected_at || viewPatient.collectedAt,
                              }],
                              copiesPerLabel: 1,
                              mode: "thermal",
                              thermalPreset: preset,
                              sheetTitle: `Thermal Barcode - ${viewPatient.name || "Patient"}`,
                            });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-bold text-[11px] flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                          title="Print Barcode sticker"
                        >
                          <Printer className="h-3 w-3 text-primary" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyBarcode(viewPatient.vial_barcode!)}
                          className="px-3 py-1.5 rounded-lg border border-border bg-muted/60 hover:bg-muted text-foreground font-bold text-[11px] flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          {copiedBarcode === viewPatient.vial_barcode ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
                          <span>{copiedBarcode === viewPatient.vial_barcode ? "Copied!" : "Copy"}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Multi-Vial Tube Breakdown */}
                  {(() => {
                    const vialList = getPatientVialList(viewPatient);
                    if (vialList.length === 0) return null;
                    return (
                      <div className="space-y-2 pt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <TestTube2 className="h-3 w-3 text-primary" />
                          <span>Specimen Vacutainer Tubes ({vialList.length})</span>
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {vialList.map((tube) => (
                            <div
                              key={tube.tubeType + tube.code}
                              className="p-3 rounded-xl border border-border/80 bg-card flex flex-col justify-between space-y-2 shadow-2xs"
                              style={{ borderLeftWidth: 3, borderLeftColor: tube.capColor }}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-xs text-foreground flex items-center gap-1.5 truncate">
                                  <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ backgroundColor: tube.capColor }} />
                                  {tube.title}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const rep = viewPatient?.reports?.[0];
                                      const preset = thermalPreset === "a4" ? "50x25" : thermalPreset;
                                      printBarcodeLabels({
                                        labels: [{
                                          code: tube.code,
                                          tubeType: tube.tubeType,
                                          specimenType: tube.specimenType,
                                          title: tube.title,
                                          patientName: viewPatient.name,
                                          patientAge: viewPatient.age,
                                          patientGender: viewPatient.gender,
                                          patientId: rep?.custom_id || rep?.customId || viewPatient.custom_id || viewPatient.customId,
                                          refDoctor: viewPatient.ref_doctor || viewPatient.refDoctor,
                                          collectionCenter: viewPatient.collected_at || viewPatient.collectedAt,
                                        }],
                                        copiesPerLabel: 1,
                                        mode: "thermal",
                                        thermalPreset: preset,
                                        sheetTitle: `${tube.tubeType} Thermal Barcode - ${viewPatient.name || "Patient"}`,
                                      });
                                    }}
                                    className="p-1 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                                    title={`Print ${tube.tubeType} Barcode sticker`}
                                  >
                                    <Printer className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyBarcode(tube.code)}
                                    className="p-1 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                                    title="Copy barcode"
                                  >
                                    {copiedBarcode === tube.code ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                                  </button>
                                </div>
                              </div>
                              <p className="text-[10px] text-muted-foreground truncate">{tube.specimenType}</p>
                              <div className="bg-muted/40 p-1.5 rounded font-mono text-xs font-black text-foreground truncate select-all">
                                {tube.code}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 3. DEDICATED VIAL BARCODES POPUP MODAL (EXPANDED & RESPONSIVE HORIZONTAL LAYOUT) */}
      <Dialog open={!!barcodeModalPatient} onOpenChange={() => setBarcodeModalPatient(null)}>
        <DialogContent
          hideClose
          className="max-w-[96vw] sm:max-w-4xl lg:max-w-5xl w-full rounded-3xl bg-card border border-border/80 p-0 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
        >
          <DialogTitle className="sr-only">Specimen Vial Barcodes</DialogTitle>
          
          {barcodeModalPatient && (() => {
            const vialList = getPatientVialList(barcodeModalPatient);
            const patMeta = getPatientMeta(barcodeModalPatient);
            const primaryCode = barcodeModalPatient.vial_barcode || barcodeModalPatient.vialBarcode || patMeta.vial_barcode || barcodeModalPatient.custom_id || barcodeModalPatient.customId || "—";
            const patientId = barcodeModalPatient.custom_id || barcodeModalPatient.customId || "";
            const patientName = barcodeModalPatient.name || "Patient";
            const patientGender = barcodeModalPatient.gender || "—";
            const patientAge = barcodeModalPatient.age ? `${barcodeModalPatient.age} Y` : "—";
            const refDoctor = barcodeModalPatient.ref_doctor || barcodeModalPatient.refDoctor || "Self";
            const collectionPoint = barcodeModalPatient.collected_at || barcodeModalPatient.collectedAt || "Main Lab";

            const handleCopyAll = () => {
              if (vialList.length === 0) return;
              const allCodes = vialList.map(v => `${v.tubeType}: ${v.code}`).join("\n");
              handleCopyBarcode(allCodes);
            };

            return (
              <div className="flex flex-col h-full overflow-hidden">
                {/* Modal Header */}
                <div className="px-5 sm:px-7 py-4 border-b border-border bg-card flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-3.5">
                    <div className="h-11 w-11 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                      <Barcode className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-base font-semibold text-foreground">Specimen Vial Barcodes</h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-primary/15 text-primary text-[11px] font-black border border-primary/25">
                          {vialList.length > 0 ? `${vialList.length} ${vialList.length === 1 ? "Specimen Tube" : "Specimen Tubes"} Registered` : "No Barcodes"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground">{patientName}</span>
                        <span className="text-muted-foreground/50">·</span>
                        <span>{patientGender}, {patientAge}</span>
                        {patientId && (
                          <>
                            <span className="text-muted-foreground/50">·</span>
                            <span className="font-mono font-bold text-primary">{patientId}</span>
                          </>
                        )}
                        <span className="text-muted-foreground/50">·</span>
                        <span>Dr: <strong className="text-foreground/90">{refDoctor}</strong></span>
                        {collectionPoint && (
                          <>
                            <span className="text-muted-foreground/50">·</span>
                            <span>Centre: <strong className="text-foreground/90">{collectionPoint}</strong></span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBarcodeModalPatient(null)}
                      className="rounded-full h-8 w-8 flex items-center justify-center text-muted-foreground bg-muted/60 hover:bg-muted hover:text-foreground transition-all focus:outline-none cursor-pointer shadow-xs"
                      title="Close dialog"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Modal Body (Scrollable with Horizontal Room) */}
                <div className="p-5 sm:p-7 overflow-y-auto space-y-4 text-xs flex-1 custom-scrollbar">
                  {vialList.length > 1 && (
                    <div className="flex items-center justify-between pb-1">
                      <div className="flex items-center gap-2">
                        <TestTube2 className="h-4 w-4 text-primary" />
                        <span className="text-xs font-bold uppercase text-foreground tracking-wider">
                          Registered Specimen Vacutainers &amp; Vials ({vialList.length})
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyAll}
                        className="text-xs font-bold text-primary hover:underline flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy All Barcodes</span>
                      </button>
                    </div>
                  )}

                  {vialList.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-border text-center space-y-2 text-muted-foreground bg-muted/20 my-auto">
                      <TestTube2 className="h-10 w-10 mx-auto opacity-30 mb-2 text-primary" />
                      <p className="font-bold text-foreground text-sm">No Specimen Barcodes Registered</p>
                      <p className="text-xs max-w-md mx-auto">
                        No specimen vial barcodes were entered during patient registration. You can edit this patient to assign specimen vial barcodes.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {vialList.map((tube, idx) => (
                        <div
                          key={tube.tubeType + tube.code + idx}
                          className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-background hover:bg-muted/15 transition-all flex flex-col justify-between space-y-3.5 shadow-xs relative overflow-hidden"
                          style={{ borderLeftWidth: 5, borderLeftColor: tube.capColor }}
                        >
                          {/* Card Top: Tube Cap Dot, Title, Tube Type Badge & Copy Button */}
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-3">
                              <span
                                className="w-7 h-7 rounded-full text-white text-xs font-black flex items-center justify-center shrink-0 shadow-xs mt-0.5"
                                style={{ backgroundColor: tube.capColor }}
                              >
                                #{idx + 1}
                              </span>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h5 className="font-bold text-sm text-foreground leading-snug">{tube.title}</h5>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${tube.badgeBg} ${tube.badgeBorder} ${tube.badgeText}`}
                                  >
                                    {tube.tubeType}
                                  </span>
                                </div>
                                <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                                  {tube.capName} · <span className="italic">{tube.specimenType}</span>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const rep = barcodeModalPatient?.reports?.[0];
                                  const preset = thermalPreset === "a4" ? "50x25" : thermalPreset;
                                  printBarcodeLabels({
                                    labels: [{
                                      code: tube.code,
                                      tubeType: tube.tubeType,
                                      specimenType: tube.specimenType,
                                      title: tube.title,
                                      patientName: patientName,
                                      patientAge: patientAge,
                                      patientGender: patientGender,
                                      patientId: rep?.custom_id || rep?.customId || patientId,
                                      refDoctor: refDoctor,
                                      collectionCenter: collectionPoint,
                                    }],
                                    copiesPerLabel: 1,
                                    mode: "thermal",
                                    thermalPreset: preset,
                                    sheetTitle: `${tube.tubeType} Thermal Barcode - ${patientName}`,
                                  });
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                                title={`Print ${tube.tubeType} thermal barcode label (${thermalPreset})`}
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>Print</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCopyBarcode(tube.code)}
                                className="px-2.5 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs shrink-0"
                                title={`Copy ${tube.tubeType} Barcode`}
                              >
                                {copiedBarcode === tube.code ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    <span className="text-emerald-600">Copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Middle Specs: Additive & Department Tests */}
                          <div className="text-[11px] text-muted-foreground bg-muted/40 p-2.5 rounded-xl border border-border/60 space-y-1">
                            <div className="flex items-center gap-1">
                              <span className="font-bold text-foreground/80">Additive:</span>
                              <span className="truncate">{tube.additive}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="font-bold text-foreground/80">Clinical:</span>
                              <span className="truncate">{tube.department}</span>
                            </div>
                          </div>

                          {/* Bottom: Barcode Number & High-Res Barcode SVG */}
                          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-zinc-950 p-3.5 rounded-xl border border-border/80 shadow-2xs">
                            <div className="text-center sm:text-left min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Tube Barcode</span>
                              <p className="font-mono font-black text-base text-foreground tracking-wider select-all mt-0.5 truncate">
                                {tube.code}
                              </p>
                            </div>

                            {tube.code && (
                              <div className="p-1.5 bg-white rounded-lg border border-zinc-200 shrink-0 shadow-2xs flex items-center justify-center">
                                <BarcodeSVG value={tube.code} width={1.15} height={28} fontSize={8} />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Modal Footer (Spacious Horizontal Controls) */}
                <div className="px-5 sm:px-7 py-4 border-t border-border/80 bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Printer className="h-4 w-4 text-primary shrink-0" />
                    <span className="font-medium text-foreground">Thermal Label Size:</span>
                    <select
                      aria-label="Thermal barcode label size"
                      value={thermalPreset === "a4" ? "50x25" : thermalPreset}
                      onChange={(e) => {
                        const val = e.target.value as ThermalLabelPresetId;
                        setThermalPreset(val);
                        saveThermalLabelPreset(val);
                      }}
                      className="h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground outline-none cursor-pointer"
                    >
                      {THERMAL_LABEL_PRESETS.filter((p) => p.mode === "thermal").map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end flex-wrap">
                    {vialList.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const rep = barcodeModalPatient?.reports?.[0];
                          const preset = thermalPreset === "a4" ? "50x25" : thermalPreset;
                          printBarcodeLabels({
                            labels: vialList.map((t) => ({
                              code: t.code,
                              tubeType: t.tubeType,
                              specimenType: t.specimenType,
                              title: t.title,
                              patientName: patientName,
                              patientAge: patientAge,
                              patientGender: patientGender,
                              patientId: rep?.custom_id || rep?.customId || patientId,
                              refDoctor: refDoctor,
                              collectionCenter: collectionPoint,
                            })),
                            copiesPerLabel: 1,
                            mode: "thermal",
                            thermalPreset: preset,
                            sheetTitle: `All Thermal Barcodes - ${patientName}`,
                          });
                        }}
                        className="px-4 py-2 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                        title={`Print all specimen barcode stickers on thermal label (${thermalPreset})`}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Print All Barcodes ({vialList.length})</span>
                      </button>
                    )}
                    {vialList.length > 1 && (
                      <button
                        type="button"
                        onClick={handleCopyAll}
                        className="px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted text-foreground font-bold text-xs transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
                      >
                        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>Copy All ({vialList.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setBarcodeModalPatient(null)}
                      className="px-6 py-2 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Done / Close
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* 3. REJECT SAMPLE MODAL (Fully Structured Mobile & Desktop Layout) */}
      <Dialog open={!isB2B && !!rejectPatient} onOpenChange={() => setRejectPatient(null)}>
        <DialogContent className="max-w-md w-[calc(100vw-2rem)] sm:w-full max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl bg-card border border-border/80 shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200">
          <DialogTitle className="sr-only">Reject Laboratory Sample</DialogTitle>
          
          {/* Top Header with dedicated close button clearance */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-border/80 bg-muted/20 pr-12 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                <Ban className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-bold text-foreground truncate">
                  Reject Laboratory Sample
                </h3>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
                  Mark specimen as clinically rejected. Bills remain intact.
                </p>
              </div>
            </div>
          </div>

          {/* Scrollable Content Body */}
          <div className="p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[calc(92vh-8.5rem)] custom-scrollbar">
            {/* Patient & Specimen Info */}
            <div className="p-3.5 rounded-xl border border-border/70 bg-muted/30 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground text-[11px] uppercase font-semibold shrink-0">Patient</span>
                <span className="font-bold text-foreground text-xs truncate text-right">{rejectPatient?.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/40">
                <span className="text-muted-foreground text-[11px] uppercase font-semibold shrink-0">PID / Barcode</span>
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-right">
                  <span className="font-bold text-primary">{rejectPatient?.custom_id || rejectPatient?.customId || "—"}</span>
                  {rejectPatient?.vial_barcode && <span className="text-muted-foreground">· {rejectPatient.vial_barcode}</span>}
                </div>
              </div>
              {rejectPatient?.meta?.sample_status === 'REJECTED' && (
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-rose-500/20 text-rose-600 dark:text-rose-400 font-medium">
                  <span className="text-[11px] uppercase font-semibold shrink-0">Current Status</span>
                  <span className="text-[11px] font-bold text-right truncate">Already Rejected ({rejectPatient?.meta?.rejection_reason || 'Hemolytic'})</span>
                </div>
              )}
            </div>

            {/* Rejection Reason Selector */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">Clinical Rejection Reason</Label>
              <Select value={rejectReason} onValueChange={setRejectReason}>
                <SelectTrigger className="w-full h-10 text-xs rounded-xl border-border bg-background cursor-pointer">
                  <SelectValue placeholder="Select clinical reason" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Hemolyzed / Hemolytic Sample">Hemolyzed / Hemolytic Sample</SelectItem>
                  <SelectItem value="Clotted / Coagulated Specimen">Clotted / Coagulated Specimen</SelectItem>
                  <SelectItem value="Insufficient Sample Quantity (QNS)">Insufficient Sample Quantity (QNS)</SelectItem>
                  <SelectItem value="Wrong Collection Tube / Container">Wrong Collection Tube / Container</SelectItem>
                  <SelectItem value="Lipemic / Icteric Specimen">Lipemic / Icteric Specimen</SelectItem>
                  <SelectItem value="Contaminated / Leaked Specimen">Contaminated / Leaked Specimen</SelectItem>
                  <SelectItem value="Improper Storage / Cold Chain Broken">Improper Storage / Cold Chain Broken</SelectItem>
                  <SelectItem value="Other">Other (Specify below)</SelectItem>
                </SelectContent>
              </Select>

              {rejectReason === "Other" && (
                <div className="mt-2">
                  <Input
                    placeholder="Enter custom rejection reason..."
                    value={customRejectReason}
                    onChange={(e) => setCustomRejectReason(e.target.value)}
                    className="h-10 text-xs rounded-xl border-border bg-background"
                  />
                </div>
              )}
            </div>

            {/* Financial Safety Notice */}
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" /> Financial &amp; Audit Safety:
              </p>
              <p className="leading-relaxed text-[11px] text-muted-foreground">
                Rejecting this sample will <strong>NOT</strong> delete the billing ledger or alter B2B wallet deductions. If this is a B2B client, they will be notified to register a fresh sample.
              </p>
            </div>
          </div>

          {/* Dedicated Fixed Footer */}
          <div className="px-4 sm:px-6 py-3 border-t border-border/80 bg-muted/10 shrink-0">
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-2.5">
              {rejectPatient?.meta?.sample_status === 'REJECTED' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    if (!rejectPatient) return;
                    setRejecting(true);
                    try {
                      await fetchFromLaravel(`/patients/${rejectPatient.id}/reject-sample`, {
                        method: "POST",
                        body: JSON.stringify({ action: "RESTORE" })
                      });
                      toast.success("Sample restored to active status");
                      await fetchPatients();
                      setRejectPatient(null);
                    } catch (err: any) {
                      toast.error(err.message || "Failed to restore sample");
                    } finally {
                      setRejecting(false);
                    }
                  }}
                  disabled={rejecting}
                  className="w-full sm:w-auto h-10 sm:h-9 text-xs font-semibold text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10 cursor-pointer order-last sm:order-first"
                >
                  Restore to Active
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectPatient(null)}
                className="w-full sm:w-auto h-10 sm:h-9 text-xs font-semibold text-foreground cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleRejectSample}
                disabled={rejecting || (rejectReason === "Other" && !customRejectReason.trim())}
                className="w-full sm:w-auto h-10 sm:h-9 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {rejecting ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : <Ban className="h-4 w-4 shrink-0" />}
                <span>{rejectPatient?.meta?.sample_status === 'REJECTED' ? "Update Rejection" : "Confirm Rejection"}</span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

            {/* Delete Bill Confirmation Modal */}
      <Dialog
        open={deleteBillDialog.isOpen}
        onOpenChange={(open) => {
          if (!deleteBillDialog.isDeleting) {
            setDeleteBillDialog((prev) => ({ ...prev, isOpen: open }));
          }
        }}
      >
        <DialogContent className="max-w-md p-6 rounded-2xl bg-card border border-border/80 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-foreground">
                  Delete Bill Permanently?
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  This action cannot be undone.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="py-3 text-xs text-muted-foreground space-y-2">
            <p>
              Are you sure you want to delete bill <span className="font-semibold text-foreground font-mono">#{deleteBillDialog.billCustomId}</span> for patient <span className="font-semibold text-foreground">{deleteBillDialog.patient?.name}</span>?
            </p>
            {deleteBillDialog.amount != null && (
              <p className="text-xs">
                Bill Amount: <span className="font-semibold text-foreground">₹{deleteBillDialog.amount}</span>
              </p>
            )}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-400">
              Warning: Deleting this bill will also remove associated test reports, results, and payment records from the database.
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleteBillDialog.isDeleting}
              onClick={() => setDeleteBillDialog({ isOpen: false, patient: null, billId: null, billCustomId: null, amount: null, isDeleting: false })}
              className="h-8 text-xs font-semibold rounded-lg"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleteBillDialog.isDeleting}
              onClick={handleConfirmDeleteBill}
              className="h-8 text-xs font-semibold rounded-lg gap-1.5"
            >
              {deleteBillDialog.isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Permanently</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

{/* Fullscreen Print Report Modal */}
      {printReport && (
        <FullscreenPrintReportModal
          open={showPrintModal}
          onOpenChange={(open) => {
            setShowPrintModal(open);
            if (!open) setPrintReport(null);
          }}
          report={printReport}
        />
      )}

    </div>
  );
}
