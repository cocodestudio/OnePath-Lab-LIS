"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import LayoutDashboard from "@icons-d2/react/icons/widget-2-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import Receipt from "@icons-d2/react/vadivam/icons/receipt-indian-rupee";
import Menu from "@icons-d2/react/icons/hamburger-menu-linear";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import Settings from "@icons-d2/react/icons/settings-linear";
import LifeBuoy from "@icons-d2/react/vadivam/icons/life-buoy";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import TrendingUp from "@icons-d2/react/vadivam/icons/trending-up";
import Briefcase from "@icons-d2/react/icons/case-linear";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import Wallet from "@icons-d2/react/icons/wallet-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import Gift from "@icons-d2/react/icons/gift-linear";
import Activity from "@icons-d2/react/vadivam/icons/activity";
import Boxes from "@icons-d2/react/icons/box-linear";
import Stethoscope from "@icons-d2/react/icons/stethoscope-linear";
import PanelLeftClose from "@icons-d2/react/icons/panel-left-close-linear";
import PanelLeftOpen from "@icons-d2/react/icons/panel-left-open-linear";
import Plus from "@icons-d2/react/icons/add-linear";
import FileSpreadsheet from "@icons-d2/react/icons/file-text-linear";
import MessageSquare from "@icons-d2/react/icons/chat-round-line-linear";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import TestTube2 from "@icons-d2/react/vadivam/icons/test-tube";
import { getStoredUser, fetchFromLaravel } from "@/lib/api-client";
import { resolveWhiteLabelBranding } from "@/lib/white-label";
import { isSubscriptionExpired } from "@/lib/subscription";
import {
  hasModuleAccess,
  isScopedStaffUser,
  isScopedReceptionistUser,
  isScopedCollectionCenterUser,
  isScopedB2bUser,
  isModuleScopedUser,
  isReadOnlyUser,
  isReadOnlyBlockedPath,
  getRequiredModuleForPath,
  getRequiredModuleForUserAndPath,
} from "@/lib/rbac-modules";
import { hasPermission } from "@/lib/permissions";

interface NavChild {
  name: string;
  href: string;
}

interface NavItem {
  name: string;
  href?: string;
  icon: any;
  badge?: string;
  children?: NavChild[];
}

const navigation: NavItem[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Patients", href: "/dashboard/patients", icon: Users },
  { name: "Sample Accession", href: "/dashboard/accession", icon: TestTube2 },
  { name: "Reports", href: "/dashboard/reports", icon: FileText },
  {
    name: "Financial Analytics",
    icon: Receipt,
    children: [
      { name: "Due Reports", href: "/dashboard/billing/dues" },
      { name: "Billing", href: "/dashboard/billing" },
      { name: "Business Report", href: "/dashboard/billing/monthly-expenses" },
      { name: "Account Summary", href: "/dashboard/billing/account-summary" },
    ],
  },
  {
    name: "Cases",
    icon: Stethoscope,
    children: [
      { name: "View Referral", href: "/dashboard/doctors" },
      { name: "Referral Manage", href: "/dashboard/doctors/manage" },
      { name: "Doctor Portal", href: "/dashboard/doctors/portal" },
      { name: "Outsource Cases", href: "/dashboard/cases/outsource" },
    ],
  },
  {
    name: "B2B & Centers",
    icon: Briefcase,
    children: [
      { name: "Sales", href: "/dashboard/b2b" },
      { name: "Wallet", href: "/dashboard/b2b/wallets" },
      { name: "Rate List", href: "/dashboard/ratelist" },
    ],
  },
  {
    name: "Tests",
    icon: FlaskConical,
    children: [
      { name: "Tests Catalog", href: "/dashboard/tests" },
      { name: "Tests Count", href: "/dashboard/tests/count" },
      { name: "Worksheet", href: "/dashboard/tests/worksheet" },
      { name: "Packages", href: "/dashboard/tests/packages" },
      { name: "Rate Lists", href: "/dashboard/tests/rate-lists" },
    ],
  },
  {
    name: "Inventory",
    icon: Boxes,
    children: [
      { name: "View Inventory", href: "/dashboard/inventory" },
      { name: "Manage Inventory", href: "/dashboard/inventory/manage" },
    ],
  },
  { name: "Smart Report", href: "/dashboard/smart-report", icon: Sparkles, badge: "AI" },
  { name: "Help & Support", href: "/dashboard/support", icon: LifeBuoy },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Refer & Earn", href: "/dashboard/refer", icon: Gift },
];

