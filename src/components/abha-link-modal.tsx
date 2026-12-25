"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import ShieldCheck from "@icons-d2/react/icons/shield-check-linear";
import Smartphone from "@icons-d2/react/icons/smartphone-linear";
import CreditCard from "@icons-d2/react/icons/card-linear";
import UserCheck from "@icons-d2/react/icons/user-check-rounded-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import AlertCircle from "@icons-d2/react/icons/danger-circle-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import ArrowRight from "@icons-d2/react/icons/arrow-right-linear";
import RotateCcw from "@icons-d2/react/icons/restart-linear";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import Lock from "@icons-d2/react/icons/lock-linear";
import Copy from "@icons-d2/react/icons/copy-linear";
import Check from "@icons-d2/react/icons/check-linear";
import Fingerprint from "@icons-d2/react/vadivam/icons/fingerprint-pattern";
import ScanFace from "@icons-d2/react/icons/face-scan-circle-linear";
import { fetchFromLaravel } from "@/lib/api-client";

export interface AbhaVerifiedPatient {
  name: string;
  designation: string;
  gender: string;
  dob?: string;
  age: number;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  aadhaar_no: string;
  abha_number: string;
  abha_address: string;
  abha_profile_photo?: string | null;
  txn_id?: string;
}

interface AbhaLinkModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: (patient: AbhaVerifiedPatient) => void;
  defaultPhone?: string;
  defaultName?: string;
}

