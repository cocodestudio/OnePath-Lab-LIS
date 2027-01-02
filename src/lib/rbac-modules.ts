export type AdminModuleKey =
  | "mod_overview"
  | "mod_add_patient"
  | "mod_patients"
  | "mod_today_samples"
  | "mod_reports"
  | "mod_smart_report"
  | "mod_billing"
  | "mod_dues"
  | "mod_monthly_business"
  | "mod_cases"
  | "mod_b2b"
  | "mod_tests"
  | "mod_inventory"
  | "mod_settings"
  | "mod_support"
  | "mod_refer";

export type B2bModuleKey =
  | "mod_overview"
  | "mod_add_patient"
  | "mod_bulk_booking"
  | "mod_patients"
  | "mod_today_samples"
  | "mod_sample_exceptions"
  | "mod_clinical_queries"
  | "mod_reports"
  | "mod_wallet"
  | "mod_billing"
  | "mod_revenue"
  | "mod_ratelist"
  | "mod_b2b_inventory"
  | "mod_b2b_branding"
  | "mod_b2b_staff"
  | "mod_sub_franchises"
  | "mod_b2b_profile"
  | "mod_support";

export type PortalModuleKey = AdminModuleKey | B2bModuleKey;

export const RBAC_SCOPED_MARKER = "rbac_scoped" as const;
export const READ_ONLY_MARKER = "read_only" as const;

export const WRITE_PERMISSION_KEYS: readonly string[] = [
  "can_register_patients",
  "can_edit_demographics",
  "can_scan_barcodes",
  "can_manage_billing",
  "can_generate_order_bill",
  "can_edit_test_price",
  "can_enter_results",
  "can_approve_reports",
  "can_manage_settings",
];

export const RECEPTIONIST_ADMIN_ONLY_MODULES: readonly AdminModuleKey[] = [
  "mod_settings",
  "mod_b2b",
];

export interface AdminModuleDefinition {
  key: AdminModuleKey;
  label: string;
  description: string;
  category: "Core Operations" | "Clinical & Lab" | "Financial" | "Management & Admin";
  defaultHref: string;
}

export const ADMIN_MODULE_DEFINITIONS: AdminModuleDefinition[] = [
  {
    key: "mod_overview",
    label: "Overview Dashboard",
    description: "Main dashboard KPIs, daily stats, and pending workload summary",
    category: "Core Operations",
    defaultHref: "/dashboard",
  },
  {
    key: "mod_add_patient",
    label: "Add Patient (+ Registration)",
    description: "Register new patients, assign tests, and generate intake bills",
    category: "Core Operations",
    defaultHref: "/dashboard/patients/register",
  },
  {
    key: "mod_patients",
    label: "Patients Directory",
    description: "View patient list, history, demographics, and sample intake queue",
    category: "Core Operations",
    defaultHref: "/dashboard/patients",
  },
  {
    key: "mod_today_samples",
    label: "Today Samples & Barcoding",
    description: "Sample collection, vacutainer barcodes, and tracking workflow",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/today-samples",
  },
  {
    key: "mod_reports",
    label: "Reports & Result Entry",
    description: "Enter lab test results, upload attachments, and generate/print PDFs",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/reports",
  },
  {
    key: "mod_smart_report",
    label: "AI Smart Reports",
    description: "Generate AI-assisted smart clinical report insights",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/smart-report",
  },
  {
    key: "mod_tests",
    label: "Tests, Worksheets & Rate Lists",
    description: "Test catalog, test counts, worksheets, packages, and rate lists",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/tests",
  },
  {
    key: "mod_inventory",
    label: "Lab Inventory",
    description: "View reagents, stock levels, and manage inventory items",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/inventory",
  },
  {
    key: "mod_billing",
    label: "Billing & Invoices",
    description: "View invoices, daily cash/UPI split, and billing records",
    category: "Financial",
    defaultHref: "/dashboard/billing",
  },
  {
    key: "mod_dues",
    label: "Due Reports & Collections",
    description: "View pending patient balances and collect back dues",
    category: "Financial",
    defaultHref: "/dashboard/billing/dues",
  },
  {
    key: "mod_monthly_business",
    label: "Monthly Business Report",
    description: "Daily revenue register, monthly totals, and financial reconciliation",
    category: "Financial",
    defaultHref: "/dashboard/billing/monthly-expenses",
  },
  {
    key: "mod_cases",
    label: "Cases, Referrals & Outsource",
    description: "Referral doctors, doctor portal commissions, and outsource cases",
    category: "Management & Admin",
    defaultHref: "/dashboard/doctors",
  },
  {
    key: "mod_b2b",
    label: "B2B & Collection Centers",
    description: "B2B partner sales ledger, rate lists, and collection center wallets",
    category: "Management & Admin",
    defaultHref: "/dashboard/b2b/sales",
  },
  {
    key: "mod_settings",
    label: "Settings & RBAC",
    description: "Lab profile, letterhead, subscription, webhooks, and staff access",
    category: "Management & Admin",
    defaultHref: "/dashboard/settings",
  },
  {
    key: "mod_support",
    label: "Help & Support",
    description: "Support tickets and help documentation",
    category: "Management & Admin",
    defaultHref: "/dashboard/support",
  },
  {
    key: "mod_refer",
    label: "Refer & Earn",
    description: "Lab referral rewards and partner invites",
    category: "Management & Admin",
    defaultHref: "/dashboard/refer",
  },
];

