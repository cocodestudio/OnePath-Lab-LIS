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

export const RBAC_SCOPED_MARKER = "rbac_scoped" as const;
export const READ_ONLY_MARKER = "read_only" as const;

export const WRITE_PERMISSION_KEYS: readonly string[] = [
  "can_register_patients",
  "can_edit_demographics",
  "can_scan_barcodes",
  "can_manage_billing",
  "can_enter_results",
  "can_approve_reports",
  "can_manage_settings",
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
 * Determines whether an Admin-tab STAFF user is strictly locked to View-Only / Read-Only access.
 */
export function isReadOnlyUser(user?: RbacUserLike | null): boolean {
  if (!isScopedStaffUser(user)) return false;
  const perms = normalizeUserPermissions(user?.permissions);
  return perms.includes(READ_ONLY_MARKER);
}

/**
 * Checks if an Admin or Staff user can access a specific Admin portal module.
 */
export function hasModuleAccess(
  user: RbacUserLike | null | undefined,
  moduleKey: AdminModuleKey
): boolean {
  if (!user) return false;
  const role = (user.role || "").toUpperCase();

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

export function isPathAllowedForUser(
  user: RbacUserLike | null | undefined,
  pathname?: string | null
): boolean {
  if (!user) return true;
  const role = (user.role || "").toUpperCase();
  if (role !== "STAFF" || !isScopedStaffUser(user)) {
    return true;
  }
  if (isReadOnlyUser(user) && isReadOnlyBlockedPath(pathname)) {
    return false;
  }
  const required = getRequiredModuleForPath(pathname);
  if (!required) return true;
  return hasModuleAccess(user, required);
}

export function getFirstAllowedAdminPath(user: RbacUserLike | null | undefined): string {
  for (const def of ADMIN_MODULE_DEFINITIONS) {
    if (hasModuleAccess(user, def.key)) {
      return def.defaultHref;
    }
  }
  return "/dashboard/account/profile";
}
