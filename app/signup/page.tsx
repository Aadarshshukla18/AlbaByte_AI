"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, UserPlus, Sparkles, ArrowRight, Eye, EyeOff } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabaseClient.auth.getSession().then(({ data }) => {
      if (data.session?.access_token) {
        router.replace("/dashboard");
      }
    });
  }, [router]);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    const strippedPhone = phone.replace(/[\s\-()]/g, "");
    if (!/^(\+?[1-9]\d{6,14}|\d{10})$/.test(strippedPhone)) {
      setError("Please enter a valid mobile number with country code (e.g. +919876543210).");
      return;
    }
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
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not create account.");
        setLoading(false);
        return;
      }

      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: email.trim(),
          password,
        }),
      });
      const loginData = await loginRes.json();

      if (!loginRes.ok || !loginData?.session) {
        router.push("/login");
        return;
      }

      await supabaseClient.auth.setSession({
        access_token: loginData.session.access_token,
        refresh_token: loginData.session.refresh_token,
      });

      const u = loginData.user;
      localStorage.setItem("corebase_token", loginData.session.access_token);
      localStorage.setItem(
        "corebase_user",
        JSON.stringify({
          id: u.id,
          email: u.email,
          phone: u.phone || null,
          full_name: u.full_name || fullName.trim() || u.email?.split("@")[0] || "User",
        })
      );
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Unable to create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh cx-ambient-bg flex items-center justify-center px-4 py-8 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] relative overflow-x-hidden overflow-y-auto">
      <div className="cx-aurora w-96 h-96 bg-violet-600/20 -top-24 -left-24" />
      <div className="cx-aurora w-96 h-96 bg-cyan-500/15 bottom-0 -right-24" />

      <div className="relative w-full max-w-md bg-[#0a1020]/90 backdrop-blur-2xl border border-indigo-500/25 rounded-3xl p-5 sm:p-8 shadow-[0_0_60px_rgba(139,92,246,0.22)] overflow-hidden">
        <div className="cx-gradient-bar absolute top-0 left-0 right-0 h-[3px]" />

        <div className="flex items-center gap-3.5 mb-6">
          <div className="cx-logo-ring shrink-0">
            <img
              src="/corex-logo.jpg"
              alt="CoreX AI logo"
              className="w-12 h-12 rounded-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-white leading-tight whitespace-nowrap">
                Create account
              </h1>
              <span className="shrink-0 whitespace-nowrap text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gradient-to-r from-violet-500/25 to-cyan-500/25 text-cyan-200 border border-cyan-400/30">
                CoreX AI
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 leading-snug">
              Study, code, research, and build with CoreX AI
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

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label
              htmlFor="signup-name"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              autoComplete="name"
              placeholder="Aarav Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="signup-phone"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Mobile Number <span className="text-slate-500">(with country code)</span>
            </label>
            <input
              id="signup-phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="+91 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-12 bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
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
              htmlFor="signup-confirm-password"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="signup-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="Re-enter your password"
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
                Creating account...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                Create Free Account
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/10 flex flex-col items-center gap-3 text-center">
          <p className="text-xs text-slate-400 leading-relaxed">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-cyan-300 hover:text-cyan-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              Sign in
              <ArrowRight className="h-3 w-3" />
            </Link>
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors py-1"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            Continue as guest
          </Link>
        </div>
      </div>
    </div>
  );
}
