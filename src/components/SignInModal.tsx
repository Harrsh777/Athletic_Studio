"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Lock, User, ArrowRight, ShieldCheck, UserCheck } from "lucide-react";
import { useGym } from "@/lib/store";
import { AuthUser } from "@/lib/types";

interface SignInFormProps {
  onSuccess?: () => void;
  onClose?: () => void;
  isModal?: boolean;
}

export function SignInForm({ onSuccess, onClose, isModal = false }: SignInFormProps) {
  const router = useRouter();
  const { login, showToast } = useGym();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setError(data.error || "Invalid ID or password. Use the demo credentials below.");
        setLoading(false);
        return;
      }

      const authUser = data.user as AuthUser;
      login(authUser);
      showToast(
        authUser.role === "admin"
          ? "Signed in as Admin Owner."
          : "Signed in to Customer Portal."
      );
      if (onSuccess) onSuccess();
      router.push(authUser.role === "admin" ? "/admin" : "/portal");
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  };

  const fillDemo = (role: "admin" | "customer") => {
    setError("");
    if (role === "admin") {
      setLoginId("admin123");
      setPassword("password123");
    } else {
      setLoginId("cust123");
      setPassword("password123");
    }
  };

  return (
    <div className={`w-full max-w-md rounded-2xl bg-white p-7 ${isModal ? "shadow-2xl border border-slate-200" : "shadow-xl border border-slate-200/80"}`}>
      <div className="flex items-start justify-between mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 mb-2">
            <Lock className="h-3.5 w-3.5" /> Unified Single Sign In
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            One sign-in for gym staff and members. We&apos;ll route you to the right portal automatically.
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close sign in"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            User ID
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              required
              autoComplete="username"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="admin123 or cust123"
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition shadow-sm disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign In"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Demo Credentials (Click to Fill)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => fillDemo("admin")}
            className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left hover:border-emerald-400 hover:bg-emerald-50/50 transition"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">Admin Portal</div>
              <div className="text-[11px] font-mono text-slate-600">admin123</div>
              <div className="text-[11px] font-mono text-slate-500">password123</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => fillDemo("customer")}
            className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left hover:border-emerald-400 hover:bg-emerald-50/50 transition"
          >
            <UserCheck className="h-4 w-4 text-sky-600 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">Customer Portal</div>
              <div className="text-[11px] font-mono text-slate-600">cust123</div>
              <div className="text-[11px] font-mono text-slate-500">password123</div>
            </div>
          </button>
        </div>
        <p className="mt-3 text-[11px] text-slate-400 text-center">
          Secured with signed HTTP-only session cookies.
        </p>
      </div>
    </div>
  );
}

export function SignInModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
        <SignInForm isModal onClose={onClose} onSuccess={onClose} />
      </div>
    </div>
  );
}
