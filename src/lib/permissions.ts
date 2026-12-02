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
  READ_ONLY_MARKER,
  WRITE_PERMISSION_KEYS,
  ADMIN_MODULE_DEFINITIONS,
  ALL_ADMIN_MODULE_KEYS,
  DEFAULT_LAB_TECHNICIAN_MODULES,
  DEFAULT_VIEW_ONLY_MODULES,
  isScopedStaffUser,
  isReadOnlyUser,
  hasModuleAccess,
  getRequiredModuleForPath,
  isReadOnlyBlockedPath,
  isPathAllowedForUser,
  getFirstAllowedAdminPath,
} from "@/lib/rbac-modules";
