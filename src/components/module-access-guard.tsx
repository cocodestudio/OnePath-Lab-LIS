"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import ShieldAlert from "@icons-d2/react/icons/shield-warning-linear";
import ArrowRight from "@icons-d2/react/icons/arrow-right-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import { getStoredUser } from "@/lib/api-client";
import {
  ADMIN_MODULE_DEFINITIONS,
  B2B_MODULE_DEFINITIONS,
  getFirstAllowedAdminPath,
  getRequiredModuleForUserAndPath,
  isModuleScopedUser,
  isPathAllowedForUser,
  isReadOnlyBlockedPath,
  isReadOnlyUser,
  isScopedStaffUser,
} from "@/lib/rbac-modules";

export function ModuleAccessGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const syncUser = () => {
      setUser(getStoredUser());
    };
    syncUser();
    setHydrated(true);

    window.addEventListener("user-updated", syncUser);
    window.addEventListener("storage", syncUser);
    return () => {
      window.removeEventListener("user-updated", syncUser);
      window.removeEventListener("storage", syncUser);
    };
  }, []);

  if (!hydrated) {
    return null;
  }

  const liveUser = getStoredUser() ?? user;
  const scopedUser = isModuleScopedUser(liveUser);
  const readOnly = isReadOnlyUser(liveUser);
  const allowed = !scopedUser || isPathAllowedForUser(liveUser, pathname);

  if (!allowed) {
    const blockedWritePath = readOnly && isReadOnlyBlockedPath(pathname);
    const requiredKey = getRequiredModuleForUserAndPath(liveUser, pathname);
    const requiredDef = [...ADMIN_MODULE_DEFINITIONS, ...B2B_MODULE_DEFINITIONS].find((m) => m.key === requiredKey);
    const fallbackPath = getFirstAllowedAdminPath(liveUser);
    const roleUpper = String(liveUser?.role || "").toUpperCase().trim();
    const roleLabel =
      roleUpper === "B2B"
        ? "B2B Partner"
        : isScopedStaffUser(liveUser)
          ? "Lab Staff"
          : roleUpper === "COLLECTION_CENTER" || roleUpper === "COLLECTION_CENTRE"
            ? "Collection Center"
            : "Receptionist";

    return (
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10 min-h-[60vh]">
        <div className="max-w-md w-full rounded-2xl bg-card border border-border/80 shadow-lg p-6 sm:p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
              <Lock className="h-3 w-3" />
              <span>{blockedWritePath ? "Read-Only Access Restricted" : "Module Access Restricted"}</span>
            </span>
            <h2 className="text-lg font-bold text-foreground">
              {blockedWritePath
                ? "Editing / Creation Disabled (View-Only)"
                : requiredDef
                  ? `${requiredDef.label} is Disabled`
                  : "Unauthorized Module"}
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {blockedWritePath ? (
                <>
                  Your account (<strong className="text-foreground">{liveUser?.name || "Viewer"}</strong>) is configured for <strong>View-Only Access</strong>. Adding, editing, or modifying clinical/billing records is not permitted.
                </>
              ) : (
                <>
                  Your {roleLabel} account (<strong className="text-foreground">{liveUser?.name || "Staff"}</strong>) does not have permission to open this section. Contact your Lab Administrator to enable access under <strong>Settings &rarr; Staff &amp; RBAC</strong>.
                </>
              )}
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => router.replace(fallbackPath)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-95 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Go to Allowed Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
