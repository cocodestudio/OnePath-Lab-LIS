"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useTheme } from "@/components/theme-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import Sun from "@icons-d2/react/icons/sun-linear";
import Moon from "@icons-d2/react/icons/moon-linear";
import LogOut from "@icons-d2/react/icons/logout-2-linear";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import Bell from "@icons-d2/react/icons/bell-linear";
import LifeBuoy from "@icons-d2/react/vadivam/icons/life-buoy";
import MessageSquare from "@icons-d2/react/icons/chat-round-line-linear";
import Bug from "@icons-d2/react/icons/bug-linear";
import Lightbulb from "@icons-d2/react/icons/lightbulb-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import AlertTriangle from "@icons-d2/react/icons/danger-triangle-linear";
import Clock from "@icons-d2/react/icons/clock-circle-linear";
import Check from "@icons-d2/react/icons/check-linear";
import ExternalLink from "@icons-d2/react/icons/square-top-up-linear";
import Search from "@icons-d2/react/icons/magnifier-linear";
import ArrowLeft from "@icons-d2/react/icons/arrow-left-linear";
import ArrowRight from "@icons-d2/react/icons/arrow-right-linear";
import Users from "@icons-d2/react/icons/users-group-rounded-linear";
import X from "@icons-d2/react/icons/close-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import Copy from "@icons-d2/react/icons/copy-linear";
import FlaskConical from "@icons-d2/react/vadivam/icons/flask-conical";
import UserIcon from "@icons-d2/react/icons/user-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import Globe from "@icons-d2/react/icons/global-linear";
import Wallet from "@icons-d2/react/icons/wallet-linear";
import { changeLanguage } from "@/components/google-translator";
import { getStoredUser, logout, fetchFromLaravel } from "@/lib/api-client";
import { isSubscriptionExpired } from "@/lib/subscription";
import { formatPatientListDisplayName } from "@/lib/patient-title-helper";
import { hasModuleAccess, isScopedStaffUser, isModuleScopedUser, isReadOnlyUser } from "@/lib/rbac-modules";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription
} from "@/components/ui/dialog";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  isRead?: boolean;
  is_read?: boolean;
  createdAt?: string;
  created_at?: string;
}

const formatNotifTime = (dateVal?: string) => {
  if (!dateVal) return "Just now";
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "Recently";
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};

