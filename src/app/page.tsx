"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Dumbbell,
  ArrowRight,
  ScanFace,
  ReceiptIndianRupee,
  CalendarCheck,
  BellRing,
  Users,
  TrendingUp,
  CheckCircle2,
  Sparkles,
  HeartPulse,
  Flame,
  ShieldCheck,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { formatINR } from "@/lib/format";
import { SignInModal } from "@/components/SignInModal";

export default function LandingPage() {
  const { state, user } = useGym();
  const [signInOpen, setSignInOpen] = useState(false);

  const features = [
    {
      icon: Users,
      title: "Two Portals, One Database",
      desc: "Admin and Customer portals share real-time data. Log a payment or freeze a plan in Admin — members see it immediately.",
    },
    {
      icon: ScanFace,
      title: "Face Check-In & Alerts",
      desc: "Entrance recognition marks attendance and checks dues automatically. Expired or unpaid members fire instant desk alerts.",
    },
    {
      icon: ReceiptIndianRupee,
      title: "GST Billing & Profit & Loss",
      desc: "Record UPI, card, cash, and part-payments with GST invoices. Track expenses, payroll, commissions, and net P&L.",
    },
    {
      icon: CalendarCheck,
      title: "Classes, Slots & Waitlists",
      desc: "Manage Zumba, Yoga, and CrossFit batches with capacity limits and auto-waitlists, plus PT, massage, physio, and steam.",
    },
    {
      icon: BellRing,
      title: "Automated Reminder Engine",
      desc: "Daily checks send WhatsApp, SMS, and email alerts 7, 3, and 1 days before expiry, on the day, and after — plus birthdays.",
    },
    {
      icon: TrendingUp,
      title: "Retention & Call Lists",
      desc: "Members absent for 7–10 days appear on a staff call list before they churn. Expired members receive win-back offers.",
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-sm">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Iron<span className="text-emerald-600">Pulse</span>
              </span>
              <span className="hidden sm:inline-block ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Fitness OS
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition">Features</a>
            <a href="#plans" className="hover:text-slate-900 transition">Plans</a>
            <a href="#classes" className="hover:text-slate-900 transition">Classes &amp; Wellness</a>
            <a href="#how-it-works" className="hover:text-slate-900 transition">How It Works</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                href={user.role === "admin" ? "/admin" : "/portal"}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition shadow-sm"
              >
                Open {user.role === "admin" ? "Admin" : "Member"} Portal
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                onClick={() => setSignInOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 transition shadow-sm"
              >
                Sign In
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-900 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_25%_20%,#10b981,transparent_45%),radial-gradient(circle_at_80%_70%,#0ea5e9,transparent_40%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 mb-6">
                <Sparkles className="h-3.5 w-3.5" />
                One Web App • Admin Portal + Customer Portal • Shared Live Data
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
                Run your entire gym &amp; delight every member from{" "}
                <span className="text-emerald-400">one place.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                From face check-ins, GST billing, and profit &amp; loss tracking to Zumba, Yoga, CrossFit bookings, automated expiry reminders, and member retention call lists.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  onClick={() => setSignInOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition shadow-lg shadow-emerald-500/20"
                >
                  Sign In (Admin / Customer)
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#plans"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition"
                >
                  Explore Membership Plans
                </a>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-4 max-w-lg border-t border-slate-800 pt-6">
                <div>
                  <div className="text-2xl font-bold text-white">100%</div>
                  <div className="text-xs text-slate-400 mt-0.5">Live Portal Sync</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-emerald-400">GST</div>
                  <div className="text-xs text-slate-400 mt-0.5">Ready Invoices &amp; P&amp;L</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-white">24/7</div>
                  <div className="text-xs text-slate-400 mt-0.5">Auto Follow-Ups</div>
                </div>
              </div>
            </div>

            {/* Hero Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-700/70 bg-slate-900/90 p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3.5 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-xs font-medium text-slate-400">Live Gym Snapshot</span>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="rounded-xl bg-slate-800/80 p-3.5 border border-slate-700/60">
                    <div className="text-xs text-slate-400">Active Members</div>
                    <div className="text-2xl font-bold text-white mt-1">
                      {state.members.filter((m) => m.status === "active" || m.status === "expiring_soon").length}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-800/80 p-3.5 border border-slate-700/60">
                    <div className="text-xs text-slate-400">Total Collections</div>
                    <div className="text-2xl font-bold text-emerald-400 mt-1">
                      {formatINR(state.payments.reduce((acc, p) => acc + p.amount, 0))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-emerald-200 font-medium">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      Face Check-In: Aarav Mehta
                    </span>
                    <span className="text-emerald-400 font-semibold">Allowed</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-rose-500/10 border border-rose-500/20 px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-rose-200 font-medium">
                      <BellRing className="h-4 w-4 text-rose-400" />
                      Grace Period Alert: Karan Verma
                    </span>
                    <span className="text-rose-400 font-semibold">₹2,676 Due</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-800/70 border border-slate-700/60 px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-slate-200 font-medium">
                      <Flame className="h-4 w-4 text-amber-400" />
                      Evening Power Zumba
                    </span>
                    <span className="text-amber-300 font-semibold">Waitlist Open</span>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    Unified Sign-In Ready (Demo Mode)
                  </span>
                  <button
                    onClick={() => setSignInOpen(true)}
                    className="text-emerald-400 hover:underline font-medium"
                  >
                    Try Demo →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
            Complete Gym OS
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Less manual work, fewer missed payments, more renewals.
          </h2>
          <p className="mt-3 text-slate-600">
            Everything gym owners, staff, trainers, and members need — unified in one modern web platform.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-emerald-300 hover:shadow-md transition"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Packages */}
      <section id="plans" className="bg-slate-50 border-y border-slate-200/80 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                Membership Plans
              </span>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Flexible 1, 3, 4, 6 &amp; 12-Month Plans
              </h2>
            </div>
            <p className="text-sm text-slate-500">
              GST shown separately at billing. Freeze &amp; transfer rules included.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {state.packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`relative flex flex-col rounded-2xl border p-5 bg-white transition hover:shadow-md ${
                  pkg.popular ? "border-emerald-500 ring-1 ring-emerald-500" : "border-slate-200"
                }`}
              >
                {pkg.popular && (
                  <span className="absolute -top-3 left-4 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Most Popular
                  </span>
                )}
                <div className="text-xs font-semibold text-slate-400">
                  {pkg.durationMonths} {pkg.durationMonths === 1 ? "Month" : "Months"}
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900">{pkg.name}</h3>
                <div className="mt-4">
                  <span className="text-2xl font-extrabold text-slate-900">
                    {formatINR(pkg.price)}
                  </span>
                  <span className="text-xs text-slate-500 ml-1">+ {pkg.gstPercent}% GST</span>
                </div>
                <p className="mt-3 text-xs text-slate-600 leading-relaxed flex-1">
                  {pkg.description}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    Freeze up to {pkg.freezeLimitDays} days
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    {pkg.includedClasses.join(", ")}
                  </div>
                </div>
                <button
                  onClick={() => setSignInOpen(true)}
                  className={`mt-5 w-full rounded-xl py-2 text-xs font-semibold transition ${
                    pkg.popular
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "bg-slate-900 text-white hover:bg-emerald-600"
                  }`}
                >
                  Sign In to Join
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Classes & Wellness */}
      <section id="classes" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              Group Fitness &amp; Recovery
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Zumba, Yoga, CrossFit &amp; Recovery Slots
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Members book directly from the Customer Portal with live seat availability. Full classes automatically open a waitlist, and PT, massage, physiotherapy, and steam session packs count down after every visit.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                { label: "Personal Training", sub: "1-on-1 certified coaching" },
                { label: "Sports Massage", sub: "45 min recovery therapy" },
                { label: "Physiotherapy", sub: "Injury rehab & mobility" },
                { label: "Steam Cabin", sub: "Relaxation & detox" },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-slate-200 p-4 bg-slate-50/70">
                  <HeartPulse className="h-4 w-4 text-emerald-600 mb-2" />
                  <div className="text-sm font-semibold text-slate-900">{s.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{s.sub}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {state.classes.map((c) => {
              const full = c.bookedMemberIds.length >= c.capacity;
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-300 transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {c.name}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{c.title}</span>
                    </div>
                    <div className="mt-1.5 text-xs text-slate-500">
                      {c.day} • {c.time} • {c.studio} • {c.instructor}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                      full
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {full ? "Waitlist" : `${c.capacity - c.bookedMemberIds.length} seats`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slate-900 text-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight">How IronPulse Works</h2>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: "01", title: "Fast Onboarding", text: "Capture profile, health form, KYC docs, written biometric consent, package & GST invoice." },
              { step: "02", title: "Face Check-In", text: "Entrance camera welcomes active members and triggers instant alerts for dues or expiry." },
              { step: "03", title: "Unified Portals", text: "Staff run billing, P&L, staff & classes; members view plans, invoices & book slots." },
              { step: "04", title: "Auto Follow-Ups", text: "Daily expiry reminders, late fees, birthday wishes, 7–10 day call lists & win-back offers." },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-6">
                <div className="text-xs font-bold text-emerald-400">{item.step}</div>
                <h3 className="mt-2 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 text-sm text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Dumbbell className="h-4 w-4 text-emerald-600" /> IronPulse Fitness OS
          </div>
          <div>Phase 1 Demo Build • Unified Sign-In • Ready for Supabase in Phase 2</div>
          <button
            onClick={() => setSignInOpen(true)}
            className="text-emerald-600 font-semibold hover:underline"
          >
            Sign In →
          </button>
        </div>
      </footer>

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}