const receptionistNav: NavItem[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Patients", href: "/dashboard/patients", icon: Users },
  { name: "Track Samples", href: "/dashboard/track-samples", icon: Activity },
  { name: "Reports", href: "/dashboard/reports", icon: FileText },
  {
    name: "Financial Analytics",
    icon: Receipt,
    children: [
      { name: "Due Reports", href: "/dashboard/billing/dues" },
      { name: "Billing", href: "/dashboard/billing" },
      { name: "Business Report", href: "/dashboard/billing/monthly-expenses" },
    ],
  },
  { name: "Help & Support", href: "/dashboard/support", icon: LifeBuoy },
];

const collectionNav: NavItem[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Today Samples", href: "/dashboard/today-samples", icon: Clock },
  { name: "Patients", href: "/dashboard/patients", icon: Users },
  { name: "Reports", href: "/dashboard/reports", icon: FileText },
  {
    name: "Financial Analytics",
    icon: Receipt,
    children: [
      { name: "Due Reports", href: "/dashboard/billing/dues" },
      { name: "Billing", href: "/dashboard/billing" },
      { name: "Business Report", href: "/dashboard/billing/monthly-expenses" },
    ],
  },
  { name: "Help & Support", href: "/dashboard/support", icon: LifeBuoy },
];

const b2bNav: NavItem[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Patients", href: "/dashboard/patients", icon: Users },
  { name: "Today Samples", href: "/dashboard/today-samples", icon: Clock },
  { name: "Bulk Booking", href: "/dashboard/b2b/bulk-booking", icon: FileSpreadsheet },
  { name: "Sample Exceptions", href: "/dashboard/b2b/exceptions", icon: AlertCircle },
  { name: "Reports", href: "/dashboard/reports", icon: FileText },
  { name: "Clinical Queries", href: "/dashboard/b2b/clinical-history", icon: MessageSquare },
  { name: "Wallet & Payments", href: "/dashboard/wallet", icon: Wallet },
  {
    name: "Finance & Rates",
    icon: TrendingUp,
    children: [
      { name: "Billing", href: "/dashboard/billing" },
      { name: "Revenue & Ledger", href: "/dashboard/revenue" },
      { name: "Rate List", href: "/dashboard/ratelist" },
    ],
  },
  { name: "Help & Support", href: "/dashboard/support", icon: LifeBuoy },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [labProfile, setLabProfile] = useState<any>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [isAiGuideOpen, setIsAiGuideOpen] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isTabletRail, setIsTabletRail] = useState(false);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTouchTimeRef = useRef<number>(0);

  // Initialize cached lab, collapse preference, and 768-1023px tablet icon-rail mode cleanly after mount (prevents SSR hydration mismatch)
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const cachedLab = localStorage.getItem("lis_cached_lab");
        if (cachedLab) {
          setLabProfile(JSON.parse(cachedLab));
        }
        const stored = localStorage.getItem("lis_sidebar_collapsed");
        if (stored === "true") setIsCollapsed(true);
      }
    } catch { }
  }, []);

  useEffect(() => {
    const syncViewportRail = () => {
      if (typeof window === "undefined") return;
      const w = window.innerWidth;
      setIsTabletRail(w >= 768 && w < 1024);
    };
    syncViewportRail();
    window.addEventListener("resize", syncViewportRail);
    return () => window.removeEventListener("resize", syncViewportRail);
  }, []);

  const toggleCollapse = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 768 && window.innerWidth < 1024) {
      return;
    }
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        if (typeof window !== "undefined") {
          localStorage.setItem("lis_sidebar_collapsed", String(next));
        }
      } catch { }
      return next;
    });
  };

  // Keyboard shortcut Ctrl+B / Cmd+B to toggle collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapse();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Global touch listener to record touch timestamps with zero passive lag
  useEffect(() => {
    const onTouch = () => {
      lastTouchTimeRef.current = Date.now();
    };
    window.addEventListener("touchstart", onTouch, { passive: true });
    return () => window.removeEventListener("touchstart", onTouch);
  }, []);

  // Clear hover timeout on unmount
  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  // Prevent background scrolling when mobile sidebar/slider is open
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;

    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
    };
  }, [isOpen]);

  // Click outside to collapse any open sub-tabs
  useEffect(() => {
    if (!expandedItem) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("aside[data-sidebar='true']")) {
        return;
      }
      setExpandedItem(null);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [expandedItem]);

  useEffect(() => {
    setIsMounted(true);
    const u = getStoredUser();
    if (u) setUser(u);
    const uRole = (u?.role || "").toUpperCase().trim();
    const canBeLocked = !uRole || uRole === "ADMIN" || uRole === "PATHOLOGIST" || uRole === "SUPER_ADMIN" || uRole === "LAB_ADMIN";
    try {
      if (typeof window !== "undefined") {
        if (canBeLocked) {
          setIsLocked(sessionStorage.getItem("lis_subscription_locked") === "true");
        } else {
          setIsLocked(false);
          sessionStorage.removeItem("lis_subscription_locked");
        }
      }
    } catch { }
  }, []);

  useEffect(() => {
    const handleState = (e: any) => {
      if (e?.detail?.isOpen !== undefined) {
        setIsAiGuideOpen(e.detail.isOpen);
      }
    };
    window.addEventListener("ai-guide-state-changed", handleState);
    return () => window.removeEventListener("ai-guide-state-changed", handleState);
  }, []);

  useEffect(() => {
    const checkLock = async () => {
      const u = getStoredUser();
      setUser(u);
      const uRole = (u?.role || "").toUpperCase().trim();
      if (u?.lab) {
        setLabProfile(u.lab);
      }
      const mergeCachedLab = (compactLab: any) => {
        try {
          const prevRaw = localStorage.getItem("lis_cached_lab");
          const prev = prevRaw ? JSON.parse(prevRaw) : {};
          localStorage.setItem("lis_cached_lab", JSON.stringify({ ...prev, ...compactLab }));
        } catch { }
      };
      if (uRole === "B2B" || uRole === "COLLECTION_CENTER" || uRole === "COLLECTION_CENTRE" || uRole === "RECEPTIONIST") {
        setIsLocked(false);
        try { sessionStorage.removeItem("lis_subscription_locked"); } catch { }
        try {
          const labRes = await fetchFromLaravel("/lab?compact=1", { cacheTtlMs: 60000 });
          if (labRes && typeof labRes === "object") {
            setLabProfile(labRes);
            mergeCachedLab(labRes);
          }
        } catch { }
        return;
      }
      try {
        const labRes = await fetchFromLaravel("/lab?compact=1", { cacheTtlMs: 60000 });
        if (labRes) {
          setLabProfile(labRes);
          mergeCachedLab(labRes);
          const expired = isSubscriptionExpired(labRes, u);
          setIsLocked(expired);
          if (expired) {
            sessionStorage.setItem("lis_subscription_locked", "true");
          } else {
            sessionStorage.removeItem("lis_subscription_locked");
          }
        }
      } catch (e) {
        if (isSubscriptionExpired(null, u)) {
          setIsLocked(true);
        }
      }
    };

    checkLock();

    const onLockEvent = (e: any) => {
      const u = getStoredUser();
      const uRole = (u?.role || "").toUpperCase().trim();
      const canBeLocked = !uRole || uRole === "ADMIN" || uRole === "PATHOLOGIST" || uRole === "SUPER_ADMIN" || uRole === "LAB_ADMIN";
      if (!canBeLocked) {
        setIsLocked(false);
        return;
      }
      if (typeof e.detail?.isLocked === "boolean") {
        setIsLocked(e.detail.isLocked);
      } else {
        setIsLocked(true);
      }
    };

    window.addEventListener("subscription-locked", onLockEvent);
    window.addEventListener("subscription-expired", onLockEvent);
    window.addEventListener("user-updated", checkLock);

    return () => {
      window.removeEventListener("subscription-locked", onLockEvent);
      window.removeEventListener("subscription-expired", onLockEvent);
      window.removeEventListener("user-updated", checkLock);
    };
  }, []);

  const labDisplayName =
    user?.labName ||
    user?.lab_name ||
    user?.lab?.name ||
    user?.lab?.centreName ||
    user?.name ||
    "Diagnostic Laboratory";

  const branding = resolveWhiteLabelBranding(labProfile, user);

  useEffect(() => {
    if (typeof document !== "undefined" && branding.isWhiteLabelled && branding.brandName) {
      document.title = branding.brandName;
    }
  }, [branding.isWhiteLabelled, branding.brandName]);

  const userAvatar = user?.avatarUrl || user?.avatar_url || (user as any)?.avatar || user?.lab?.logoUrl || user?.lab?.logo_url;

  const role = (user?.role || "").toUpperCase().trim();
  const isB2B = role === "B2B";
  const isCollectionCenter = role === "COLLECTION_CENTER" || role === "COLLECTION_CENTRE";
  const isReceptionist = role === "RECEPTIONIST";
  const isAdmin = !role || role === "ADMIN" || role === "PATHOLOGIST" || role === "SUPER_ADMIN" || role === "LAB_ADMIN";
  const isScopedStaff = isScopedStaffUser(user);
  const isScopedReceptionist = isScopedReceptionistUser(user);
  const isScopedCollectionCenter = isScopedCollectionCenterUser(user);
  const isScopedB2b = isScopedB2bUser(user);
  const isModuleScoped = isModuleScopedUser(user);
  const isReadOnly = isReadOnlyUser(user);
  const canAddPatient = !isReadOnly && (!isModuleScoped || (hasModuleAccess(user, "mod_add_patient") && hasPermission(user, "can_register_patients")));
  const isRoleResolved = isMounted || isB2B || isCollectionCenter || isReceptionist || isAdmin || role === "STAFF";
  const effectiveLocked = isLocked && isAdmin;

  const isRecentTouch = () => {
    return Date.now() - lastTouchTimeRef.current < 650;
  };

  const handleToggle = (itemName: string) => {
    if (effectiveLocked) {
      router.push("/dashboard/account/lab?tab=subscription");
      return;
    }
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    // Accordion: toggles current, closes any other open category
    setExpandedItem((prev) => (prev === itemName ? null : itemName));
  };

  const handleMouseEnter = (itemName: string) => {
    if (effectiveLocked) return;
    // Suppress synthetic mouseenter fired after touch events on mobile/tablets
    if (isRecentTouch()) return;
    // Also ignore on devices without hover support
    if (typeof window !== "undefined" && window.matchMedia && !window.matchMedia("(hover: hover)").matches) {
      return;
    }
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setExpandedItem(itemName);
  };

  const handleMouseLeave = (itemName: string) => {
    if (effectiveLocked) return;
    if (isRecentTouch()) return;
    if (typeof window !== "undefined" && window.matchMedia && !window.matchMedia("(hover: hover)").matches) {
      return;
    }
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setExpandedItem((curr) => (curr === itemName ? null : curr));
    }, 150);
  };

  const handleNonExpandableMouseEnter = () => {
    if (effectiveLocked) return;
    if (isRecentTouch()) return;
    if (typeof window !== "undefined" && window.matchMedia && !window.matchMedia("(hover: hover)").matches) {
      return;
    }
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setExpandedItem(null);
    }, 150);
  };

  const handleLockedNavClick = (e: React.MouseEvent) => {
    if (effectiveLocked) {
      e.preventDefault();
      router.push("/dashboard/account/lab?tab=subscription");
    }
  };

  const isActive = (href?: string) => {
    if (!href) return false;
    if (pathname === href) return true;

    // Strict exact matching for base routes that have sibling sub-tabs
    if (
      href === "/dashboard" ||
      href === "/dashboard/billing" ||
      href === "/dashboard/billing/dues" ||
      href === "/dashboard/billing/monthly-expenses" ||
      href === "/dashboard/billing/account-summary" ||
      href === "/dashboard/tests" ||
      href === "/dashboard/doctors" ||
      href === "/dashboard/inventory" ||
      href === "/dashboard/b2b" ||
      href === "/dashboard/accession" ||
      href === "/dashboard/today-samples" ||
      href === "/dashboard/track-samples" ||
      href === "/dashboard/wallet" ||
      href === "/dashboard/revenue"
    ) {
      return pathname === href;
    }

    // Dynamic child routes for top-level pages
    if (href === "/dashboard/patients") {
      return pathname === "/dashboard/patients" || pathname.startsWith("/dashboard/patients/");
    }
    if (href === "/dashboard/reports") {
      return pathname === "/dashboard/reports" || (pathname.startsWith("/dashboard/reports/") && !pathname.includes("batch-print"));
    }

    return pathname.startsWith(href + "/");
  };

  const filterAdminNavForStaff = (items: NavItem[]): NavItem[] => {
    const filtered: NavItem[] = [];
    for (const item of items) {
      if (item.children && item.children.length > 0) {
        const allowedChildren = item.children.filter((child) => {
          if ((isReceptionist || isCollectionCenter) && child.href === "/dashboard/billing/account-summary") return false;
          if (isReadOnly && isReadOnlyBlockedPath(child.href)) return false;
          const reqMod = getRequiredModuleForPath(child.href);
          return !reqMod || hasModuleAccess(user, reqMod);
        });
        if (allowedChildren.length > 0) {
          filtered.push({ ...item, children: allowedChildren });
        }
      } else if (item.href) {
        if (isReadOnly && isReadOnlyBlockedPath(item.href)) continue;
        const reqMod = getRequiredModuleForPath(item.href);
        if (!reqMod || hasModuleAccess(user, reqMod)) {
          filtered.push(item);
        }
      }

      // Inject dedicated Today Samples & Barcoding shortcut right after Patients when allowed for scoped Staff / Receptionist
      if (item.name === "Patients" && hasModuleAccess(user, "mod_today_samples")) {
        filtered.push({
          name: isReceptionist ? "Track Samples" : "Today Samples",
          href: isReceptionist ? "/dashboard/track-samples" : "/dashboard/today-samples",
          icon: Activity,
        });
      }
    }
    return filtered;
  };

  const filterB2bNav = (items: NavItem[]): NavItem[] => {
    const filtered: NavItem[] = [];
    for (const item of items) {
      if (item.children && item.children.length > 0) {
        const allowedChildren = item.children.filter((child) => {
          if (isReadOnly && isReadOnlyBlockedPath(child.href)) return false;
          const reqMod = getRequiredModuleForUserAndPath(user, child.href);
          return !reqMod || hasModuleAccess(user, reqMod);
        });
        if (allowedChildren.length > 0) {
          filtered.push({ ...item, children: allowedChildren });
        }
      } else if (item.href) {
        if (isReadOnly && isReadOnlyBlockedPath(item.href)) continue;
        const reqMod = getRequiredModuleForUserAndPath(user, item.href);
        if (!reqMod || hasModuleAccess(user, reqMod)) {
          filtered.push(item);
        }
      }
    }
    return filtered;
  };

  const visibleNav = isB2B
    ? filterB2bNav(b2bNav)
    : isCollectionCenter
      ? (isScopedCollectionCenter ? filterAdminNavForStaff(navigation) : collectionNav)
      : isReceptionist
        ? (isScopedReceptionist ? filterAdminNavForStaff(navigation) : receptionistNav)
        : isScopedStaff
          ? filterAdminNavForStaff(navigation)
          : navigation;

  useEffect(() => {
    const activeParent = visibleNav.find(
      (item) => item.children && item.children.some((c) => isActive(c.href))
    );
    if (activeParent) {
      setExpandedItem(activeParent.name);
    }
  }, [pathname, role]);

  const renderSidebar = (isMobile: boolean) => {
    const collapsed = !isMobile && (isTabletRail || isCollapsed);

    return (
      <aside
        data-sidebar="true"
        className={`flex h-full flex-col bg-card border-r border-border overscroll-contain transition-[width] duration-200 ease-in-out ${isMobile ? "w-[260px] max-w-[88vw]" : collapsed ? "w-[64px]" : "w-[240px]"
          }`}
      >
        {/* Brand */}
        {collapsed ? (
          <div className="flex h-[68px] items-center justify-center shrink-0 border-b border-border">
            <button
              type="button"
              onClick={() => {
                if (isTabletRail) {
                  setIsOpen(true);
                } else {
                  toggleCollapse();
                }
              }}
              className="h-10 w-10 rounded-md hover:bg-muted/80 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer relative group"
              title={isTabletRail ? "Open Navigation Drawer" : "Expand Sidebar (Ctrl+B)"}
              aria-label={isTabletRail ? "Open Navigation Drawer" : "Expand Sidebar"}
            >
              <div className="relative h-7 w-7 shrink-0">
                {branding.isWhiteLabelled && branding.brandLogoUrl && branding.brandLogoUrl !== "/onepath-logo.png" ? (
                  <img src={branding.brandLogoUrl} alt={branding.brandName} className="h-7 w-7 object-contain rounded-sm" />
                ) : (
                  <Image src="/onepath-logo.png" alt={branding.brandName} fill sizes="28px" className="object-contain" />
                )}
              </div>
              <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-sm bg-primary text-primary-foreground flex items-center justify-center">
                <PanelLeftOpen strokeWidth={1.5} aria-hidden="true" className="h-2.5 w-2.5" />
              </span>
            </button>
          </div>
        ) : (
          <div className="flex h-[68px] items-center justify-between px-4 shrink-0 border-b border-border gap-2">
            <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="relative h-8 w-8 shrink-0">
                {branding.isWhiteLabelled && branding.brandLogoUrl && branding.brandLogoUrl !== "/onepath-logo.png" ? (
                  <img src={branding.brandLogoUrl} alt={branding.brandName} className="h-8 w-8 object-contain rounded-sm" />
                ) : (
                  <Image src="/onepath-logo.png" alt={branding.brandName} fill sizes="32px" className="object-contain" />
                )}
              </div>
              <div className="flex items-center tracking-tight leading-snug min-w-0">
                {branding.isWhiteLabelled ? (
                  <span className="text-[14.5px] font-bold text-foreground tracking-tight leading-tight line-clamp-2 break-words" title={branding.brandName}>
                    {branding.brandName}
                  </span>
                ) : (
                  <>
                    <span className="text-[17px] font-bold text-foreground tracking-tight">OnePath</span>
                    <span className="text-[17px] font-semibold text-primary ml-1 tracking-tight">Lab</span>
                  </>
                )}
              </div>
            </Link>
            {!isMobile && (
              <button
                type="button"
                onClick={toggleCollapse}
                className="h-8 w-8 shrink-0 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors cursor-pointer"
                title="Collapse Sidebar (Ctrl+B)"
                aria-label="Collapse Sidebar"
              >
                <PanelLeftClose strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* Quick Action: Register Patient / Sample Entry */}
        {collapsed ? (
          <div className="px-2 pt-3 pb-2 flex justify-center">
            {effectiveLocked ? (
              <Link
                href="/dashboard/account/lab?tab=subscription"
                onClick={() => setIsOpen(false)}
                className="h-10 w-10 flex items-center justify-center rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
                title="Plan Expired · Locked"
              >
                <Lock strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
              </Link>
            ) : canAddPatient ? (
              <Link
                href="/dashboard/patients/register"
                onClick={() => {
                  setIsOpen(false);
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("lis_reset_patient_registration"));
                  }
                }}
                className="h-10 w-10 flex items-center justify-center rounded-md bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors cursor-pointer"
                title={isB2B ? "New Requisition (+)" : isCollectionCenter ? "Sample Entry (+)" : "Add Patient (+)"}
              >
                <Plus strokeWidth={1.5} aria-hidden="true" className="h-5 w-5" />
              </Link>
            ) : null}
          </div>
        ) : canAddPatient || effectiveLocked ? (
          <div className="px-3.5 pt-3.5 pb-2">
            {effectiveLocked ? (
              <Link
                href="/dashboard/account/lab?tab=subscription"
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold text-xs hover:bg-rose-500/20 transition-colors cursor-pointer touch-manipulation"
              >
                <Lock strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Plan Expired · Locked</span>
              </Link>
            ) : (
              <Link
                href="/dashboard/patients/register"
                onClick={() => {
                  setIsOpen(false);
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("lis_reset_patient_registration"));
                  }
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs active:scale-[0.99] transition-colors cursor-pointer touch-manipulation"
              >
                <Plus strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                <span suppressHydrationWarning>
                  {isB2B
                    ? "New Requisition"
                    : isCollectionCenter
                      ? "Sample Entry"
                      : "Add Patient"}
                </span>
              </Link>
            )}
          </div>
        ) : (
          <div className="pt-2" />
        )}

        {/* Subscription Locked Alert Banner in Sidebar */}
        {effectiveLocked && (
          collapsed ? (
            <div className="px-2 py-1 flex justify-center">
              <Link
                href="/dashboard/account/lab?tab=subscription"
                onClick={() => setIsOpen(false)}
                className="h-9 w-9 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-600 flex items-center justify-center hover:bg-rose-500/25 transition-colors"
                title="Plan Expired · Activate Plan Now"
              >
                <Sparkles strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="mx-3.5 my-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs space-y-2">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs">
                <Lock strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>Operations Locked</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-tight">
                Trial or subscription expired. Please activate a plan to unlock all features.
              </p>
              <Link
                href="/dashboard/account/lab?tab=subscription"
                onClick={() => setIsOpen(false)}
                className="w-full py-2 px-3 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors block text-center cursor-pointer touch-manipulation"
              >
                <Sparkles strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Activate Plan Now →</span>
              </Link>
            </div>
          )
        )}

        {/* Nav */}
        <nav
          className={`flex-1 ${collapsed ? "px-2 py-3 space-y-1.5" : "px-3 py-2.5 space-y-0.5"} overflow-y-auto overscroll-contain`}
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {!collapsed ? (
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {!isRoleResolved
                ? "Portal"
                : isB2B
                  ? "B2B Partner Portal"
                  : isCollectionCenter
                    ? "Terminal Portal"
                    : isReceptionist
                      ? "Front Desk Portal"
                      : effectiveLocked
                        ? "Locked Navigation"
                        : "Navigation"}
            </p>
          ) : (
            <div className="w-8 h-px bg-border/60 mx-auto my-1" />
          )}

          {effectiveLocked && !collapsed && (
            <Link
              href="/dashboard/account/lab?tab=subscription"
              onClick={() => setIsOpen(false)}
              className="group relative flex items-center gap-3 px-3 py-2.5 rounded-md text-[13.5px] font-bold transition-colors bg-primary/10 text-primary border border-primary/30 mb-2 touch-manipulation"
            >
              <Sparkles strokeWidth={1.5} aria-hidden="true" className="h-[18px] w-[18px] text-primary shrink-0" />
              <span className="flex-1">Lab Subscription</span>
              <span className="text-[11px] bg-primary text-primary-foreground font-semibold px-2 py-0.5 rounded-sm uppercase">
                Active Screen
              </span>
            </Link>
          )}

          {!isRoleResolved ? (
            <div className="space-y-2 px-1 py-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className={`flex items-center gap-3 ${collapsed ? "justify-center p-2" : "px-3 py-2.5"} rounded-md bg-muted/40`}>
                  <div className="h-4 w-4 rounded-sm bg-muted shrink-0" />
                  {!collapsed && <div className="h-3.5 bg-muted rounded-sm" style={{ width: `${55 + (i % 3) * 15}%` }} />}
                </div>
              ))}
            </div>
          ) : (
            visibleNav.map((item) => {
              if (collapsed) {
                if (item.children) {
                  const isChildActive = !effectiveLocked && item.children.some((c) => isActive(c.href));
                  return (
                    <div key={item.name} className="flex justify-center py-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isTabletRail) {
                            setIsOpen(true);
                          } else {
                            setIsCollapsed(false);
                            try { localStorage.setItem("lis_sidebar_collapsed", "false"); } catch { }
                          }
                          setExpandedItem(item.name);
                        }}
                        className={`h-10 w-10 rounded-md flex items-center justify-center transition-colors cursor-pointer group relative ${isChildActive
                            ? "bg-primary/15 text-primary font-semibold"
                            : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                          }`}
                        title={`${item.name} (${item.children.length} sub-items)`}
                        aria-label={item.name}
                      >
                        <item.icon strokeWidth={1.5} aria-hidden="true" className="h-5 w-5" />
                        {isChildActive && (
                          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary" />
                        )}
                      </button>
                    </div>
                  );
                }

                const active = !effectiveLocked && isActive(item.href);
                return (
                  <div key={item.name} className="flex justify-center py-0.5">
                    <Link
                      href={effectiveLocked ? "/dashboard/account/lab?tab=subscription" : item.href!}
                      onClick={(e) => {
                        if (effectiveLocked) handleLockedNavClick(e);
                      }}
                      className={`h-10 w-10 rounded-md flex items-center justify-center transition-colors cursor-pointer relative ${active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                        }`}
                      title={item.name}
                      aria-label={item.name}
                    >
                      <item.icon strokeWidth={1.5} aria-hidden="true" className="h-5 w-5" />
                      {active && (
                        <span className="absolute -left-1 top-1/2 -translate-y-1/2 h-4 w-1 rounded-r-full bg-primary-foreground" />
                      )}
                    </Link>
                  </div>
                );
              }

              if (item.children) {
                const isChildActive = !effectiveLocked && item.children.some((c) => isActive(c.href));
                const isExpanded = !effectiveLocked && expandedItem === item.name;

                return (
                  <div
                    key={item.name}
                    className="space-y-1"
                    onMouseEnter={() => handleMouseEnter(item.name)}
                    onMouseLeave={() => handleMouseLeave(item.name)}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggle(item.name)}
                      onTouchStart={() => {
                        lastTouchTimeRef.current = Date.now();
                      }}
                      aria-expanded={isExpanded}
                      className={`group w-full flex items-center justify-between px-3 py-2 rounded-md text-[13.5px] font-medium transition-colors duration-150 cursor-pointer touch-manipulation select-none ${effectiveLocked
                        ? "opacity-50 hover:opacity-80 text-muted-foreground hover:bg-muted/40 cursor-not-allowed"
                        : isChildActive
                          ? "text-foreground font-semibold hover:bg-muted/50"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <item.icon
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className={`h-[18px] w-[18px] shrink-0 ${isChildActive ? "text-primary" : ""
                            }`}
                        />
                        <span className="truncate">{item.name}</span>
                      </div>
                      {effectiveLocked ? (
                        <Lock strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-rose-500/70" />
                      ) : (
                        <ChevronDown
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className={`h-4 w-4 text-muted-foreground transition-transform duration-200 shrink-0 ${isExpanded ? "rotate-180 text-foreground" : "rotate-0"
                            }`}
                        />
                      )}
                    </button>

                    <div
                      className={`grid transition-all duration-200 ease-in-out ${isExpanded
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0 pointer-events-none"
                        }`}
                    >
                      <div className="overflow-hidden">
                        <div className="pl-3 pr-1 space-y-0.5 border-l border-border ml-5 py-1">
                          {item.children.map((child) => {
                            const childActive = !effectiveLocked && isActive(child.href);
                            return (
                              <Link
                                key={child.name}
                                href={effectiveLocked ? "/dashboard/account/lab?tab=subscription" : child.href}
                                onClick={(e) => {
                                  if (effectiveLocked) handleLockedNavClick(e);
                                  setIsOpen(false);
                                }}
                                className={`flex items-center justify-between px-3 py-1.5 rounded-md text-[12.5px] font-medium transition-colors touch-manipulation ${effectiveLocked
                                  ? "opacity-50 text-muted-foreground hover:opacity-80"
                                  : childActive
                                    ? "bg-primary/10 text-primary font-semibold"
                                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                                  }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full shrink-0 transition-colors ${childActive ? "bg-primary" : "bg-muted-foreground/40"
                                      }`}
                                  />
                                  <span className="truncate">{child.name}</span>
                                </div>
                                {effectiveLocked && <Lock strokeWidth={1.5} aria-hidden="true" className="h-3 w-3 text-rose-500/70" />}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              const active = !effectiveLocked && isActive(item.href);
              return (
                <Link
                  key={item.name}
                  href={effectiveLocked ? "/dashboard/account/lab?tab=subscription" : item.href!}
                  onMouseEnter={handleNonExpandableMouseEnter}
                  onClick={(e) => {
                    if (effectiveLocked) handleLockedNavClick(e);
                    setIsOpen(false);
                  }}
                  className={`group relative flex items-center justify-between px-3 py-2 rounded-md text-[13.5px] font-medium transition-colors duration-150 touch-manipulation select-none ${effectiveLocked
                    ? "opacity-50 hover:opacity-80 text-muted-foreground hover:bg-muted/40 cursor-not-allowed"
                    : active
                      ? "bg-accent text-accent-foreground font-semibold"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-primary" />
                    )}
                    <item.icon
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className={`h-[18px] w-[18px] shrink-0 ${active ? "text-primary" : ""
                        }`}
                    />
                    <span className="flex-1 truncate">{item.name}</span>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-sm text-[11px] font-bold uppercase tracking-wide bg-primary text-primary-foreground">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  {effectiveLocked && <Lock strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-rose-500/70" />}
                </Link>
              );
            }))}
        </nav>

        {/* Footer */}
        {collapsed ? (
          <div className="p-2 border-t border-border flex justify-center">
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("toggle-ai-guide"));
              }}
              className={`h-10 w-10 rounded-md flex items-center justify-center transition-colors cursor-pointer ${isAiGuideOpen
                ? "bg-primary text-primary-foreground"
                : "bg-primary/10 hover:bg-primary/15 text-primary border border-primary/25"
                }`}
              title="OnePath LIS AI Assistant & Guide"
              aria-label="LIS AI Assistant"
            >
              <Sparkles strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="p-3 border-t border-border">
            {/* LIS AI Assistant Button */}
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("toggle-ai-guide"));
                if (typeof window !== "undefined" && window.innerWidth < 768) {
                  setIsOpen(false);
                }
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md border transition-colors duration-150 cursor-pointer group ${isAiGuideOpen
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-primary/5 hover:bg-primary/10 border-primary/25 text-foreground"
                }`}
              title="OnePath LIS AI Assistant & Guide"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded-sm flex items-center justify-center shrink-0 ${isAiGuideOpen
                    ? "bg-white/20 text-white"
                    : "bg-primary text-primary-foreground"
                    }`}
                >
                  <Sparkles strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col text-left leading-tight min-w-0">
                  <span className="text-xs font-semibold truncate">LIS AI Assistant</span>
                  <span
                    className={`text-[11px] font-medium truncate ${isAiGuideOpen ? "text-primary-foreground/85" : "text-muted-foreground"
                      }`}
                  >
                    {isAiGuideOpen ? "Click to Close" : "Interactive Lab Guide"}
                  </span>
                </div>
              </div>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-sm font-semibold shrink-0 transition-colors ${isAiGuideOpen
                  ? "bg-white/20 text-white"
                  : "bg-primary text-primary-foreground group-hover:bg-primary/90"
                  }`}
              >
                {isAiGuideOpen ? "Active" : "Ask AI"}
              </span>
            </button>
          </div>
        )}
      </aside>
    );
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed top-3 left-3 z-50 h-11 w-11 flex items-center justify-center rounded-md bg-card border border-border text-foreground md:hidden transition-colors cursor-pointer touch-manipulation ${isOpen ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        aria-label="Toggle Menu"
      >
        <Menu strokeWidth={1.5} aria-hidden="true" className="h-5 w-5" />
      </button>

      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          onTouchMove={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="fixed inset-0 z-40 bg-[hsl(160_32%_6%/0.48)] md:hidden touch-none overscroll-none"
        />
      )}

      <div className="hidden md:flex h-full">{renderSidebar(false)}</div>

      <div
        className={`fixed inset-y-0 left-0 z-40 flex md:hidden transition-transform duration-300 ease-out overscroll-contain ${isOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        onTouchMove={(e) => {
          const target = e.target as HTMLElement | null;
          if (!target?.closest?.("nav")) {
            e.preventDefault();
          }
        }}
      >
        {renderSidebar(true)}
      </div>
    </>
  );
}