const formatFlabsDate = (dateVal?: string) => {
  if (!dateVal) return "";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yy = String(d.getFullYear()).slice(-2);
    return `Registered on ${dd}/${mm}/${yy}`;
  } catch {
    return "";
  }
};

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [user, setUser] = useState<any>(null);
  const normalizedRole = (user?.role || "").toUpperCase().trim();
  const isB2B = normalizedRole === "B2B";
  const isCollectionCenter = normalizedRole === "COLLECTION_CENTER" || normalizedRole === "COLLECTION_CENTRE";
  const isReceptionist = normalizedRole === "RECEPTIONIST";
  const isAdmin = normalizedRole === "ADMIN" || normalizedRole === "PATHOLOGIST" || normalizedRole === "SUPER_ADMIN" || normalizedRole === "LAB_ADMIN";
  const isScopedStaff = isScopedStaffUser(user);
  const isModuleScoped = isModuleScopedUser(user);
  const isReadOnly = isReadOnlyUser(user);
  const canViewTodaySales =
    !isModuleScoped ||
    hasModuleAccess(user, "mod_overview") ||
    hasModuleAccess(user, "mod_billing") ||
    hasModuleAccess(user, "mod_monthly_business") ||
    hasModuleAccess(user, "mod_dues");
  const canOpenLabAccount = isAdmin || (isScopedStaff && hasModuleAccess(user, "mod_settings"));
  const canOpenSupport = !isModuleScoped || hasModuleAccess(user, "mod_support");
  const canUseGlobalSearch =
    !isModuleScoped ||
    hasModuleAccess(user, "mod_patients") ||
    hasModuleAccess(user, "mod_reports");
  const canShowNavbarWallet = isB2B && (!isModuleScoped || hasModuleAccess(user, "mod_wallet"));

  // Persistent B2B Navbar Wallet State & Quick Passbook Modal
  const [b2bWallet, setB2bWallet] = useState<{
    wallet_balance: number;
    credit_limit: number;
    effective_balance: number;
    recent_transactions: any[];
  } | null>(null);
  const [isPassbookOpen, setIsPassbookOpen] = useState(false);

  // Global search state
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    patients: any[];
    reports: any[];
    bills: any[];
  }>({ patients: [], reports: [], bills: [] });
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Notification state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // Lab and Sales state for profile dropdown
  const [labData, setLabData] = useState<any>(null);
  const [todaySales, setTodaySales] = useState<string>("₹0");
  const [copiedLabId, setCopiedLabId] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState<string>("en");

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("onepath_user_language");
      if (savedLang) {
        setCurrentLanguage(savedLang);
      }
    } catch { }
  }, []);

  const handleLanguageChange = (newLang: string) => {
    setCurrentLanguage(newLang);
    changeLanguage(newLang);
  };

  // Warm-up prefetch for /login so that logout redirect is ultra-fast
  useEffect(() => {
    try {
      router.prefetch("/login");
    } catch { }
  }, [router]);

  useEffect(() => {
    setUser(getStoredUser());
    fetchNotifications();
    fetchLabAndSales();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchNotifications();
      fetchLabAndSales();
    }, 120000);

    const handleUserUpdate = () => {
      setUser(getStoredUser());
      fetchLabAndSales();
    };
    window.addEventListener("user-updated", handleUserUpdate);

    const handleLock = (e: any) => {
      if (typeof e.detail?.isLocked === "boolean") {
        setIsLocked(e.detail.isLocked);
      } else {
        setIsLocked(true);
      }
    };
    window.addEventListener("subscription-locked", handleLock);
    window.addEventListener("subscription-expired", handleLock);

    return () => {
      clearInterval(interval);
      window.removeEventListener("user-updated", handleUserUpdate);
      window.removeEventListener("subscription-locked", handleLock);
      window.removeEventListener("subscription-expired", handleLock);
    };
  }, []);

  const fetchLabAndSales = async () => {
    try {
      const currentUser = getStoredUser();
      const staffScoped = isScopedStaffUser(currentUser);
      const allowSalesFetch =
        !staffScoped ||
        hasModuleAccess(currentUser, "mod_overview") ||
        hasModuleAccess(currentUser, "mod_billing") ||
        hasModuleAccess(currentUser, "mod_monthly_business") ||
        hasModuleAccess(currentUser, "mod_dues");

      const [labRes, salesRes, b2bWalletRes] = await Promise.all([
        fetchFromLaravel("/lab?compact=1"),
        allowSalesFetch ? fetchFromLaravel("/today-sales") : Promise.resolve(null),
        (currentUser?.role || "").toUpperCase().trim() === "B2B" &&
        (!isModuleScopedUser(currentUser) || hasModuleAccess(currentUser, "mod_wallet"))
          ? fetchFromLaravel("/b2b/wallet/summary", { skipCache: true }).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (b2bWalletRes && typeof b2bWalletRes.wallet_balance !== "undefined") {
        setB2bWallet({
          wallet_balance: Number(b2bWalletRes.wallet_balance ?? 0),
          credit_limit: Number(b2bWalletRes.credit_limit ?? 0),
          effective_balance: Number(b2bWalletRes.effective_balance ?? b2bWalletRes.wallet_balance ?? 0),
          recent_transactions: Array.isArray(b2bWalletRes.recent_transactions) ? b2bWalletRes.recent_transactions : [],
        });
      }
      if (labRes) {
        setLabData(labRes);
        const expired = isSubscriptionExpired(labRes, currentUser);
        setIsLocked(expired);
      }
      if (salesRes) {
        if (salesRes.formatted) {
          setTodaySales(salesRes.formatted);
        } else if (salesRes.amount !== undefined || salesRes.today_total !== undefined) {
          const val = Number(salesRes.amount ?? salesRes.today_total ?? 0);
          setTodaySales(`₹${val.toLocaleString("en-IN")}`);
        }
      }
    } catch (_err) {
      // Silently catch background polling errors to maintain a pristine console
    }
  };

  const actualLabId = labData?.customId || labData?.custom_id || (user as any)?.lab?.custom_id || (user as any)?.lab?.customId || (user as any)?.lab_id || "47116602";

  const labDisplayName =
    labData?.centreName ||
    labData?.centre_name ||
    labData?.name ||
    user?.labName ||
    user?.lab_name ||
    user?.lab?.name ||
    user?.lab?.centreName ||
    user?.name ||
    "Diagnostic Laboratory";

  const userProfileName = isB2B
    ? (user?.name || user?.lab_name || "B2B Partner")
    : labDisplayName;

  const userAvatar = user?.avatarUrl || user?.avatar_url || (user as any)?.avatar || labData?.logoUrl || labData?.logo_url;

  const handleCopyLabId = (e: React.MouseEvent) => {
    e.stopPropagation();
    const idToCopy = String(actualLabId);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(idToCopy);
    }
    setCopiedLabId(true);
    setTimeout(() => setCopiedLabId(false), 2500);
  };

  // Keyboard shortcut (Ctrl+K or Cmd+K) to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchOpen(true);
      }
      if (e.key === "Escape") {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Click outside to close search dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Live search query debounce with race-condition protection
  const activeSearchQueryRef = useRef("");
  useEffect(() => {
    const q = searchQuery.trim();
    activeSearchQueryRef.current = q;

    if (!q) {
      setSearchResults({ patients: [], reports: [], bills: [] });
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      if (!canUseGlobalSearch) {
        setSearchResults({ patients: [], reports: [], bills: [] });
        setIsSearching(false);
        return;
      }
      setIsSearching(true);
      try {
        // High performance targeted single query for instant patient search (< 50ms)
        const pRes = await fetchFromLaravel(`/patients?search=${encodeURIComponent(q)}&per_page=12`, { skipCache: true });

        // Discard stale responses if user continued typing
        if (activeSearchQueryRef.current !== q) return;

        const patients = Array.isArray(pRes) ? pRes : (pRes?.data || []);

        setSearchResults({
          patients: patients.slice(0, 10),
          reports: [],
          bills: [],
        });
      } catch (err) {
        console.error("Global search error:", err);
      } finally {
        if (activeSearchQueryRef.current === q) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchNotifications = async () => {
    try {
      const res = await fetchFromLaravel("/notifications");
      const list = Array.isArray(res?.notifications)
        ? res.notifications
        : Array.isArray(res)
          ? res
          : [];
      const unread = typeof res?.unreadCount === "number"
        ? res.unreadCount
        : typeof res?.unread_count === "number"
          ? res.unread_count
          : list.filter((n: any) => !(n.isRead ?? n.is_read)).length;

      setNotifications(list);
      setUnreadCount(unread);
    } catch (_err) {
      // Silently catch background polling errors to maintain a pristine console
    }
  };

  const markNotificationAsRead = async (id: string) => {
    try {
      await fetchFromLaravel(`/notifications/${id}/read`, { method: "PUT" });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetchFromLaravel("/notifications/read-all", { method: "PUT" });
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const handleNotificationClick = (notif: NotificationItem) => {
    const isRead = notif.isRead ?? notif.is_read;
    if (!isRead) {
      markNotificationAsRead(notif.id);
    }
    setIsNotifOpen(false);

    // Redirect to notification's link or support history
    const targetLink = notif.link || "/dashboard/support?view=history";
    router.push(targetLink);
  };

  const deleteNotification = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    try {
      setNotifications(prev => prev.filter(n => n.id !== id));
      setUnreadCount(prev => Math.max(0, prev - 1));
      await fetchFromLaravel(`/notifications/${id}`, { method: "DELETE" });
    } catch (err) {
      console.error("Failed to delete notification:", err);
    }
  };

  const clearAllNotifications = async (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    try {
      setNotifications([]);
      setUnreadCount(0);
      await fetchFromLaravel("/notifications/clear-all", { method: "DELETE" });
    } catch (err) {
      console.error("Failed to clear notifications:", err);
      setNotifications([]);
      setUnreadCount(0);
    }
  };

  const handleSmartBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/dashboard");
    }
  };

  const handleSmartForward = () => {
    if (typeof window !== "undefined") {
      window.history.forward();
    }
  };

  const name = user?.name || "User";
  const role = user?.role || "Staff";
  const initials = name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2);

  const getNotifIcon = (type: string) => {
    switch (type) {
      case "SUPPORT_REPLY":
        return <LifeBuoy className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case "ALERT":
        return <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case "TICKET_UPDATE":
        return <CheckCircle2 className="h-4 w-4 text-primary" />;
      default:
        return <Bell className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
    }
  };

  const hasResults = searchResults.patients.length > 0;

  return (
    <header className="flex h-[68px] items-center justify-between pl-16 pr-3 sm:pr-6 md:px-6 lg:px-8 bg-card border-b border-border shrink-0 sticky top-0 z-30 gap-2 sm:gap-6">

      {/* Left Navigation Buttons + Full Width Global Search Bar */}
      <div className="flex items-center gap-2.5 flex-1 max-w-2xl min-w-0" ref={searchContainerRef}>

        {/* Smart History Back & Forward Buttons */}
        <div className="hidden md:flex items-center gap-1 bg-background p-1 rounded-md border border-border shrink-0">
          <button
            type="button"
            onClick={handleSmartBack}
            className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            title="Go back to previous screen (Alt + Left)"
            aria-label="Back"
          >
            <ArrowLeft strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleSmartForward}
            className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            title="Go forward"
            aria-label="Forward"
          >
            <ArrowRight strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Global Live Search Bar */}
        <div className="relative flex-1 min-w-0">
          <div className="relative flex items-center">
            <Search strokeWidth={1.5} aria-hidden="true" className="absolute left-3 sm:left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              disabled={isLocked}
              value={searchQuery}
              onChange={(e) => {
                if (isLocked) return;
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (searchResults.patients.length > 0) {
                    const topP = searchResults.patients[0];
                    setIsSearchOpen(false);
                    setSearchQuery("");
                    try {
                      sessionStorage.setItem(`patient_detail_cache_${topP.id}`, JSON.stringify(topP));
                    } catch (_) { }
                    router.push(`/dashboard/patients/${topP.id}`);
                  } else if (searchQuery.trim()) {
                    setIsSearchOpen(false);
                    router.push(`/dashboard/patients?search=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }
              }}
              onFocus={() => {
                if (!isLocked) setIsSearchOpen(true);
              }}
              placeholder={isLocked ? "Search locked (Subscription expired)" : "Search by Phone Number, Name, Patient ID, UHID, ABHA..."}
              className={`w-full h-9 sm:h-10 pl-9 sm:pl-10 pr-8 xl:pr-16 bg-background hover:bg-card focus:bg-card border border-border focus:border-primary rounded-md text-xs sm:text-sm font-medium text-foreground outline-none transition-colors placeholder:text-muted-foreground/80 focus:ring-2 focus:ring-ring/25 truncate ${isLocked ? "opacity-60 cursor-not-allowed" : ""}`}
            />

            <div className="absolute right-2 sm:right-2.5 flex items-center gap-1.5">
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults({ patients: [], reports: [], bills: [] });
                  }}
                  aria-label="Clear search"
                  className="p-1 text-muted-foreground hover:text-foreground rounded-sm"
                >
                  <X strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-mono font-semibold text-muted-foreground bg-muted border border-border rounded-sm pointer-events-none">
                  <span>⌘</span>K
                </kbd>
              )}
            </div>
          </div>

          {/* Search Dropdown Results Popover */}
          {isSearchOpen && searchQuery.trim().length > 0 && (
            <div className="fixed inset-x-2 sm:absolute sm:inset-x-0 sm:left-0 sm:right-0 top-[72px] sm:top-12 bg-card border border-border rounded-lg shadow-overlay overflow-hidden z-50 max-h-[70vh] sm:max-h-[440px] overflow-y-auto">

              {isSearching ? (
                <div className="py-10 flex flex-col items-center justify-center text-muted-foreground gap-2">
                  <Loader2 strokeWidth={1.5} aria-hidden="true" className="h-5 w-5 animate-spin text-primary" />
                  <p className="text-xs font-semibold">Searching patient records...</p>
                </div>
              ) : !hasResults ? (
                <div className="py-10 text-center text-muted-foreground space-y-1">
                  <Search strokeWidth={1.5} aria-hidden="true" className="h-7 w-7 mx-auto opacity-30" />
                  <p className="text-xs font-bold text-foreground">No matches found</p>
                  <p className="text-[11px]">No patient matched &quot;{searchQuery}&quot;</p>
                </div>
              ) : (
                <div className="p-2 space-y-3">

                  {/* Patients Only Section */}
                  {searchResults.patients.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2.5 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Users strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                          <span>Patients ({searchResults.patients.length})</span>
                        </div>
                        <span className="text-[11px] font-normal lowercase text-muted-foreground">click to view patient history</span>
                      </div>
                      <div className="divide-y divide-border/60 rounded-md overflow-hidden bg-card">
                        {searchResults.patients.map((p: any) => {
                          const isAbha = Boolean(
                            p.is_abha_verified ||
                            p.isAbhaVerified ||
                            p.abha_address ||
                            p.abhaAddress ||
                            p.abha_number ||
                            p.abhaNumber
                          );
                          const pNameFormatted = formatPatientListDisplayName(p.name || p.full_name || p.fullName, p.designation || p.title);
                          const gender = p.gender || "Male";
                          const ageStr = p.age ? `${p.age} Year` : "";
                          const demographic = [gender, ageStr].filter(Boolean).join(", ");
                          const regDate = formatFlabsDate(p.created_at || p.createdAt);

                          return (
                            <Link
                              key={p.id}
                              href={`/dashboard/patients/${p.id}`}
                              onClick={() => {
                                setIsSearchOpen(false);
                                setSearchQuery("");
                                try {
                                  sessionStorage.setItem(`patient_detail_cache_${p.id}`, JSON.stringify(p));
                                } catch (_) { }
                              }}
                              className="block p-2.5 sm:p-3 hover:bg-muted/70 transition-colors cursor-pointer text-left group"
                            >
                              {/* Line 1: [Govt/ABDM Emblem] Name , Gender, Age */}
                              <div className="flex items-center gap-2">
                                {isAbha && (
                                  <span
                                    className="shrink-0 inline-flex items-center justify-center h-4 w-4 rounded-full overflow-hidden shadow-2xs"
                                    title="ABDM Ayushman Bharat Digital Mission Verified"
                                  >
                                    <svg viewBox="0 0 100 100" className="h-4 w-4">
                                      <circle cx="50" cy="50" r="48" fill="#ffffff" stroke="#cbd5e1" strokeWidth="3" />
                                      <circle cx="50" cy="50" r="44" fill="#047857" />
                                      <path d="M50 16 L50 84 M16 50 L84 50" stroke="#ffffff" strokeWidth="12" strokeLinecap="round" />
                                      <circle cx="50" cy="50" r="16" fill="#ffffff" />
                                      <circle cx="50" cy="50" r="8" fill="#f97316" />
                                      <circle cx="50" cy="50" r="3" fill="#ffffff" />
                                    </svg>
                                  </span>
                                )}
                                <p className="font-bold text-foreground text-xs sm:text-[13px] truncate group-hover:text-primary transition-colors">
                                  {pNameFormatted}{demographic ? ` , ${demographic}` : ""}
                                </p>
                              </div>

                              {/* Line 2: Patient ID */}
                              <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                                #{p.custom_id || p.customId || p.uhid || p.id?.slice(0, 8)}
                              </div>

                              {/* Line 3: ABHA Address on Left & Registration Date on Right */}
                              <div className="flex items-center justify-between gap-2 mt-1 text-[11px]">
                                {isAbha && (p.abha_address || p.abhaAddress) ? (
                                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold truncate">
                                    {p.abha_address || p.abhaAddress}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground text-[11px]">
                                    {p.phone && p.phone !== "N/A" ? p.phone : ""}
                                  </span>
                                )}

                                {regDate && (
                                  <span className="text-muted-foreground text-[11px] shrink-0 font-medium">
                                    {regDate}
                                  </span>
                                )}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}

                </div>
              )}

            </div>
          )}
        </div>

      </div>

      {/* Right Controls: Help Dropdown, Notification Bell, Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">

        {/* Subscription Expired Alert Pill */}
        {isLocked && (
          <Link
            href="/dashboard/account/lab?tab=subscription"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold text-xs hover:bg-rose-500/25 transition-colors"
          >
            <Lock strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Plan Expired · Activate</span>
            <span className="sm:hidden">Activate</span>
          </Link>
        )}

        {/* Persistent Live B2B Wallet Badge + Quick Passbook Drawer */}
        {canShowNavbarWallet && (
          <button
            type="button"
            onClick={() => setIsPassbookOpen(true)}
            className={`inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 min-h-[36px] max-sm:min-h-[44px] rounded-md border text-xs font-semibold transition-colors cursor-pointer shrink-0 tabular-nums ${
              (b2bWallet?.wallet_balance ?? Number(user?.wallet_balance ?? 0)) < 0
                ? "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-400 hover:bg-rose-500/15"
                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15"
            }`}
            title="View Wallet Passbook & Credit Limit"
          >
            <Wallet strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline text-muted-foreground font-medium">Wallet</span>
            <span className="font-mono font-bold">
              ₹{(b2bWallet?.wallet_balance ?? Number(user?.wallet_balance ?? 0)).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
            </span>
          </button>
        )}

        {/* Help & Support Button with Direct Action Redirection */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 min-h-[36px] max-sm:min-h-[44px] rounded-md border border-border bg-card hover:bg-accent text-foreground text-xs font-semibold transition-colors shrink-0"
              title="Help & Support"
            >
              <LifeBuoy strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-primary shrink-0" />
              <span className="hidden md:inline">Help</span>
              <ChevronDown strokeWidth={1.5} aria-hidden="true" className="h-3 w-3 text-muted-foreground hidden sm:inline" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="w-56 rounded-lg p-1.5 shadow-overlay border-border z-50">
            <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-2.5 py-1">
              Helpdesk & Assistance
            </DropdownMenuLabel>

            <DropdownMenuItem asChild>
              <Link href="/dashboard/support?view=hub" className="flex items-center gap-2 text-xs font-semibold py-2 px-2.5 rounded-md cursor-pointer">
                <LifeBuoy strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-primary" />
                <span>Customer Support Hub</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Link href="/dashboard/support?view=issue" className="flex items-center gap-2 text-xs font-semibold py-2 px-2.5 rounded-md cursor-pointer text-red-600 dark:text-red-400 hover:text-red-700">
                <Bug strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-red-500" />
                <span>Report an Issue</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Link href="/dashboard/support?view=feedback" className="flex items-center gap-2 text-xs font-semibold py-2 px-2.5 rounded-md cursor-pointer text-emerald-700 dark:text-emerald-400 hover:text-emerald-800">
                <MessageSquare strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-emerald-600" />
                <span>Share Feedback</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Link href="/dashboard/support?view=feature" className="flex items-center gap-2 text-xs font-semibold py-2 px-2.5 rounded-md cursor-pointer text-blue-600 dark:text-blue-400 hover:text-blue-700">
                <Lightbulb strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-blue-500" />
                <span>Request a Feature</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem asChild>
              <Link href="/dashboard/support?view=history" className="flex items-center gap-2 text-xs font-semibold py-2 px-2.5 rounded-md cursor-pointer text-foreground">
                <Clock strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                <span>Ticket Logs & Replies</span>
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notifications Dropdown */}
        <DropdownMenu open={isNotifOpen} onOpenChange={setIsNotifOpen}>
          <DropdownMenuTrigger asChild>
            <button
              className="relative p-2 sm:p-2.5 min-h-[36px] min-w-[36px] max-sm:min-h-[44px] max-sm:min-w-[44px] flex items-center justify-center rounded-md border border-border bg-card hover:bg-accent text-foreground transition-colors outline-none shrink-0"
              title="System Notifications"
              aria-label="Notifications"
            >
              <Bell strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-foreground/80 shrink-0" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] px-1 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground pointer-events-none">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="w-[calc(100vw-1.5rem)] max-w-[360px] sm:w-96 p-0 rounded-lg border-border bg-card shadow-overlay overflow-hidden z-50">
            {/* Header */}
            <div className="flex items-center justify-between px-3.5 sm:px-4 py-3 border-b border-border bg-muted/40">
              <div className="flex items-center gap-2">
                <Bell strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-primary shrink-0" />
                <span className="font-semibold text-xs text-foreground uppercase tracking-wider">Notifications</span>
                {unreadCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold bg-primary/10 text-primary px-2 py-0.5 rounded-full shrink-0">
                    {unreadCount} new
                  </span>
                )}
              </div>

              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="text-[11px] font-bold text-primary hover:underline shrink-0"
                >
                  Mark all as read
                </button>
              )}
            </div>

            {/* Notifications List */}
            <div className="max-h-[380px] overflow-y-auto divide-y divide-border/60">
              {notifications.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground space-y-2">
                  <Bell strokeWidth={1.5} aria-hidden="true" className="h-8 w-8 mx-auto opacity-25" />
                  <p className="text-xs font-bold text-foreground">No new notifications</p>
                  <p className="text-[11px]">System alerts and support replies will appear here.</p>
                </div>
              ) : (
                notifications.map((notif) => {
                  const isRead = notif.isRead ?? notif.is_read;
                  const timeStr = formatNotifTime(notif.createdAt || notif.created_at);

                  return (
                    <div
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer group ${isRead ? "opacity-75 hover:bg-muted/30" : "bg-primary/5 hover:bg-primary/10"
                        }`}
                    >
                      <div className="h-8 w-8 rounded-md bg-background border border-border flex items-center justify-center shrink-0 group-hover:border-primary/40 transition-colors">
                        {getNotifIcon(notif.type)}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-bold text-xs text-foreground truncate group-hover:text-primary transition-colors">
                            {notif.title}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] text-muted-foreground shrink-0 font-mono">
                              {timeStr}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => deleteNotification(notif.id, e)}
                              title="Delete notification"
                              aria-label="Delete notification"
                              className="opacity-70 hover:opacity-100 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                            >
                              <Trash2 strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                          {notif.message}
                        </p>
                        <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary group-hover:underline pt-0.5">
                          <span>Open details</span>
                          <ExternalLink strokeWidth={1.5} aria-hidden="true" className="h-3 w-3" />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Dropdown Footer: Clear Notifications */}
            <div className="p-2.5 px-3 bg-muted/40 border-t border-border flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
              <span className="text-[11px] font-medium text-muted-foreground shrink-0">
                {notifications.length} notification{notifications.length === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                onClick={clearAllNotifications}
                disabled={notifications.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer w-full sm:w-auto shrink-0"
              >
                <Trash2 strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Clear All Notifications</span>
              </button>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Theme toggle (Hidden) */}
        <div className="hidden items-center gap-0.5 bg-muted/50 rounded-md p-0.5 border border-border">
          <button
            onClick={() => setTheme("light")}
            title="Light mode"
            aria-label="Light mode"
            className={`p-1.5 rounded-sm transition-colors ${theme === "light" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Sun strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            onClick={() => setTheme("dark")}
            title="Dark mode"
            aria-label="Dark mode"
            className={`p-1.5 rounded-sm transition-colors ${theme === "dark" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Moon strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Profile dropdown */}
        <DropdownMenu onOpenChange={(open) => {
          if (open) {
            try {
              router.prefetch("/login");
            } catch { }
          }
        }}>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-md pl-1 pr-2 py-1 min-h-[36px] max-sm:min-h-[44px] outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 cursor-pointer">
            <Avatar className="h-8 w-8">
              {userAvatar && <AvatarImage src={userAvatar} alt={userProfileName} className="object-cover" />}
              <AvatarFallback className="bg-primary text-primary-foreground text-[11px] font-bold">
                {userProfileName ? userProfileName.slice(0, 2).toUpperCase() : initials}
              </AvatarFallback>
            </Avatar>
            <span className="hidden lg:block text-left leading-none max-w-[170px]">
              <span className="block text-[13px] font-semibold text-foreground truncate">{userProfileName}</span>
              <span className="block text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">
                {isReadOnly ? "VIEW-ONLY" : role}
              </span>
            </span>
            <ChevronDown strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground hidden lg:block" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-[calc(100vw-1.5rem)] max-w-[288px] sm:w-72 p-0 rounded-lg shadow-overlay border-border bg-card overflow-hidden">
            {/* Header: Lab Name + Account owner badge */}
            <div className="p-4 pb-3 space-y-1 bg-background">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold text-sm text-foreground truncate" title={userProfileName}>
                    {userProfileName}
                  </h4>
                  {isB2B && (user?.lab_name || labData?.centreName) && (
                    <p className="text-[11px] text-muted-foreground truncate">{user?.lab_name || labData?.centreName}</p>
                  )}
                  {!isB2B && user?.name && user.name !== labDisplayName && (
                    <p className="text-[11px] text-muted-foreground truncate">{user.name}</p>
                  )}
                </div>
                <span className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-sm text-white ${
                  isReadOnly ? "bg-sky-600" : "bg-primary"
                }`}>
                  {isAdmin ? "Account owner" : isReadOnly ? "View-Only" : normalizedRole === "STAFF" ? "Lab Staff" : role}
                </span>
              </div>

              {/* Lab ID with 1-click Copy */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>Lab ID #: <strong className="font-mono text-foreground">{actualLabId}</strong></span>
                <button
                  type="button"
                  onClick={handleCopyLabId}
                  title="Copy Lab ID"
                  className="p-1 rounded-sm hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  {copiedLabId ? (
                    <Check strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Copy strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                </button>
                {copiedLabId && (
                  <span className="text-[11px] font-semibold text-primary">Copied!</span>
                )}
              </div>
            </div>

            {/* Today's Sales Banner */}
            {canViewTodaySales && (
              <div className="bg-amber-500/10 dark:bg-amber-500/15 border-y border-amber-500/20 px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300">
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 flex items-center justify-center text-[11px]">
                    ₹
                  </div>
                  <span>
                    {isB2B
                      ? "Today's B2B Sale :"
                      : isCollectionCenter
                        ? "Today's Collection :"
                        : isReceptionist
                          ? "Today's Counter :"
                          : "My today's total :"}
                  </span>
                </div>
                <div>
                  <span className="font-mono">{todaySales}</span>
                </div>
              </div>
            )}

            {/* Menu Items */}
            <div className="p-2 space-y-0.5 text-xs">
              <DropdownMenuItem asChild>
                <Link
                  href="/dashboard/account/profile"
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-md font-medium text-foreground hover:bg-muted cursor-pointer transition-colors"
                >
                  <UserIcon strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                  <span>My account</span>
                </Link>
              </DropdownMenuItem>

              {canOpenLabAccount && (
                <DropdownMenuItem asChild>
                  <Link
                    href="/dashboard/account/lab"
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-md font-medium text-foreground hover:bg-muted cursor-pointer transition-colors"
                  >
                    <FlaskConical strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                    <span>Lab account</span>
                  </Link>
                </DropdownMenuItem>
              )}

              {/* Language Selector */}
              <div
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-md text-foreground hover:bg-muted/60 transition-colors"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2.5 font-medium shrink-0">
                  <Globe className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>Language</span>
                </div>
                <select
                  value={currentLanguage}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="text-xs bg-muted/50 hover:bg-muted font-medium text-foreground border border-border rounded-md px-2 py-1 outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-colors max-w-[130px] truncate"
                  title="Select display language"
                  aria-label="Select display language"
                >
                  <option value="en">English (Default)</option>
                  <optgroup label="Indian Languages">
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="bn">বাংলা (Bengali)</option>
                    <option value="ur">اردو (Urdu)</option>
                    <option value="mr">मराठी (Marathi)</option>
                    <option value="te">తెలుగు (Telugu)</option>
                    <option value="ta">தமிழ் (Tamil)</option>
                    <option value="gu">ગુજરાતી (Gujarati)</option>
                    <option value="pa">ਪੰਜਾਬੀ (Punjabi)</option>
                    <option value="kn">ಕನ್ನಡ (Kannada)</option>
                    <option value="ml">മലയാളം (Malayalam)</option>
                    <option value="or">ଓଡ଼ିଆ (Odia)</option>
                    <option value="as">অসমীয়া (Assamese)</option>
                  </optgroup>
                  <optgroup label="International">
                    <option value="ar">العربية (Arabic)</option>
                    <option value="fr">Français (French)</option>
                    <option value="es">Español (Spanish)</option>
                    <option value="ru">Русский (Russian)</option>
                    <option value="de">Deutsch (German)</option>
                    <option value="pt">Português (Portuguese)</option>
                    <option value="zh-CN">中文 (Chinese)</option>
                    <option value="ja">日本語 (Japanese)</option>
                    <option value="ko">한국어 (Korean)</option>
                    <option value="tr">Türkçe (Turkish)</option>
                    <option value="it">Italiano (Italian)</option>
                    <option value="fa">فارسی (Persian)</option>
                    <option value="id">Bahasa Indonesia</option>
                    <option value="vi">Tiếng Việt</option>
                    <option value="th">ไทย (Thai)</option>
                    <option value="nl">Nederlands (Dutch)</option>
                    <option value="pl">Polski (Polish)</option>
                  </optgroup>
                </select>
              </div>

              {canOpenSupport && (
                <DropdownMenuItem asChild>
                  <Link
                    href="/dashboard/support"
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-md font-medium text-foreground hover:bg-muted cursor-pointer transition-colors"
                  >
                    <LifeBuoy strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                    <span>Help & Support</span>
                  </Link>
                </DropdownMenuItem>
              )}
            </div>

            {/* Logout */}
            <div className="p-2 border-t border-border bg-muted/20">
              <DropdownMenuItem
                disabled={isLoggingOut}
                onSelect={(e) => {
                  e.preventDefault();
                  if (isLoggingOut) return;
                  setIsLoggingOut(true);
                  logout();
                }}
                className={`relative overflow-hidden flex items-center gap-2 px-3 py-2 rounded-md text-xs font-bold transition-colors cursor-pointer select-none ${isLoggingOut
                    ? "logout-btn-shimmer text-destructive pointer-events-none"
                    : "text-destructive hover:bg-destructive/10"
                  }`}
              >
                {isLoggingOut ? (
                  <>
                    <Loader2 strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 animate-spin text-destructive shrink-0 relative z-10" />
                    <span className="relative z-10 font-bold tracking-wide">Logging out…</span>
                  </>
                ) : (
                  <>
                    <LogOut strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>Logout</span>
                  </>
                )}
              </DropdownMenuItem>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

      </div>

      {/* B2B Quick Wallet Passbook Modal */}
      {canShowNavbarWallet && (
        <Dialog open={isPassbookOpen} onOpenChange={setIsPassbookOpen}>
          <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden overscroll-contain">
            <DialogHeader className="px-5 py-4 border-b border-border bg-muted/20">
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Wallet strokeWidth={1.5} className="h-4 w-4 text-primary" />
                <span>Partner Wallet Passbook</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Real-time prepaid balance, credit facility, and latest ledger movements.
              </DialogDescription>
            </DialogHeader>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl border border-border bg-muted/20">
                  <span className="text-[11px] font-medium text-muted-foreground block">Cash Balance</span>
                  <span className={`text-sm sm:text-base font-bold font-mono tabular-nums ${(b2bWallet?.wallet_balance ?? 0) < 0 ? "text-rose-600" : "text-foreground"}`}>
                    ₹{(b2bWallet?.wallet_balance ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-border bg-muted/20">
                  <span className="text-[11px] font-medium text-muted-foreground block">Credit Limit</span>
                  <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-foreground">
                    ₹{(b2bWallet?.credit_limit ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 block">Usable Limit</span>
                  <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                    ₹{(b2bWallet?.effective_balance ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-foreground">Recent Transactions</p>
                {!b2bWallet?.recent_transactions?.length ? (
                  <p className="text-xs text-muted-foreground py-6 text-center border border-dashed border-border rounded-xl">
                    No recent wallet transactions recorded.
                  </p>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border max-h-60 overflow-y-auto">
                    {b2bWallet.recent_transactions.map((txn: any) => {
                      const isCredit = String(txn.type || "").toUpperCase() === "CREDIT";
                      return (
                        <div key={txn.id || txn.transaction_id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">{txn.description || txn.transaction_id}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {txn.created_at ? new Date(txn.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}
                            </p>
                          </div>
                          <span className={`font-mono font-bold tabular-nums shrink-0 ${isCredit ? "text-emerald-600" : "text-rose-600"}`}>
                            {isCredit ? "+" : "-"}₹{Number(txn.amount ?? 0).toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsPassbookOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border bg-card text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Close
                </button>
                <Link
                  href="/dashboard/wallet"
                  onClick={() => setIsPassbookOpen(false)}
                  className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-95"
                >
                  Open Wallet &amp; Recharge
                </Link>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </header>
  );
}