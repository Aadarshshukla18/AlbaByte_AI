"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseClient } from "@/lib/supabase-client";
import {
  Loader2,
  Mail,
  Smartphone,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
} from "lucide-react";

type RecoveryMethod = "email" | "mobile";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [method, setMethod] = useState<RecoveryMethod>("email");

  // Email recovery state
  const [email, setEmail] = useState("");
  const [emailSentMsg, setEmailSentMsg] = useState<string | null>(null);

  // Mobile OTP recovery state
  const [phone, setPhone] = useState("");
  const [mobileStep, setMobileStep] = useState<"request" | "verify" | "done">("request");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [mobileInfoMsg, setMobileInfoMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMethod(next: RecoveryMethod) {
    setMethod(next);
    setError(null);
    setEmailSentMsg(null);
    setMobileInfoMsg(null);
  }

  async function handleEmailRecovery(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEmailSentMsg(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/reset-password`
          : "https://albabyte-kappa.vercel.app/reset-password";

      const { error: resetErr } = await supabaseClient.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo }
      );

      if (resetErr) {
        const msg = String(resetErr.message || "");
        if (/rate\s*limit/i.test(msg)) {
          setError("Too many reset emails requested. Please wait a few minutes and try again.");
        } else {
          setError(msg || "Unable to send reset link.");
        }
      } else {
        setEmailSentMsg(
          "Password reset link sent! Please check your email inbox (and Spam/Promotions folder)."
        );
      }
    } catch (err: any) {
      setError(err?.message || "Unable to send reset link.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMobileInfoMsg(null);

    const stripped = phone.replace(/[\s\-()]/g, "");
    if (!/^(\+?[1-9]\d{6,14}|\d{10})$/.test(stripped)) {
      setError("Please enter a valid mobile number with country code (e.g. +919876543210).");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "mobile_send", phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Unable to send verification code.");
      } else if (data?.channel === "email_fallback") {
        setMobileInfoMsg(
          data?.message ||
            "A password reset link has been sent to your linked email address."
        );
        setMobileStep("done");
      } else {
        setMobileInfoMsg(
          data?.message ||
            "If an account exists for that mobile number, a 6-digit OTP has been sent."
        );
        setMobileStep("verify");
      }
    } catch (err: any) {
      setError(err?.message || "Unable to send verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtpAndReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Please enter the 6-digit OTP sent to your mobile number.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "mobile_verify",
          phone: phone.trim(),
          otp: otp.trim(),
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Unable to verify OTP or reset password.");
      } else {
        setMobileStep("done");
        setMobileInfoMsg(data?.message || "Password reset successfully.");
      }
    } catch (err: any) {
      setError(err?.message || "Unable to verify OTP or reset password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh cx-ambient-bg flex flex-col px-4 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] relative overflow-x-hidden overflow-y-auto">
      <div className="cx-aurora w-96 h-96 bg-violet-600/15 -top-24 -left-24" />
      <div className="cx-aurora w-96 h-96 bg-cyan-500/10 bottom-0 -right-24" />

      <div className="relative my-auto mx-auto w-full max-w-md bg-[#0a1020]/95 border border-indigo-500/25 rounded-3xl p-5 sm:p-8 shadow-[0_0_40px_rgba(139,92,246,0.18)] overflow-hidden">
        <div className="cx-gradient-bar absolute top-0 left-0 right-0 h-[3px]" />

        <div className="flex items-center gap-3.5 mb-6">
          <div className="cx-logo-ring shrink-0">
            <img
              src="/albabyte-logo.jpg"
              alt="AlbaByte logo"
              className="w-12 h-12 rounded-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-white leading-tight whitespace-nowrap">
                Reset password
              </h1>
              <span className="shrink-0 whitespace-nowrap text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gradient-to-r from-violet-500/25 to-cyan-500/25 text-cyan-200 border border-cyan-400/30">
                AlbaByte
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 leading-snug">
              Choose how you&apos;d like to recover your account
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0d1426] border border-white/10 mb-5">
          <button
            type="button"
            onClick={() => switchMethod("email")}
            className={`h-10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              method === "email"
                ? "bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span>Reset via Email</span>
          </button>
          <button
            type="button"
            onClick={() => switchMethod("mobile")}
            className={`h-10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              method === "mobile"
                ? "bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>Reset via Mobile</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        {method === "email" && (
          <>
            {emailSentMsg ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3.5 text-sm text-emerald-200 flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{emailSentMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEmailSentMsg(null);
                    setEmail("");
                  }}
                  className="w-full h-11 rounded-xl border border-white/10 bg-[#0d1426] hover:bg-white/5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                >
                  Send to a different email
                </button>
              </div>
            ) : (
              <form onSubmit={handleEmailRecovery} className="space-y-4">
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Registered Email Address
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="cx-shimmer w-full h-12 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-opacity cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending reset link...
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4" />
                      Send Reset Link
                    </>
                  )}
                </button>
              </form>
            )}
          </>
        )}

        {method === "mobile" && (
          <>
            {mobileStep === "request" && (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label
                    htmlFor="forgot-phone"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Registered Mobile Number <span className="text-slate-500">(with country code)</span>
                  </label>
                  <input
                    id="forgot-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="+91 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="cx-shimmer w-full h-12 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-opacity cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending OTP...
                    </>
                  ) : (
                    <>
                      <Smartphone className="h-4 w-4" />
                      Send OTP
                    </>
                  )}
                </button>
              </form>
            )}

            {mobileStep === "verify" && (
              <form onSubmit={handleVerifyOtpAndReset} className="space-y-4">
                {mobileInfoMsg && (
                  <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/30 px-4 py-3 text-xs text-cyan-200">
                    {mobileInfoMsg}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="forgot-otp"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    6-Digit OTP
                  </label>
                  <input
                    id="forgot-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 text-sm tracking-[0.25em] text-white placeholder:text-slate-500 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="forgot-new-password"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="forgot-new-password"
                      type={showNewPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl pl-4 pr-11 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="forgot-confirm-password"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="forgot-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl pl-4 pr-11 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="cx-shimmer w-full h-12 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-opacity cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      Verify OTP &amp; Reset Password
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileStep("request");
                      setOtp("");
                      setError(null);
                    }}
                    className="text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    Change mobile number
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSendOtp}
                    className="text-cyan-300 hover:text-cyan-200 font-medium transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Resend OTP
                  </button>
                </div>
              </form>
            )}

            {mobileStep === "done" && (
              <div className="space-y-4">
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3.5 text-sm text-emerald-200 flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{mobileInfoMsg || "Password reset successfully."}</span>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/login")}
                  className="cx-shimmer w-full h-12 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 text-white text-sm font-semibold rounded-xl transition-opacity cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            )}
          </>
        )}

        <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