export const ALL_ADMIN_MODULE_KEYS: AdminModuleKey[] = ADMIN_MODULE_DEFINITIONS.map(
  (item) => item.key
);

export const DEFAULT_LAB_TECHNICIAN_MODULES: string[] = [
  RBAC_SCOPED_MARKER,
  "mod_overview",
  "mod_patients",
  "mod_today_samples",
  "mod_reports",
  "mod_tests",
  "mod_inventory",
  "mod_support",
  "can_enter_results",
  "can_print_reports",
  "can_scan_barcodes",
];

export const DEFAULT_VIEW_ONLY_MODULES: string[] = [
  RBAC_SCOPED_MARKER,
  READ_ONLY_MARKER,
  "mod_overview",
  "mod_patients",
  "mod_today_samples",
  "mod_reports",
  "can_print_reports",
];

export const DEFAULT_RECEPTIONIST_MODULES: string[] = [
  RBAC_SCOPED_MARKER,
  "mod_overview",
  "mod_add_patient",
  "mod_patients",
  "mod_today_samples",
  "mod_reports",
  "mod_billing",
  "mod_dues",
  "mod_monthly_business",
  "mod_support",
  "can_register_patients",
  "can_edit_demographics",
  "can_manage_billing",
  "can_generate_order_bill",
  "can_scan_barcodes",
  "can_print_reports",
  "can_edit_test_price",
];

export const LEGACY_RECEPTIONIST_MODULE_KEYS: readonly AdminModuleKey[] = [
  "mod_overview",
  "mod_add_patient",
  "mod_patients",
  "mod_today_samples",
  "mod_reports",
  "mod_billing",
  "mod_dues",
  "mod_monthly_business",
  "mod_support",
];

export const DEFAULT_COLLECTION_CENTER_MODULES: string[] = [
  RBAC_SCOPED_MARKER,
  "mod_overview",
  "mod_add_patient",
  "mod_patients",
  "mod_today_samples",
  "mod_reports",
  "mod_billing",
  "mod_dues",
  "mod_monthly_business",
  "mod_support",
  "can_register_patients",
  "can_edit_demographics",
  "can_scan_barcodes",
  "can_manage_billing",
  "can_edit_test_price",
  "can_print_reports",
];

export const LEGACY_COLLECTION_CENTER_MODULE_KEYS: readonly AdminModuleKey[] = [
  "mod_overview",
  "mod_add_patient",
  "mod_patients",
  "mod_today_samples",
  "mod_reports",
  "mod_billing",
  "mod_dues",
  "mod_monthly_business",
  "mod_support",
];

export interface PortalModuleDefinition {
  key: B2bModuleKey;
  label: string;
  description: string;
  category: "Core Operations" | "Clinical & Lab" | "Finance & Wallet" | "Partner Controls & Branding" | "Support";
  defaultHref: string;
}

