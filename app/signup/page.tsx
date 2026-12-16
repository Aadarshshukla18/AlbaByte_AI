"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, UserPlus, Sparkles, ArrowRight } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not create account.");
        setLoading(false);
        return;
      }

      const { data: loginData, error: loginErr } =
        await supabaseClient.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginErr || !loginData.session) {
        router.push("/login");
        return;
      }

      const u = loginData.user;
      localStorage.setItem("corebase_token", loginData.session.access_token);
      localStorage.setItem(
        "corebase_user",
        JSON.stringify({
          id: u.id,
          email: u.email,
          full_name:
            u.user_metadata?.full_name || fullName.trim() || u.email?.split("@")[0] || "User",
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
    <div className="min-h-screen cx-ambient-bg flex items-center justify-center p-4 relative overflow-hidden">
      <div className="cx-aurora w-96 h-96 bg-violet-600/20 -top-24 -left-24" />
      <div className="cx-aurora w-96 h-96 bg-cyan-500/15 bottom-0 -right-24" />

      <div className="relative w-full max-w-md bg-[#0a1020]/90 backdrop-blur-2xl border border-indigo-500/25 rounded-3xl p-8 shadow-[0_0_60px_rgba(139,92,246,0.22)] overflow-hidden">
        <div className="cx-gradient-bar absolute top-0 left-0 right-0 h-[3px]" />

        <div className="flex items-center gap-3.5 mb-6">
          <div className="cx-logo-ring shrink-0">
            <img
              src="/corex-logo.jpg"
              alt="CoreX AI logo"
              className="w-12 h-12 rounded-full object-cover"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">Create your account</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gradient-to-r from-violet-500/25 to-cyan-500/25 text-cyan-200 border border-cyan-400/30">
                CoreX AI
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Study, code, research, and build with CoreX AI
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="Aarav Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 py-3 text-sm text-white outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 py-3 text-sm text-white outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#0d1426] border border-white/10 focus:border-violet-500/60 rounded-xl px-4 py-3 text-sm text-white outline-none transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="cx-shimmer w-full flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-white font-semibold rounded-xl py-3 transition-opacity cursor-pointer"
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

        <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-3 text-center">
          <p className="text-xs text-slate-400">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-cyan-300 hover:text-cyan-200 font-semibold inline-flex items-center gap-1"
            >
              Sign in
              <ArrowRight className="h-3 w-3" />
            </Link>
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-200 transition-colors"
          >
            <Sparkles className="h-3 w-3 text-violet-400" />
            Try without an account
          </Link>
        </div>
      </div>
    </div>
  );
}
