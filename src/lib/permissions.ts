import {
  DEFAULT_LAB_TECHNICIAN_MODULES,
  DEFAULT_RECEPTIONIST_MODULES,
  DEFAULT_COLLECTION_CENTER_MODULES,
  DEFAULT_B2B_MODULES,
  WRITE_PERMISSION_KEYS,
  isScopedStaffUser,
  isReadOnlyUser,
} from "@/lib/rbac-modules";

export type PermissionKey =
  | "can_register_patients"
  | "can_edit_demographics"
  | "can_scan_barcodes"
  | "can_manage_billing"
  | "can_generate_order_bill"
  | "can_edit_test_price"
  | "can_print_reports"
  | "can_enter_results"
  | "can_approve_reports"
  | "can_manage_settings";

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  icon: any;
  category: "Intake & Billing" | "Phlebotomy & Samples" | "Laboratory & Medical" | "Master Control";
}

export const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  RECEPTIONIST: DEFAULT_RECEPTIONIST_MODULES,
  COLLECTION_CENTER: DEFAULT_COLLECTION_CENTER_MODULES,
  B2B: DEFAULT_B2B_MODULES,
  STAFF: DEFAULT_LAB_TECHNICIAN_MODULES,
};

/**
 * Defensive RBAC permission check for UI elements and workflow actions.
 * Admins always possess all permissions.
 * Scoped STAFF accounts are checked against their explicit permissions array.
 * Legacy unscoped STAFF accounts fall back to true for backwards compatibility.
 */
export function hasPermission(
  user: any,
  permission: PermissionKey | string
): boolean {
  if (!user) return false;
  const role = (user.role || "").toUpperCase();
  if (role === "ADMIN" || role === "SUPER_ADMIN" || role === "LAB_ADMIN" || role === "OWNER" || role === "PATHOLOGIST") {
    return true;
  }

  if (role === "STAFF") {
    if (!isScopedStaffUser(user)) return true;
    if (isReadOnlyUser(user) && WRITE_PERMISSION_KEYS.includes(permission)) return false;
    return Array.isArray(user.permissions) && user.permissions.includes(permission);
  }

  if (isReadOnlyUser(user) && WRITE_PERMISSION_KEYS.includes(permission)) {
    return false;
  }

  if (Array.isArray(user.permissions)) {
    if (user.permissions.includes(permission)) return true;
    if (
      permission === "can_generate_order_bill" &&
      role !== "COLLECTION_CENTER" &&
      role !== "COLLECTION_CENTRE" &&
      user.permissions.includes("can_manage_billing")
    ) {
      return true;
    }
    return false;
  }

  const defaultPerms = ROLE_DEFAULT_PERMISSIONS[role] || [];
  return defaultPerms.includes(permission);
}

export {
  type AdminModuleKey,
  type B2bModuleKey,
  type PortalModuleKey,
  type AdminModuleDefinition,
  type PortalModuleDefinition,
  type RbacUserLike,
  RBAC_SCOPED_MARKER,
  READ_ONLY_MARKER,
  WRITE_PERMISSION_KEYS,
  RECEPTIONIST_ADMIN_ONLY_MODULES,
  ADMIN_MODULE_DEFINITIONS,
  B2B_MODULE_DEFINITIONS,
  ALL_ADMIN_MODULE_KEYS,
  DEFAULT_LAB_TECHNICIAN_MODULES,
  DEFAULT_VIEW_ONLY_MODULES,
  DEFAULT_RECEPTIONIST_MODULES,
  LEGACY_RECEPTIONIST_MODULE_KEYS,
  DEFAULT_COLLECTION_CENTER_MODULES,
  LEGACY_COLLECTION_CENTER_MODULE_KEYS,
  DEFAULT_B2B_MODULES,
  LEGACY_B2B_MODULE_KEYS,
  isScopedStaffUser,
  isScopedReceptionistUser,
  isScopedCollectionCenterUser,
  isScopedB2bUser,
  isModuleScopedUser,
  isReadOnlyUser,
  hasModuleAccess,
  getRequiredModuleForPath,
  getRequiredModuleForUserAndPath,
  isReadOnlyBlockedPath,
  isPathAllowedForUser,
  getFirstAllowedAdminPath,
} from "@/lib/rbac-modules";