export const B2B_MODULE_DEFINITIONS: PortalModuleDefinition[] = [
  {
    key: "mod_overview",
    label: "Overview Dashboard",
    description: "Partner KPIs, 5-day booking matrix, and missing/critical sample alerts",
    category: "Core Operations",
    defaultHref: "/dashboard",
  },
  {
    key: "mod_add_patient",
    label: "New Requisition (+ Registration)",
    description: "Register new B2B patient samples and apply partner rate tariff",
    category: "Core Operations",
    defaultHref: "/dashboard/patients/register",
  },
  {
    key: "mod_bulk_booking",
    label: "Smart Bulk Booking (Excel/CSV)",
    description: "Batch import patient requisitions & tube barcodes via spreadsheet",
    category: "Core Operations",
    defaultHref: "/dashboard/b2b/bulk-booking",
  },
  {
    key: "mod_patients",
    label: "Patients Directory",
    description: "View partner patient list, test orders, and requisition details",
    category: "Core Operations",
    defaultHref: "/dashboard/patients",
  },
  {
    key: "mod_today_samples",
    label: "Today Samples & Barcoding",
    description: "Sample pickup queue, stage codes, TAT timers, and vacutainer barcodes",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/today-samples",
  },
  {
    key: "mod_sample_exceptions",
    label: "Sample Exceptions & Add Tests",
    description: "Append additional tests to existing bookings, resend cancelled tests, extra samples & slide requests",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/b2b/exceptions",
  },
  {
    key: "mod_clinical_queries",
    label: "Clinical History Chat",
    description: "Two-way clinical history clarification thread between partner and central lab",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/b2b/clinical-history",
  },
  {
    key: "mod_reports",
    label: "Reports & PDF Downloads",
    description: "Status tabs, letterhead/plain print options, bulk download & PDFs",
    category: "Clinical & Lab",
    defaultHref: "/dashboard/reports",
  },
  {
    key: "mod_wallet",
    label: "Wallet & Payments",
    description: "Topbar live balance chip, credit limit, recharge funds, and passbook ledger",
    category: "Finance & Wallet",
    defaultHref: "/dashboard/wallet",
  },
  {
    key: "mod_billing",
    label: "Billing & Invoices",
    description: "View partner patient bills and invoice records",
    category: "Finance & Wallet",
    defaultHref: "/dashboard/billing",
  },
  {
    key: "mod_revenue",
    label: "Revenue & Ledger",
    description: "Track B2B margins, billed volume, and partner financial statements",
    category: "Finance & Wallet",
    defaultHref: "/dashboard/revenue",
  },
  {
    key: "mod_ratelist",
    label: "B2B Rate List",
    description: "Confidential wholesale tariff, exportable price list, and dummy sample report preview",
    category: "Finance & Wallet",
    defaultHref: "/dashboard/ratelist",
  },
  {
    key: "mod_b2b_inventory",
    label: "Consumables & Stock Requests",
    description: "Request sample tubes, envelopes & letterpads from lab and track partner stock",
    category: "Partner Controls & Branding",
    defaultHref: "/dashboard/b2b/inventory",
  },
  {
    key: "mod_b2b_branding",
    label: "White-Label Report & Bill Builder",
    description: "Configure partner letterhead, logo, margins, watermark & doctor signature",
    category: "Partner Controls & Branding",
    defaultHref: "/dashboard/b2b/branding",
  },
  {
    key: "mod_b2b_staff",
    label: "Manage Partner Staff",
    description: "Create and scope sub-user staff logins under this B2B partner",
    category: "Partner Controls & Branding",
    defaultHref: "/dashboard/b2b/staff",
  },
  {
    key: "mod_sub_franchises",
    label: "Sub-Franchise Network & Pricing",
    description: "Manage sub-franchise centers, lock switches, business detail & transfer pricing",
    category: "Partner Controls & Branding",
    defaultHref: "/dashboard/b2b/sub-franchises",
  },
  {
    key: "mod_b2b_profile",
    label: "Partner Profile, KYC & Certificates",
    description: "Manage KYC Aadhaar/PAN documents, Authorization Letter & Franchise Certificate",
    category: "Partner Controls & Branding",
    defaultHref: "/dashboard/b2b/profile",
  },
  {
    key: "mod_support",
    label: "Help & Support",
    description: "Partner support tickets and assistance",
    category: "Support",
    defaultHref: "/dashboard/support",
  },
];

