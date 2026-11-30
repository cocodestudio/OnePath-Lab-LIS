export {
  type PermissionKey,
  type PermissionDefinition,
  ALL_PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  hasPermission,
} from "@/components/collection-centers-tab";

export {
  type AdminModuleKey,
  type AdminModuleDefinition,
  type RbacUserLike,
  RBAC_SCOPED_MARKER,
  ADMIN_MODULE_DEFINITIONS,
  ALL_ADMIN_MODULE_KEYS,
  DEFAULT_LAB_TECHNICIAN_MODULES,
  isScopedStaffUser,
  hasModuleAccess,
  getRequiredModuleForPath,
  isPathAllowedForUser,
  getFirstAllowedAdminPath,
} from "@/lib/rbac-modules";
