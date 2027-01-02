"use client";

import React, { useState, useEffect, useCallback } from "react";
import Phone from "@icons-d2/react/icons/phone-linear";
import Mail from "@icons-d2/react/icons/letter-linear";
import MessageCircle from "@icons-d2/react/icons/chat-round-line-linear";
import RefreshCw from "@icons-d2/react/icons/refresh-linear";
import LogOut from "@icons-d2/react/icons/logout-2-linear";
import ArrowUpRight from "@icons-d2/react/icons/arrow-right-up-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import {
  fetchFromLaravel,
  getStoredUser,
  getStoredToken,
  logout,
  updateStoredUser,
} from "@/lib/api-client";
import { isSubscriptionExpired } from "@/lib/subscription";

const RENEWAL_PHONE_DISPLAY = "+91 90457 57272";
const RENEWAL_PHONE_TEL = "+919045757272";
const RENEWAL_WHATSAPP_NUMBER = "919045757272";
const RENEWAL_EMAIL = "support@onepathlab.com";

function formatExpiryDate(raw?: string | null): string {
  if (!raw) return "Expired";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function SubscriptionGate({ children }: { children?: React.ReactNode }) {
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      if (sessionStorage.getItem("lis_subscription_locked") === "true") return true;
      return isSubscriptionExpired(null, getStoredUser());
    } catch {
      return false;
    }
  });
  const [labData, setLabData] = useState<any>(null);
  const [userSnapshot, setUserSnapshot] = useState<any>(null);
  const [checking, setChecking] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const checkSubscription = useCallback(async (skipCache = false) => {
    try {
      const token = getStoredToken();
      if (!token) {
        setChecking(false);
        return;
      }

      const user = getStoredUser();
      setUserSnapshot(user);

      if (user && (user.status || "").toLowerCase() === "suspended") {
        logout("suspended");
        return;
      }

      const role = (user?.role || "").toUpperCase();
      if (role === "B2B" || role === "COLLECTION_CENTER") {
        setIsLocked(false);
        sessionStorage.removeItem("lis_subscription_locked");
        setChecking(false);
        return;
      }

      const data = await fetchFromLaravel("/lab?compact=1&skip_logo=1", skipCache ? { skipCache: true } : { cacheTtlMs: 120000 });
      if (data) {
        setLabData(data);
        const status = (data.planStatus || data.plan_status || "").toLowerCase();

        if (status === "suspended") {
          logout("suspended");
          return;
        }

        const expired = isSubscriptionExpired(data, user);

        if (expired) {
          setIsLocked(true);
          sessionStorage.setItem("lis_subscription_locked", "true");
          window.dispatchEvent(new CustomEvent("subscription-locked", { detail: { isLocked: true, lab: data } }));
        } else {
          setIsLocked(false);
          sessionStorage.removeItem("lis_subscription_locked");
          if (user && (user.status || "").toLowerCase() === "expired") {
            updateStoredUser({ status: "active" });
            window.dispatchEvent(new CustomEvent("user-updated"));
          }
          if (data.authUser || data.auth_user) {
            const incomingUser = data.authUser || data.auth_user;
            const prevRole = String(user?.role ?? "");
            const nextRole = String(incomingUser?.role ?? "");
            const prevStatus = String(user?.status ?? "");
            const nextStatus = String(incomingUser?.status ?? "");
            const prevPerms = JSON.stringify(user?.permissions ?? null);
            const nextPerms = JSON.stringify(incomingUser?.permissions ?? null);
            const prevTrial = String(user?.trial_ends_at ?? user?.trialEndsAt ?? "");
            const nextTrial = String(incomingUser?.trial_ends_at ?? incomingUser?.trialEndsAt ?? "");
            if (
              prevRole !== nextRole ||
              prevStatus !== nextStatus ||
              prevPerms !== nextPerms ||
              prevTrial !== nextTrial
            ) {
              updateStoredUser(incomingUser);
              window.dispatchEvent(new CustomEvent("user-updated"));
            }
          }
          window.dispatchEvent(new CustomEvent("subscription-locked", { detail: { isLocked: false, lab: data } }));
        }
      }
    } catch (err: any) {
      if (err?.status === 403 && err?.message?.toLowerCase().includes("suspended")) {
        logout("suspended");
        return;
      }
      const user = getStoredUser();
      setUserSnapshot(user);
      if (user && (user.status || "").toLowerCase() === "suspended") {
        logout("suspended");
        return;
      }
      if (isSubscriptionExpired(null, user)) {
        setIsLocked(true);
        sessionStorage.setItem("lis_subscription_locked", "true");
      }
    } finally {
      setChecking(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const expiredHandler = () => {
      setIsLocked(true);
      sessionStorage.setItem("lis_subscription_locked", "true");
      window.dispatchEvent(new CustomEvent("subscription-locked", { detail: { isLocked: true } }));
    };

    window.addEventListener("subscription-expired", expiredHandler);
    checkSubscription(false);

    const heartbeatInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      checkSubscription(false);
    }, 300000);

    return () => {
      window.removeEventListener("subscription-expired", expiredHandler);
      clearInterval(heartbeatInterval);
    };
  }, [checkSubscription]);

  if (!isLocked) {
    return <>{children}</>;
  }

  const labName =
    labData?.centreName ||
    labData?.centre_name ||
    labData?.name ||
    userSnapshot?.centreName ||
    userSnapshot?.centre_name ||
    userSnapshot?.lab_name ||
    "Your Diagnostic Laboratory";
  const labCode = labData?.customId || labData?.custom_id || "";
  const planName = labData?.planName || labData?.plan_name || "Software Subscription";
  const rawExpiry =
    labData?.planExpiresAt ||
    labData?.plan_expires_at ||
    userSnapshot?.trialEndsAt ||
    userSnapshot?.trial_ends_at;
  const formattedExpiry = formatExpiryDate(rawExpiry);

  const waMessage = encodeURIComponent(
    `Hello OnePath Lab Team,\nI want to renew my LIS subscription.\nLab Name: ${labName}${labCode ? `\nLab ID: ${labCode}` : ""}\nPlan: ${planName}\nExpired On: ${formattedExpiry}`
  );
  const waHref = `https://api.whatsapp.com/send?phone=${RENEWAL_WHATSAPP_NUMBER}&text=${waMessage}`;
  const mailSubject = encodeURIComponent(`Subscription Renewal Request - ${labName}${labCode ? ` (${labCode})` : ""}`);
  const mailBody = encodeURIComponent(
    `Hello OnePath Lab Support,\n\nPlease renew our LIS subscription.\n\nLab Name: ${labName}\n${labCode ? `Lab ID: ${labCode}\n` : ""}Plan: ${planName}\nExpired On: ${formattedExpiry}\n\nThank you.`
  );
  const mailHref = `mailto:${RENEWAL_EMAIL}?subject=${mailSubject}&body=${mailBody}`;

  return (
    <div
      className="fixed inset-0 z-[999999] flex min-h-screen w-full items-center justify-center overflow-y-auto bg-[#f6f8fa] px-6 py-12 text-[#0e1a2b] sm:px-10"
      role="main"
      aria-label="Subscription Renewal Required"
    >
      <div className="w-full max-w-5xl">
        {/* Seamless 2-Column Equal-Height Layout (No Top Header, No Nested Card Clutter) */}
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-2 lg:gap-14">
          {/* Left Column: Brand, Status & License Summary */}
          <div className="flex flex-col justify-between space-y-8 lg:border-r lg:border-[#0f1d2e]/10 lg:pr-14">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/onepath-logo.png"
                    alt="OnePath Lab"
                    width={28}
                    height={24}
                    className="h-6 w-7 object-contain"
                  />
                  <span className="text-sm font-medium text-[#0e1a2b]">OnePath Lab</span>
                </div>

                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#b91c1c]">
                  <span className="h-2 w-2 rounded-full bg-[#b91c1c]" aria-hidden="true" />
                  <span>Subscription expired</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <h1 className="text-2xl font-medium tracking-tight text-[#0e1a2b] sm:text-3xl">
                  Renew license for {labName}
                </h1>
                <p className="text-sm leading-relaxed text-[#425268]">
                  Your laboratory workspace is paused because the subscription term has ended. Patient records, bills, and analyzer settings remain safely preserved.
                </p>
              </div>
            </div>

            {/* Clean Hairline-Divided License Details (Directly on Canvas) */}
            <dl className="divide-y divide-[#0f1d2e]/10 border-y border-[#0f1d2e]/10 text-sm">
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-xs text-[#637388]">Laboratory</dt>
                <dd className="text-right font-medium text-[#0e1a2b]">{labName}</dd>
              </div>

              {labCode && (
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <dt className="text-xs text-[#637388]">Lab ID</dt>
                  <dd className="font-mono text-xs font-medium tabular-nums text-[#0e1a2b]">
                    #{labCode}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-xs text-[#637388]">Plan</dt>
                <dd className="text-right font-medium text-[#0e1a2b]">{planName}</dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-xs text-[#637388]">Expired On</dt>
                <dd className="font-mono text-xs font-medium tabular-nums text-[#b91c1c]">
                  {checking && !rawExpiry ? "Checking..." : formattedExpiry}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right Column: Renewal Support Desk (Equal Alignment) */}
          <div className="flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-xl font-medium tracking-tight text-[#0e1a2b]">
                  Renewal support desk
                </h2>
                <p className="text-sm text-[#425268]">
                  Contact our team directly to reactivate your workspace within minutes
                </p>
              </div>

              <div className="space-y-3">
                {/* Phone Contact Row */}
                <a
                  href={`tel:${RENEWAL_PHONE_TEL}`}
                  className="flex items-center justify-between rounded-[10px] border border-[#0f1d2e]/15 bg-white px-4 py-3.5 transition-colors hover:border-[#0f1d2e]/30 hover:bg-[#eef2f6]/60"
                >
                  <div className="flex items-center gap-3">
                    <Phone size={16} strokeWidth={1.5} className="shrink-0 text-[#425268]" aria-hidden="true" />
                    <div>
                      <div className="text-xs text-[#637388]">Mobile number</div>
                      <div className="font-mono text-sm font-medium tabular-nums text-[#0e1a2b]">
                        {RENEWAL_PHONE_DISPLAY}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#0f3557]">Call now</span>
                </a>

                {/* Direct WhatsApp Support */}
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#0e8a7e] px-4 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#0b7066]"
                >
                  <MessageCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>WhatsApp renewal support</span>
                  <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </a>

                {/* Direct Email Support */}
                <a
                  href={mailHref}
                  className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#0f1d2e]/15 bg-white px-4 py-3.5 text-xs font-medium text-[#0e1a2b] transition-colors hover:border-[#0f1d2e]/30 hover:bg-[#eef2f6]/60"
                >
                  <Mail size={16} strokeWidth={1.5} className="text-[#425268]" aria-hidden="true" />
                  <span>Email {RENEWAL_EMAIL}</span>
                </a>
              </div>
            </div>

            {/* Aligned Bottom Utility Bar */}
            <div className="flex items-center justify-between border-t border-[#0f1d2e]/10 pt-4 text-xs">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => {
                  setRefreshing(true);
                  checkSubscription(true);
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[#425268] transition-colors hover:text-[#0e1a2b] disabled:opacity-50 cursor-pointer"
              >
                {refreshing ? (
                  <Loader2 size={16} strokeWidth={1.5} className="animate-spin text-[#425268]" aria-hidden="true" />
                ) : (
                  <RefreshCw size={16} strokeWidth={1.5} className="text-[#425268]" aria-hidden="true" />
                )}
                <span>{refreshing ? "Checking status" : "Refresh status"}</span>
              </button>

              <button
                type="button"
                onClick={() => logout("normal")}
                className="inline-flex items-center gap-1.5 font-medium text-[#637388] transition-colors hover:text-[#b91c1c] cursor-pointer"
              >
                <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}