export const DEFAULT_B2B_MODULES: string[] = [
  RBAC_SCOPED_MARKER,
  "mod_overview",
  "mod_add_patient",
  "mod_bulk_booking",
  "mod_patients",
  "mod_today_samples",
  "mod_sample_exceptions",
  "mod_clinical_queries",
  "mod_reports",
  "mod_wallet",
  "mod_billing",
  "mod_revenue",
  "mod_ratelist",
  "mod_b2b_profile",
  "mod_support",
  "can_register_patients",
  "can_edit_demographics",
  "can_manage_billing",
  "can_generate_order_bill",
  "can_edit_test_price",
  "can_print_reports",
];

export const LEGACY_B2B_MODULE_KEYS: readonly B2bModuleKey[] = [
  "mod_overview",
  "mod_add_patient",
  "mod_patients",
  "mod_today_samples",
  "mod_reports",
  "mod_wallet",
  "mod_billing",
  "mod_revenue",
  "mod_ratelist",
  "mod_support",
];

export const ALL_B2B_MODULE_KEYS: B2bModuleKey[] = B2B_MODULE_DEFINITIONS.map((m) => m.key);

const UNRESTRICTED_ADMIN_ROLES = new Set([
  "ADMIN",
  "SUPER_ADMIN",
  "LAB_ADMIN",
  "OWNER",
  "PATHOLOGIST",
]);

export interface RbacUserLike {
  role?: string | null;
  permissions?: unknown;
}

export function normalizeUserPermissions(permissions: unknown): string[] {
  if (!Array.isArray(permissions)) return [];
  return permissions
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter((p) => p.length > 0);
}

/**
 * Determines whether a STAFF user uses granular Admin-portal module restrictions.
 * Legacy STAFF accounts with no rbac_scoped/mod_* keys stay backwards-compatible.
 */
export function isScopedStaffUser(user?: RbacUserLike | null): boolean {
  if (!user) return false;
  const role = (user.role || "").toUpperCase();
  if (role !== "STAFF") return false;
  const perms = normalizeUserPermissions(user.permissions);
  if (perms.includes(RBAC_SCOPED_MARKER) || perms.includes(READ_ONLY_MARKER)) return true;
  return perms.some((p) => p.startsWith("mod_") || p.startsWith("can_"));
}

/**
 * Determines whether a RECEPTIONIST account uses Admin-configured granular module scoping.
 * Legacy RECEPTIONIST accounts with no rbac_scoped/mod_* keys preserve backwards compatibility.
 */
export function isScopedReceptionistUser(user?: RbacUserLike | null): boolean {
  if (!user) return false;
  const role = (user.role || "").toUpperCase();
  if (role !== "RECEPTIONIST") return false;
  const perms = normalizeUserPermissions(user.permissions);
  if (perms.includes(RBAC_SCOPED_MARKER) || perms.includes(READ_ONLY_MARKER)) return true;
  return perms.some((p) => p.startsWith("mod_"));
}

/**
 * True when either STAFF or RECEPTIONIST uses granular module permissions.
 */
export function isScopedCollectionCenterUser(user?: RbacUserLike | null): boolean {
  if (!user) return false;
  const role = (user.role || "").toUpperCase().trim();
  if (role !== "COLLECTION_CENTER" && role !== "COLLECTION_CENTRE") return false;
  const perms = normalizeUserPermissions(user.permissions);
  if (perms.includes(RBAC_SCOPED_MARKER) || perms.includes(READ_ONLY_MARKER)) return true;
  return perms.some((p) => p.startsWith("mod_"));
}

/**
 * Determines whether a B2B partner account uses Admin-configured granular module scoping.
 */
export function isScopedB2bUser(user?: RbacUserLike | null): boolean {
  if (!user) return false;
  const role = (user.role || "").toUpperCase().trim();
  if (role !== "B2B") return false;
  const perms = normalizeUserPermissions(user.permissions);
  if (perms.includes(RBAC_SCOPED_MARKER) || perms.includes(READ_ONLY_MARKER)) return true;
  return perms.some((p) => p.startsWith("mod_"));
}

/**
 * True when STAFF, RECEPTIONIST, COLLECTION_CENTER, or B2B uses granular module permissions.
 */
export function isModuleScopedUser(user?: RbacUserLike | null): boolean {
  return (
    isScopedStaffUser(user) ||
    isScopedReceptionistUser(user) ||
    isScopedCollectionCenterUser(user) ||
    isScopedB2bUser(user)
  );
}

