"use client";

import React from "react";
import Link from "next/link";
import { Dumbbell, ArrowLeft } from "lucide-react";
import { SignInForm } from "@/components/SignInModal";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-100 via-white to-emerald-50/60">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
            <Dumbbell className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Iron<span className="text-emerald-600">Pulse</span>
          </span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Landing
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-12">
        <SignInForm />
      </main>
    </div>
  );
}
