"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, KeyRound, CheckCircle2, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const { data: authListener } = supabaseClient.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || Boolean(session?.access_token)) {
        setHasSession(true);
        setReady(true);
      }
    });

    async function initRecoverySession() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));

        const urlError =
          searchParams.get("error_description") ||
          hashParams.get("error_description") ||
          searchParams.get("error") ||
          hashParams.get("error");

        if (urlError && active) {
          setError(decodeURIComponent(urlError.replace(/\+/g, " ")));
        }

        // 1. PKCE ?code=...
        const code = searchParams.get("code");
        if (code) {
          const { data, error: codeErr } = await supabaseClient.auth.exchangeCodeForSession(code);
          if (!active) return;
          if (!codeErr && data?.session?.access_token) {
            setHasSession(true);
            setReady(true);
            return;
          }
          if (codeErr) {
            setError(codeErr.message || "Reset link expired or opened in a different browser. Please request a new reset link.");
          }
        }

        // 2. Token hash ?token_hash=...&type=recovery
        const tokenHash = searchParams.get("token_hash");
        const type = searchParams.get("type");
        if (tokenHash && type === "recovery") {
          const { data, error: verifyErr } = await supabaseClient.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });
          if (!active) return;
          if (!verifyErr && data?.session?.access_token) {
            setHasSession(true);
            setReady(true);
            return;
          }
          if (verifyErr) {
            setError(verifyErr.message || "Reset link is invalid or has expired.");
          }
        }

        // 3. Implicit hash #access_token=...&refresh_token=...
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          const { data, error: sessErr } = await supabaseClient.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (!active) return;
          if (!sessErr && data?.session?.access_token) {
            setHasSession(true);
            setReady(true);
            return;
          }
        }

        // 4. Existing session
        const { data } = await supabaseClient.auth.getSession();
        if (!active) return;
        if (data.session?.access_token) {
          setHasSession(true);
        }
      } catch {
      } finally {
        if (active) setReady(true);
      }
    }

    initRecoverySession();

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateErr } = await supabaseClient.auth.updateUser({
        password,
      });
      if (updateErr) {
        setError(updateErr.message || "Unable to update password. Your reset link may have expired.");
      } else {
        setDone(true);
      }
    } catch (err: any) {
      setError(err?.message || "Unable to update password.");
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
                Set new password
              </h1>
              <span className="shrink-0 whitespace-nowrap text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gradient-to-r from-violet-500/25 to-cyan-500/25 text-cyan-200 border border-cyan-400/30">
                AlbaByte
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 leading-snug">
              Create a strong new password for your account
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        {!ready ? (
          <div className="flex items-center justify-center py-8 text-slate-400 text-sm gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Verifying reset link...</span>
          </div>
        ) : done ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3.5 text-sm text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <span>Your password has been updated successfully.</span>
            </div>
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="cx-shimmer w-full h-12 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 text-white text-sm font-semibold rounded-xl transition-opacity cursor-pointer"
            >
              Continue to AlbaByte
            </button>
          </div>
        ) : !hasSession ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3.5 text-sm text-amber-200">
              This password reset link is invalid or has expired. Please request a new one.
            </div>
            <Link
              href="/forgot-password"
              className="cx-shimmer w-full h-12 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 text-white text-sm font-semibold rounded-xl transition-opacity"
            >
              Request New Reset Link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label
                htmlFor="reset-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl pl-4 pr-11 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="reset-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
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
                  Updating password...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Update Password
                </>
              )}
            </button>
          </form>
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