/**
 * Determines whether a scoped STAFF, RECEPTIONIST, COLLECTION_CENTER, or B2B user is locked to View-Only access.
 */
export function isReadOnlyUser(user?: RbacUserLike | null): boolean {
  if (!isModuleScopedUser(user)) return false;
  const perms = normalizeUserPermissions(user?.permissions);
  return perms.includes(READ_ONLY_MARKER);
}

/**
 * Checks if an Admin, Staff, Receptionist, Collection Center, or B2B user can access a portal module.
 */
export function hasModuleAccess(
  user: RbacUserLike | null | undefined,
  moduleKey: PortalModuleKey
): boolean {
  if (!user) return false;
  const role = (user.role || "").toUpperCase().trim();

  if (!role || UNRESTRICTED_ADMIN_ROLES.has(role)) {
    return true;
  }

  if (role === "STAFF") {
    if (!isScopedStaffUser(user)) {
      return true;
    }
    if (isReadOnlyUser(user) && (moduleKey === "mod_add_patient" || moduleKey === "mod_settings")) {
      return false;
    }
    const perms = normalizeUserPermissions(user.permissions);
    return perms.includes(moduleKey);
  }

  if (role === "RECEPTIONIST") {
    if (RECEPTIONIST_ADMIN_ONLY_MODULES.includes(moduleKey as AdminModuleKey)) {
      return false;
    }
    if (!isScopedReceptionistUser(user)) {
      return LEGACY_RECEPTIONIST_MODULE_KEYS.includes(moduleKey as AdminModuleKey);
    }
    if (isReadOnlyUser(user) && (moduleKey === "mod_add_patient" || moduleKey === "mod_settings")) {
      return false;
    }
    const perms = normalizeUserPermissions(user.permissions);
    return perms.includes(moduleKey);
  }

  if (role === "COLLECTION_CENTER" || role === "COLLECTION_CENTRE") {
    if (RECEPTIONIST_ADMIN_ONLY_MODULES.includes(moduleKey as AdminModuleKey)) {
      return false;
    }
    if (moduleKey === "mod_wallet" || moduleKey === "mod_revenue" || moduleKey === "mod_ratelist") {
      return false;
    }
    if (!isScopedCollectionCenterUser(user)) {
      return LEGACY_COLLECTION_CENTER_MODULE_KEYS.includes(moduleKey as AdminModuleKey);
    }
    if (isReadOnlyUser(user) && (moduleKey === "mod_add_patient" || moduleKey === "mod_settings")) {
      return false;
    }
    const perms = normalizeUserPermissions(user.permissions);
    return perms.includes(moduleKey);
  }

  if (role === "B2B") {
    if (!ALL_B2B_MODULE_KEYS.includes(moduleKey as B2bModuleKey)) {
      return false;
    }
    if (!isScopedB2bUser(user)) {
      return LEGACY_B2B_MODULE_KEYS.includes(moduleKey as B2bModuleKey) || moduleKey === "mod_b2b_profile";
    }
    if (
      isReadOnlyUser(user) &&
      (moduleKey === "mod_add_patient" ||
        moduleKey === "mod_bulk_booking" ||
        moduleKey === "mod_sample_exceptions" ||
        moduleKey === "mod_b2b_branding" ||
        moduleKey === "mod_b2b_staff" ||
        moduleKey === "mod_sub_franchises")
    ) {
      return false;
    }
    const perms = normalizeUserPermissions(user.permissions);
    return perms.includes(moduleKey);
  }

  return false;
}

/**
 * Maps any dashboard route pathname to its governing Admin module key.
 * Returns null for universally accessible routes (such as /dashboard/account/profile).
 */