export function AbhaLinkModal({ open, onOpenChange, onVerified, defaultPhone, defaultName }: AbhaLinkModalProps) {
  // Wizard steps: 1 = Input, 2 = Aadhaar OTP, "2B" = NHA Mobile OTP (for new users), 3 = Verified Card
  const [step, setStep] = useState<1 | 2 | "2B" | 3>(1);

  // Mode: AADHAAR or MOBILE
  const [authType, setAuthType] = useState<"AADHAAR" | "MOBILE">("AADHAAR");

  // Auth Method: OTP, FACE_AUTH, BIOMETRIC
  const [authMethod, setAuthMethod] = useState<"OTP" | "FACE_AUTH" | "BIOMETRIC">("OTP");

  // Input states
  const [part1, setPart1] = useState("");
  const [part2, setPart2] = useState("");
  const [part3, setPart3] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");

  const input1Ref = useRef<HTMLInputElement>(null);
  const input2Ref = useRef<HTMLInputElement>(null);
  const input3Ref = useRef<HTMLInputElement>(null);

  // OTP state (Aadhaar UIDAI OTP)
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // NHA Mobile Verification OTP state (for new ABHA accounts)
  const [nhaOtp, setNhaOtp] = useState(["", "", "", "", "", ""]);
  const nhaOtpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txnId, setTxnId] = useState<string | null>(null);
  const [maskedMobile, setMaskedMobile] = useState<string | null>(null);
  const [isSandbox, setIsSandbox] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  // Verified Data
  const [verifiedPatient, setVerifiedPatient] = useState<AbhaVerifiedPatient | null>(null);
  const [copiedAbha, setCopiedAbha] = useState(false);

  // Reset when dialog opens/closes
  useEffect(() => {
    if (open) {
      setStep(1);
      setError(null);
      setPart1("");
      setPart2("");
      setPart3("");
      setMobileNumber(defaultPhone ? defaultPhone.replace(/\D/g, "").slice(-10) : "");
      setOtp(["", "", "", "", "", ""]);
      setNhaOtp(["", "", "", "", "", ""]);
      setVerifiedPatient(null);
      setIsSandbox(false);
      setTimeout(() => input1Ref.current?.focus(), 150);
    }
  }, [open, defaultPhone]);

  // Resend Timer countdown
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (resendTimer > 0) {
      timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendTimer]);

  const fullAadhaar = `${part1}${part2}${part3}`;

  // Handle 4-digit auto-advance
  const handlePartChange = (
    val: string,
    setVal: (v: string) => void,
    nextRef?: React.RefObject<HTMLInputElement | null>
  ) => {
    const cleaned = val.replace(/\D/g, "").slice(0, 4);
    setVal(cleaned);
    setError(null);
    if (cleaned.length === 4 && nextRef && nextRef.current) {
      nextRef.current.focus();
    }
  };

  // Step 1: Send OTP
  const handleSendOtp = async () => {
    setError(null);

    const cleanPhone = mobileNumber.replace(/\D/g, "") || defaultPhone?.replace(/\D/g, "") || "";

    if (authType === "AADHAAR") {
      if (fullAadhaar.length !== 12) {
        setError("Please enter a valid 12-digit Aadhaar number.");
        return;
      }
      if (cleanPhone.length !== 10) {
        setError("Please enter the patient's 10-digit mobile number to link with ABHA.");
        return;
      }
    } else {
      if (cleanPhone.length !== 10) {
        setError("Please enter a valid 10-digit mobile number.");
        return;
      }
    }

    setLoading(true);
    try {
      const payload: any = {
        aadhaar_number: authType === "AADHAAR" ? fullAadhaar : `9999${cleanPhone.slice(-8)}`,
        auth_mode: authMethod === "OTP" ? "AADHAAR_OTP" : authMethod,
      };

      const res = await fetchFromLaravel("/abha/generate-otp", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res && res.txn_id) {
        setTxnId(res.txn_id);
        setMaskedMobile(res.masked_mobile || "your registered mobile");
        setIsSandbox(Boolean(res.is_sandbox));
        setStep(2);
        setResendTimer(60);
        setTimeout(() => otpRefs.current[0]?.focus(), 200);
      } else {
        setError(res?.message || "Failed to initiate ABHA verification. Please try again.");
      }
    } catch (err: any) {
      setError(err?.message || "Error connecting to ABDM Gateway.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Handle OTP change
  const handleOtpChange = (index: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);
    setError(null);

    // Focus next box
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  // Step 2: Verify Aadhaar OTP (UIDAI)
  const handleVerifyOtp = async () => {
    const fullOtp = otp.join("");
    if (fullOtp.length !== 6) {
      setError("Please enter the complete 6-digit Aadhaar OTP.");
      return;
    }

    if (!txnId) {
      setError("Session expired. Please restart the verification.");
      setStep(1);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const effectiveMobile = mobileNumber.replace(/\D/g, "") || defaultPhone?.replace(/\D/g, "") || "";
      const res = await fetchFromLaravel<any>("/abha/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          txn_id: txnId,
          otp: fullOtp,
          mobile: effectiveMobile || undefined,
          patient_name: defaultName || undefined,
        }),
      });

      if (res && res.status === "need_nha_otp") {
        // NHA Mobile Verification OTP required for new ABHA registration
        setStep("2B");
        setNhaOtp(["", "", "", "", "", ""]);
        if (res.patient_data?.phone) {
          setMaskedMobile(res.patient_data.phone);
        }
        setTimeout(() => nhaOtpRefs.current[0]?.focus(), 200);
      } else if (res && res.is_verified && res.patient_data) {
        setVerifiedPatient(res.patient_data);
        setIsSandbox(Boolean(res.is_sandbox));
        setStep(3);
      } else {
        setError(res?.message || "Invalid Aadhaar OTP entered. If you received 2 OTPs, please ensure you entered the UIDAI OTP.");
      }
    } catch (err: any) {
      setError(err?.message || "Error verifying OTP with ABDM Gateway.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2B: Handle NHA OTP change
  const handleNhaOtpChange = (index: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const newOtp = [...nhaOtp];
    newOtp[index] = digit;
    setNhaOtp(newOtp);
    setError(null);

    if (digit && index < 5) {
      nhaOtpRefs.current[index + 1]?.focus();
    }
  };

  const handleNhaOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !nhaOtp[index] && index > 0) {
      nhaOtpRefs.current[index - 1]?.focus();
    }
  };

  // Step 2B: Verify NHA Mobile OTP and Mint Official ABHA Card
  const handleVerifyNhaOtp = async () => {
    const fullNhaOtp = nhaOtp.join("");
    if (fullNhaOtp.length !== 6) {
      setError("Please enter the complete 6-digit NHA Mobile OTP.");
      return;
    }

    if (!txnId) {
      setError("Session expired. Please restart the verification.");
      setStep(1);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const effectiveMobile = mobileNumber.replace(/\D/g, "") || defaultPhone?.replace(/\D/g, "") || "";
      const res = await fetchFromLaravel<any>("/abha/verify-nha-otp", {
        method: "POST",
        body: JSON.stringify({
          txn_id: txnId,
          otp: fullNhaOtp,
          mobile: effectiveMobile || undefined,
        }),
      });

      if (res && res.is_verified && res.patient_data) {
        setVerifiedPatient(res.patient_data);
        setIsSandbox(Boolean(res.is_sandbox));
        setStep(3);
      } else {
        setError(res?.message || "Invalid NHA OTP entered. Please check the SMS received from NHA / ABDM.");
      }
    } catch (err: any) {
      setError(err?.message || "Error verifying NHA OTP with ABDM.");
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendTimer > 0 || !txnId || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetchFromLaravel("/abha/resend-otp", {
        method: "POST",
        body: JSON.stringify({ txn_id: txnId }),
      });

      setResendTimer(60);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 150);
    } catch (err: any) {
      setError("Failed to resend OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Complete & Autofill Registration Form
  const handleCompleteAutofill = () => {
    if (verifiedPatient) {
      onVerified(verifiedPatient);
      onOpenChange(false);
    }
  };

  const copyAbhaToClipboard = () => {
    if (verifiedPatient?.abha_number) {
      navigator.clipboard.writeText(verifiedPatient.abha_number);
      setCopiedAbha(true);
      setTimeout(() => setCopiedAbha(false), 2000);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-[490px] max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Link Patient ABHA</DialogTitle>
          <DialogDescription>Ayushman Bharat Health Account Registration</DialogDescription>
        </DialogHeader>

        {/* Top Header Bar with Government ABDM Emblem */}
        <div className="p-3.5 px-4 sm:p-4 sm:px-5 pr-14 sm:pr-14 border-b border-border bg-muted/40 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {/* Ayushman Bharat Circular Emblem */}
            <div className="w-8 h-8 rounded-md bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0">
              <ShieldCheck strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-sm text-foreground leading-none truncate">
                Link Patient ABHA
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                Ayushman Bharat Digital Mission (ABDM)
              </p>
            </div>
          </div>
        </div>

        {/* Stepper Progress Bar (Centered & Dedicated) */}
        {(() => {
          const stepNum = step === 1 ? 1 : (step === 2 || step === "2B") ? 2 : 3;
          return (
            <div className="px-4 py-2 sm:py-2.5 bg-muted/30 border-b border-border flex items-center justify-center shrink-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-xs select-none">
                <div
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                    stepNum >= 1
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  1
                </div>
                <span className={`text-[11px] font-semibold ${stepNum >= 1 ? "text-primary font-bold" : "text-muted-foreground"}`}>
                  Identity
                </span>

                <div className={`w-3.5 sm:w-8 h-0.5 transition-colors ${stepNum >= 2 ? "bg-primary" : "bg-border"}`} />

                <div
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                    stepNum >= 2
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {step === "2B" ? "2B" : "2"}
                </div>
                <span className={`text-[11px] font-semibold ${stepNum >= 2 ? "text-primary font-bold" : "text-muted-foreground"}`}>
                  OTP
                </span>

                <div className={`w-3.5 sm:w-8 h-0.5 transition-colors ${stepNum >= 3 ? "bg-primary" : "bg-border"}`} />

                <div
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                    step === 3
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  ✓
                </div>
                <span className={`text-[11px] font-semibold ${step === 3 ? "text-primary font-bold" : "text-muted-foreground"}`}>
                  Linked
                </span>
              </div>
            </div>
          );
        })()}

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1">
          {/* =========================================================================
              STEP 1: AADHAAR INPUT & AUTH SELECTOR
          ========================================================================= */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <div className="inline-flex p-2 rounded-md bg-primary/10 text-primary mb-1">
                  <UserCheck strokeWidth={1.5} aria-hidden="true" className="h-6 w-6" />
                </div>
                <h4 className="font-semibold text-base text-foreground">
                  Add Patient via ABHA
                </h4>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                  Enter patient's Aadhaar or Mobile to fetch government verified details.
                </p>
              </div>

              {/* Mode Selector Tabs (Aadhaar vs Mobile) */}
              <div className="grid grid-cols-2 p-1 rounded-md bg-muted border border-border">
                <button
                  type="button"
                  onClick={() => setAuthType("AADHAAR")}
                  className={`py-1.5 rounded-sm text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    authType === "AADHAAR"
                      ? "bg-card text-foreground border border-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <CreditCard strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                  <span>Aadhaar</span>
                  <span className="px-1.5 py-0.5 rounded-sm bg-primary/10 text-primary text-[11px] font-semibold">
                    Recommended
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthType("MOBILE")}
                  className={`py-1.5 rounded-sm text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    authType === "MOBILE"
                      ? "bg-card text-foreground border border-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Smartphone strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Mobile</span>
                </button>
              </div>

              {/* Aadhaar Triple Box Input (XXXX - XXXX - XXXX) */}
              {authType === "AADHAAR" ? (
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground block text-center">
                      12-Digit Aadhaar Number
                    </label>
                    <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
                      <input
                        ref={input1Ref}
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={part1}
                        onChange={(e) => handlePartChange(e.target.value, setPart1, input2Ref)}
                        placeholder="XXXX"
                        className="w-20 sm:w-24 h-10 sm:h-11 text-center font-mono font-bold text-base tracking-widest rounded-md border border-border bg-background text-foreground focus:ring-2 focus:ring-ring/30 focus:border-primary outline-none transition-colors"
                      />
                      <span className="text-muted-foreground font-bold">-</span>
                      <input
                        ref={input2Ref}
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={part2}
                        onChange={(e) => handlePartChange(e.target.value, setPart2, input3Ref)}
                        placeholder="XXXX"
                        className="w-20 sm:w-24 h-10 sm:h-11 text-center font-mono font-bold text-base tracking-widest rounded-md border border-border bg-background text-foreground focus:ring-2 focus:ring-ring/30 focus:border-primary outline-none transition-colors"
                      />
                      <span className="text-muted-foreground font-bold">-</span>
                      <input
                        ref={input3Ref}
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={part3}
                        onChange={(e) => handlePartChange(e.target.value, setPart3)}
                        placeholder="XXXX"
                        className="w-20 sm:w-24 h-10 sm:h-11 text-center font-mono font-bold text-base tracking-widest rounded-md border border-border bg-background text-foreground focus:ring-2 focus:ring-ring/30 focus:border-primary outline-none transition-colors"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground text-center">
                      Aadhaar details are securely verified via UIDAI / ABDM Gateway.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-foreground flex items-center justify-between">
                      <span>Communication Mobile Number <span className="text-destructive">*</span></span>
                      <span className="text-[11px] text-muted-foreground font-normal">Max 6 ABHAs per SIM</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs font-bold text-muted-foreground">+91</span>
                      <input
                        type="tel"
                        maxLength={10}
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ""))}
                        placeholder="10-digit mobile number"
                        className="w-full h-10 pl-11 pr-3 rounded-md border border-border bg-background text-base md:text-xs font-semibold text-foreground focus:ring-2 focus:ring-ring/30 focus:border-primary outline-none"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Required by NHA: A mobile number can be linked to a maximum of 6 ABHA profiles.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground block">
                    Patient Mobile Number
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-xs font-bold text-muted-foreground">+91</span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ""))}
                      placeholder="98765 43210"
                      className="w-full h-11 pl-12 pr-4 rounded-md border border-border bg-background text-base md:text-sm font-semibold text-foreground focus:ring-2 focus:ring-ring/30 focus:border-primary outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Authentication Selector (OTP / Face Auth / Biometric) */}
              <div className="space-y-1.5 pt-1">
                <label className="text-[11px] font-semibold text-muted-foreground block text-center uppercase tracking-wider">
                  Authenticate using:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMethod("OTP")}
                    className={`p-2.5 rounded-md border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      authMethod === "OTP"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Lock strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                    <span className="text-[11px] font-bold">OTP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthMethod("FACE_AUTH")}
                    className={`p-2.5 rounded-md border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer relative ${
                      authMethod === "FACE_AUTH"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ScanFace strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                    <span className="text-[11px] font-bold">Face Auth</span>
                    <span className="absolute -top-2 px-1.5 py-0.5 rounded-sm bg-amber-600 text-white text-[11px] leading-none font-bold">
                      No OTP
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthMethod("BIOMETRIC")}
                    className={`p-2.5 rounded-md border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      authMethod === "BIOMETRIC"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Fingerprint strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                    <span className="text-[11px] font-bold">Biometric</span>
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-md bg-destructive/10 border border-destructive/25 text-destructive text-xs flex items-center gap-2">
                  <AlertCircle strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={loading || (authType === "AADHAAR" && fullAadhaar.length !== 12)}
                  className="w-full h-11 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 animate-spin" />
                      <span>Sending OTP to Aadhaar Linked Mobile...</span>
                    </>
                  ) : (
                    <>
                      <span>Next: Send OTP</span>
                      <ArrowRight strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-muted-foreground text-center">
                  By proceeding, you agree to NHA ABDM voluntary terms &amp; conditions.
                </p>
              </div>
            </div>
          )}

          {/* =========================================================================
              STEP 2: OTP VERIFICATION
          ========================================================================= */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <div className="inline-flex p-2 rounded-md bg-primary/10 text-primary mb-1">
                  <Lock strokeWidth={1.5} aria-hidden="true" className="h-6 w-6" />
                </div>
                <h4 className="font-semibold text-base text-foreground">
                  Enter 6-Digit OTP
                </h4>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                  OTP sent to patient's Aadhaar-linked mobile:{" "}
                  <strong className="text-foreground">{maskedMobile}</strong>
                </p>
              </div>

              {/* 6 Digit OTP Inputs */}
              <div className="flex items-center justify-center gap-1.5 sm:gap-2 py-1.5 sm:py-2">
                {otp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    className="w-9 sm:w-11 h-11 sm:h-12 text-center font-mono font-bold text-base sm:text-lg rounded-md border border-border bg-background text-foreground focus:ring-2 focus:ring-ring/30 focus:border-primary outline-none transition-colors"
                  />
                ))}
              </div>

              {/* 2-OTP Hint for Users */}
              <div className="bg-primary/5 border border-primary/20 rounded-md p-2.5 text-left text-[11px] text-foreground flex items-start gap-2">
                <Sparkles strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div className="leading-snug">
                  <strong>OTP Guidance:</strong> If you received two OTPs (one from UIDAI/Aadhaar and one from NHA), please enter the 6-digit <strong>UIDAI (Aadhaar)</strong> OTP here first.
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-md bg-destructive/10 border border-destructive/25 text-destructive text-xs space-y-2">
                  <div className="flex items-center gap-2 font-medium">
                    <AlertCircle strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  {error.toLowerCase().includes("6 abha") && (
                    <div className="pl-6 text-[11px] text-foreground bg-card p-2 rounded-md border border-destructive/20 space-y-1">
                      <p>
                        <strong>NHA Regulatory Cap:</strong> A single mobile number can only be linked with up to 6 ABHA accounts across India.
                      </p>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="text-primary font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        Enter an alternate family mobile number &rarr;
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Resend OTP Row */}
              <div className="flex items-center justify-between px-1 text-xs">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-muted-foreground hover:text-foreground font-medium cursor-pointer"
                >
                  ← Change Number
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendTimer > 0 || loading}
                  className="text-primary hover:underline font-semibold disabled:opacity-50 disabled:no-underline cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}</span>
                </button>
              </div>

              {/* Verify Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={loading || otp.join("").length !== 6}
                  className="w-full h-11 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 animate-spin" />
                      <span>Verifying with ABDM Gateway...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                      <span>Verify &amp; Link ABHA</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* =========================================================================
              STEP 2B: NHA MOBILE VERIFICATION OTP (FOR NEW UNREGISTERED PATIENTS)
          ========================================================================= */}
          {step === "2B" && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold mb-1">
                  <CheckCircle2 strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Aadhaar e-KYC Verified</span>
                </div>
                <h4 className="font-semibold text-base text-foreground">
                  Enter NHA Mobile OTP
                </h4>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                  NHA sent a verification OTP to <strong className="text-foreground">{maskedMobile}</strong> to generate the new 14-digit ABHA Card.
                </p>
              </div>

              {/* 6 Digit NHA OTP Inputs */}
              <div className="flex items-center justify-center gap-1.5 sm:gap-2 py-1.5 sm:py-2">
                {nhaOtp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      nhaOtpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleNhaOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleNhaOtpKeyDown(idx, e)}
                    className="w-9 sm:w-11 h-11 sm:h-12 text-center font-mono font-bold text-base sm:text-lg rounded-md border border-primary/40 bg-background text-foreground focus:ring-2 focus:ring-ring/30 focus:border-primary outline-none transition-colors"
                  />
                ))}
              </div>

              <div className="bg-primary/5 border border-primary/20 rounded-md p-2.5 text-left text-[11px] text-foreground flex items-start gap-2">
                <ShieldCheck strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div className="leading-snug">
                  <strong>Final Step:</strong> This second OTP is from NHA (National Health Authority). Entering it will immediately generate and link the patient's official <strong>14-digit ABHA Number</strong>.
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-md bg-destructive/10 border border-destructive/25 text-destructive text-xs flex items-center gap-2 font-medium">
                  <AlertCircle strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Back to Step 2 */}
              <div className="flex items-center justify-between px-1 text-xs">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-muted-foreground hover:text-foreground font-medium cursor-pointer"
                >
                  ← Back to Aadhaar OTP
                </button>
              </div>

              {/* Verify NHA OTP Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleVerifyNhaOtp}
                  disabled={loading || nhaOtp.join("").length !== 6}
                  className="w-full h-11 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 animate-spin" />
                      <span>Generating ABHA Card with NHA...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                      <span>Generate &amp; Link Official ABHA Card</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* =========================================================================
              STEP 3: VERIFIED ABHA HEALTH CARD PREVIEW
          ========================================================================= */}
          {step === 3 && verifiedPatient && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <div className="inline-flex p-2 rounded-md bg-primary/10 text-primary mb-1">
                  <CheckCircle2 strokeWidth={1.5} aria-hidden="true" className="h-6 w-6" />
                </div>
                <h4 className="font-semibold text-base text-foreground">
                  ABHA Linked Successfully!
                </h4>
                <p className="text-xs text-muted-foreground">
                  Government verified demographics retrieved from NHA registry.
                </p>
              </div>

              {/* Ayushman Bharat Digital Card */}
              <div className="rounded-lg p-4 bg-primary/5 border border-primary/25 space-y-3 relative overflow-hidden">
                <div className="flex items-center justify-between border-b border-primary/20 pb-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-primary" />
                    <span className="font-semibold text-xs text-primary uppercase tracking-wider">
                      Official ABHA Identity
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-sm bg-primary text-primary-foreground font-semibold text-[11px]">
                    VERIFIED
                  </span>
                </div>

                <div className="flex items-start gap-3.5">
                  {/* Photo or Initials */}
                  <div className="w-14 h-16 rounded-md bg-muted border border-border flex items-center justify-center shrink-0 overflow-hidden text-muted-foreground font-bold text-lg">
                    {verifiedPatient.abha_profile_photo ? (
                      <img
                        src={`data:image/jpeg;base64,${verifiedPatient.abha_profile_photo}`}
                        alt={verifiedPatient.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      verifiedPatient.name.charAt(0)
                    )}
                  </div>

                  {/* Demographics details */}
                  <div className="flex-1 space-y-1 text-xs">
                    <h5 className="font-semibold text-sm text-foreground">
                      {verifiedPatient.designation} {verifiedPatient.name}
                    </h5>
                    <div className="flex items-center gap-2 text-muted-foreground text-[11px]">
                      <span>{verifiedPatient.gender}</span>
                      <span>•</span>
                      <span>{verifiedPatient.age} Years</span>
                      {verifiedPatient.dob && (
                        <>
                          <span>•</span>
                          <span>DOB: {verifiedPatient.dob}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {verifiedPatient.address || "Address verified from UIDAI"}
                    </p>
                  </div>
                </div>

                {/* ABHA Number Bar */}
                <div className="p-2.5 rounded-md bg-card border border-border flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-muted-foreground uppercase font-semibold block">
                      14-Digit ABHA Number:
                    </span>
                    <span className="font-mono font-bold text-sm text-primary tabular-nums">
                      {verifiedPatient.abha_number}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={copyAbhaToClipboard}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                    title="Copy ABHA Number"
                    aria-label="Copy ABHA Number"
                  >
                    {copiedAbha ? (
                      <Check strokeWidth={1.5} aria-hidden="true" className="h-4 w-4 text-primary" />
                    ) : (
                      <Copy strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {verifiedPatient.abha_address && (
                  <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <span>ABHA Address:</span>
                    <strong className="text-foreground font-mono">
                      {verifiedPatient.abha_address}
                    </strong>
                  </div>
                )}
              </div>

              {/* Complete & Autofill Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleCompleteAutofill}
                  className="w-full h-11 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Autofill Form &amp; Continue Registration</span>
                  <ArrowRight strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