export function getRequiredModuleForPath(pathname?: string | null): AdminModuleKey | null {
  if (!pathname) return null;
  const normalized = pathname.split("?")[0].replace(/\/+$/, "") || "/";

  if (normalized === "/dashboard/account/profile") {
    return null;
  }

  if (normalized === "/dashboard") {
    return "mod_overview";
  }

  if (normalized === "/dashboard/patients/register" || normalized.startsWith("/dashboard/patients/register/")) {
    return "mod_add_patient";
  }
  if (normalized === "/dashboard/patients" || normalized.startsWith("/dashboard/patients/")) {
    return "mod_patients";
  }
  if (
    normalized === "/dashboard/accession" ||
    normalized.startsWith("/dashboard/accession/") ||
    normalized === "/dashboard/today-samples" ||
    normalized.startsWith("/dashboard/today-samples/") ||
    normalized === "/dashboard/track-samples" ||
    normalized.startsWith("/dashboard/track-samples/")
  ) {
    return "mod_today_samples";
  }
  if (
    normalized === "/dashboard/smart-report" ||
    normalized.startsWith("/dashboard/smart-report/") ||
    /^\/dashboard\/reports\/[^/]+\/smart-report(\/|$)/.test(normalized)
  ) {
    return "mod_smart_report";
  }
  if (normalized === "/dashboard/reports" || normalized.startsWith("/dashboard/reports/")) {
    return "mod_reports";
  }
  if (normalized === "/dashboard/billing/monthly-expenses" || normalized.startsWith("/dashboard/billing/monthly-expenses/")) {
    return "mod_monthly_business";
  }
  if (normalized === "/dashboard/billing/account-summary" || normalized.startsWith("/dashboard/billing/account-summary/")) {
    return "mod_monthly_business";
  }
  if (normalized === "/dashboard/billing/dues" || normalized.startsWith("/dashboard/billing/dues/")) {
    return "mod_dues";
  }
  if (normalized === "/dashboard/billing" || normalized.startsWith("/dashboard/billing/")) {
    return "mod_billing";
  }
  if (
    normalized === "/dashboard/doctors" ||
    normalized.startsWith("/dashboard/doctors/") ||
    normalized === "/dashboard/cases" ||
    normalized.startsWith("/dashboard/cases/")
  ) {
    return "mod_cases";
  }
  if (
    normalized === "/dashboard/b2b" ||
    normalized.startsWith("/dashboard/b2b/") ||
    normalized === "/dashboard/ratelist" ||
    normalized.startsWith("/dashboard/ratelist/")
  ) {
    return "mod_b2b";
  }
  if (
    normalized === "/dashboard/tests" ||
    normalized.startsWith("/dashboard/tests/")
  ) {
    return "mod_tests";
  }
  if (normalized === "/dashboard/inventory" || normalized.startsWith("/dashboard/inventory/")) {
    return "mod_inventory";
  }
  if (
    normalized === "/dashboard/settings" ||
    normalized.startsWith("/dashboard/settings/") ||
    normalized === "/dashboard/account/lab" ||
    normalized.startsWith("/dashboard/account/lab/")
  ) {
    return "mod_settings";
  }
  if (normalized === "/dashboard/support" || normalized.startsWith("/dashboard/support/")) {
    return "mod_support";
  }
  if (normalized === "/dashboard/refer" || normalized.startsWith("/dashboard/refer/")) {
    return "mod_refer";
  }

  return null;
}

export function isReadOnlyBlockedPath(pathname?: string | null): boolean {
  if (!pathname) return false;
  const normalized = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  return (
    normalized === "/dashboard/patients/register" ||
    normalized.startsWith("/dashboard/patients/register/") ||
    normalized === "/dashboard/b2b/bulk-booking" ||
    normalized.startsWith("/dashboard/b2b/bulk-booking/") ||
    normalized === "/dashboard/b2b/branding" ||
    normalized.startsWith("/dashboard/b2b/branding/") ||
    normalized === "/dashboard/b2b/staff" ||
    normalized.startsWith("/dashboard/b2b/staff/") ||
    normalized === "/dashboard/b2b/sub-franchises" ||
    normalized.startsWith("/dashboard/b2b/sub-franchises/") ||
    /^\/dashboard\/reports\/[^/]+\/edit(\/|$)/.test(normalized) ||
    normalized === "/dashboard/inventory/manage" ||
    normalized.startsWith("/dashboard/inventory/manage/") ||
    normalized === "/dashboard/doctors/manage" ||
    normalized.startsWith("/dashboard/doctors/manage/") ||
    normalized === "/dashboard/settings" ||
    normalized.startsWith("/dashboard/settings/") ||
    normalized === "/dashboard/account/lab" ||
    normalized.startsWith("/dashboard/account/lab/")
  );
}

export function getRequiredModuleForUserAndPath(
  user: RbacUserLike | null | undefined,
  pathname?: string | null
): PortalModuleKey | null {
  if (!pathname) return null;
  const normalized = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const role = (user?.role || "").toUpperCase().trim();

  if (role === "B2B") {
    if (normalized === "/dashboard/wallet" || normalized.startsWith("/dashboard/wallet/")) {
      return "mod_wallet";
    }
    if (normalized === "/dashboard/revenue" || normalized.startsWith("/dashboard/revenue/")) {
      return "mod_revenue";
    }
    if (normalized === "/dashboard/ratelist" || normalized.startsWith("/dashboard/ratelist/")) {
      return "mod_ratelist";
    }
    if (normalized === "/dashboard/b2b/bulk-booking" || normalized.startsWith("/dashboard/b2b/bulk-booking/")) {
      return "mod_bulk_booking";
    }
    if (normalized === "/dashboard/b2b/exceptions" || normalized.startsWith("/dashboard/b2b/exceptions/")) {
      return "mod_sample_exceptions";
    }
    if (normalized === "/dashboard/b2b/clinical-history" || normalized.startsWith("/dashboard/b2b/clinical-history/")) {
      return "mod_clinical_queries";
    }
    if (normalized === "/dashboard/b2b/inventory" || normalized.startsWith("/dashboard/b2b/inventory/")) {
      return "mod_b2b_inventory";
    }
    if (normalized === "/dashboard/b2b/branding" || normalized.startsWith("/dashboard/b2b/branding/")) {
      return "mod_b2b_branding";
    }
    if (normalized === "/dashboard/b2b/staff" || normalized.startsWith("/dashboard/b2b/staff/")) {
      return "mod_b2b_staff";
    }
    if (normalized === "/dashboard/b2b/sub-franchises" || normalized.startsWith("/dashboard/b2b/sub-franchises/")) {
      return "mod_sub_franchises";
    }
    if (normalized === "/dashboard/b2b/profile" || normalized.startsWith("/dashboard/b2b/profile/")) {
      return "mod_b2b_profile";
    }
    // B2B users must NEVER access Admin /dashboard/b2b (Sales) or /dashboard/b2b/wallets directly
    if (normalized === "/dashboard/b2b" || normalized.startsWith("/dashboard/b2b/")) {
      return "mod_b2b";
    }
  }

  return getRequiredModuleForPath(pathname);
}

export function isPathAllowedForUser(
  user: RbacUserLike | null | undefined,
  pathname?: string | null
): boolean {
  if (!user) return true;
  const normalized = (pathname || "").split("?")[0].replace(/\/+$/, "") || "/";
  const role = (user.role || "").toUpperCase().trim();
  if (
    (normalized === "/dashboard/billing/account-summary" ||
      normalized.startsWith("/dashboard/billing/account-summary/")) &&
    (role === "RECEPTIONIST" || role === "COLLECTION_CENTER" || role === "COLLECTION_CENTRE" || role === "B2B")
  ) {
    return false;
  }
  if (!isModuleScopedUser(user)) {
    return true;
  }
  if (isReadOnlyUser(user) && isReadOnlyBlockedPath(pathname)) {
    return false;
  }
  const required = getRequiredModuleForUserAndPath(user, pathname);
  if (!required) return true;
  return hasModuleAccess(user, required);
}

export function getFirstAllowedAdminPath(user: RbacUserLike | null | undefined): string {
  const role = (user?.role || "").toUpperCase().trim();
  const defs = role === "B2B" ? B2B_MODULE_DEFINITIONS : ADMIN_MODULE_DEFINITIONS;
  for (const def of defs) {
    if (hasModuleAccess(user, def.key)) {
      return def.defaultHref;
    }
  }
  return "/dashboard/account/profile";
}

/**
 * Generates a valid, unique email-format Login ID for staff/branches
 * who do not have a dedicated real email inbox.
 */
export function generateTerminalLoginId(staffName: string, staffRole: string): string {
  const slug = String(staffName || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 18);
  const roleTag =
    staffRole === "B2B"
      ? "partner"
      : staffRole === "COLLECTION_CENTER"
      ? "cc"
      : staffRole === "STAFF"
      ? "tech"
      : "desk";
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const prefix = slug ? `${slug}.${roleTag}.${suffix}` : `${roleTag}.staff.${suffix}`;
  return `${prefix}@onepath.local`;
}
