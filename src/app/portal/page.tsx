"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  LayoutDashboard,
  Flame,
  ReceiptIndianRupee,
  CalendarCheck,
  Package,
  Bell,
  User,
  LogOut,
  FileText,
  Snowflake,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { formatINR, getDaysRemaining, getStatusBadge } from "@/lib/format";
import { PaymentMode, PaymentRecord } from "@/lib/types";
import { InvoiceModal } from "@/components/InvoiceModal";

type PortalTab =
  | "home"
  | "classes"
  | "invoices"
  | "attendance"
  | "membership"
  | "notices"
  | "profile";

const TABS: { id: PortalTab; label: string; icon: React.ElementType }[] = [
  { id: "home", label: "Overview", icon: LayoutDashboard },
  { id: "classes", label: "Zumba & Classes", icon: Flame },
  { id: "invoices", label: "Invoices & Pay", icon: ReceiptIndianRupee },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "membership", label: "My Package", icon: Package },
  { id: "notices", label: "Offers & Notices", icon: Bell },
  { id: "profile", label: "Profile & Privacy", icon: User },
];

export default function CustomerPortalPage() {
  const router = useRouter();
  const {
    state,
    user,
    authReady,
    logout,
    toggleClassBooking,
    bookServiceSlot,
    cancelServiceSlot,
    logPayment,
    requestFreeze,
    renewMember,
    updateMemberPrefs,
  } = useGym();

  const [tab, setTab] = useState<PortalTab>("home");
  const [selectedInvoice, setSelectedInvoice] = useState<PaymentRecord | null>(null);
  const [freezeDays, setFreezeDays] = useState("10");
  const [freezeReason, setFreezeReason] = useState("");
  const [payMode, setPayMode] = useState<PaymentMode>("UPI");

  useEffect(() => {
    if (!authReady) return;
    if (!user || user.role !== "customer") {
      router.replace("/login");
    }
  }, [authReady, user, router]);

  if (!authReady || !user || user.role !== "customer") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Checking member session...
      </div>
    );
  }

  const member =
    state.members.find((m) => m.id === user.memberId) ?? state.members[0];

  if (!member) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-3">
          <Dumbbell className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="text-lg font-bold text-slate-900">No Member Profile Yet</h1>
          <p className="text-sm text-slate-500">
            Your account is signed in, but no member record exists in the database yet. Ask your gym admin to onboard you in the Admin Dashboard.
          </p>
          <button
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>
    );
  }

  const memberPayments = state.payments.filter((p) => p.memberId === member.id);
  const memberAttendance = state.attendance.filter((a) => a.memberId === member.id);
  const badge = getStatusBadge(member.status);
  const daysLeft = Math.max(0, getDaysRemaining(member.expiryDate));
  const totalOwed = member.balanceDue + member.lateFee;
  const bookedClassesCount = state.classes.filter((c) =>
    c.bookedMemberIds.includes(member.id)
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-emerald-400">
              <Dumbbell className="h-4 w-4" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900 leading-tight">
                Iron<span className="text-emerald-600">Pulse</span>
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Customer Portal
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-bold text-slate-900">{member.name}</div>
              <div className="text-[11px] text-slate-500">{member.code}</div>
            </div>
            <button
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Horizontal Tab Bar */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 overflow-x-auto">
          <nav className="flex items-center gap-1 -mb-px">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition ${
                    active
                      ? "border-emerald-600 text-emerald-700"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Dues Alert Banner */}
        {totalOwed > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div>
              <div className="text-sm font-bold text-amber-900">
                Pending Due: {formatINR(totalOwed)}
              </div>
              <div className="text-xs text-amber-700">
                Pay online now to keep uninterrupted check-in access and avoid late fees.
              </div>
            </div>
            <button
              onClick={() => setTab("invoices")}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition shrink-0"
            >
              Pay Dues Now →
            </button>
          </div>
        )}

        {/* HOME OVERVIEW */}
        {tab === "home" && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}>
                    {badge.label}
                  </span>
                  <h1 className="mt-3 text-2xl sm:text-3xl font-bold">
                    Welcome back, {member.name.split(" ")[0]}!
                  </h1>
                  <p className="mt-1 text-sm text-slate-300">
                    Current Plan:{" "}
                    <span className="font-semibold text-emerald-400">
                      {member.packageName}
                    </span>
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-xs text-slate-400">Days Remaining</div>
                  <div className="text-4xl font-extrabold text-emerald-400">
                    {daysLeft}
                  </div>
                  <div className="text-xs text-slate-400">
                    Expires {member.expiryDate}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-700/70">
                <div className="rounded-xl bg-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-400">PT Sessions Left</div>
                  <div className="text-xl font-bold text-white">{member.ptSessionsLeft}</div>
                </div>
                <div className="rounded-xl bg-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-400">Massage Credits</div>
                  <div className="text-xl font-bold text-white">{member.massageSessionsLeft}</div>
                </div>
                <div className="rounded-xl bg-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-400">Physio Sessions</div>
                  <div className="text-xl font-bold text-white">{member.physioSessionsLeft}</div>
                </div>
                <div className="rounded-xl bg-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-400">Steam Credits</div>
                  <div className="text-xl font-bold text-white">{member.steamSessionsLeft}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                onClick={() => setTab("classes")}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-emerald-400 transition"
              >
                <Flame className="h-5 w-5 text-emerald-600 mb-2" />
                <div className="text-sm font-bold text-slate-900">
                  {bookedClassesCount} Booked Classes
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Manage Zumba, Yoga, CrossFit &amp; recovery slots →
                </div>
              </button>

              <button
                onClick={() => setTab("attendance")}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-emerald-400 transition"
              >
                <CalendarCheck className="h-5 w-5 text-sky-600 mb-2" />
                <div className="text-sm font-bold text-slate-900">
                  {memberAttendance.length} Check-Ins Logged
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Last visit: {member.lastCheckIn ?? "N/A"} →
                </div>
              </button>

              <button
                onClick={() => setTab("invoices")}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-emerald-400 transition"
              >
                <ReceiptIndianRupee className="h-5 w-5 text-amber-600 mb-2" />
                <div className="text-sm font-bold text-slate-900">
                  {memberPayments.length} Invoices / Receipts
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Due: {formatINR(totalOwed)} • View GST PDFs →
                </div>
              </button>
            </div>

            {state.notices.length > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  {state.notices[0].title}
                </div>
                <p className="mt-1 text-xs text-emerald-800">
                  {state.notices[0].message}
                </p>
              </div>
            )}
          </div>
        )}

        {/* CLASSES & SERVICES */}
        {tab === "classes" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-3">
                Zumba, Yoga &amp; CrossFit Batches
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {state.classes.map((c) => {
                  const isBooked = c.bookedMemberIds.includes(member.id);
                  const isWait = c.waitlistMemberIds.includes(member.id);
                  const isFull = c.bookedMemberIds.length >= c.capacity;

                  return (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            {c.name}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            {c.bookedMemberIds.length} / {c.capacity} seats filled
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-bold text-slate-900">{c.title}</h3>
                        <div className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" /> {c.day} • {c.time} • {c.studio}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          Instructor: {c.instructor}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                        <span className="text-xs font-medium text-slate-500">
                          {isBooked
                            ? "You're booked!"
                            : isWait
                            ? "On waitlist"
                            : isFull
                            ? "Class full — waitlist open"
                            : `${c.capacity - c.bookedMemberIds.length} seat(s) left`}
                        </span>
                        <button
                          onClick={() => toggleClassBooking(c.id, member.id)}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                            isBooked || isWait
                              ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : isFull
                              ? "bg-amber-500 text-white hover:bg-amber-600"
                              : "bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {isBooked
                            ? "Cancel Seat"
                            : isWait
                            ? "Leave Waitlist"
                            : isFull
                            ? "Join Waitlist"
                            : "Book Slot"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-3">
                Personal Training, Massage, Physiotherapy &amp; Steam
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {state.serviceSlots.map((slot) => {
                  const mine = slot.bookedByMemberId === member.id;
                  const taken = slot.status === "booked" && !mine;
                  return (
                    <div
                      key={slot.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">{slot.service}</div>
                        <div className="text-xs text-slate-500">
                          {slot.specialist} • {slot.room}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {slot.date} at {slot.time} ({slot.durationMin}m)
                        </div>
                      </div>
                      {mine ? (
                        <button
                          onClick={() => cancelServiceSlot(slot.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                        >
                          Cancel
                        </button>
                      ) : taken ? (
                        <span className="text-xs text-slate-400 font-medium">Booked</span>
                      ) : (
                        <button
                          onClick={() => bookServiceSlot(slot.id, member.id)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 transition"
                        >
                          Schedule
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* INVOICES & PAYMENTS */}
        {tab === "invoices" && (
          <div className="space-y-6">
            {totalOwed > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase text-slate-400">
                    Pending Balance
                  </div>
                  <div className="text-2xl font-bold text-amber-600">
                    {formatINR(totalOwed)}
                  </div>
                  <div className="text-xs text-slate-500">
                    Updates the Admin Portal ledger immediately after payment.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                  </select>
                  <button
                    onClick={() =>
                      logPayment({
                        memberId: member.id,
                        amount: totalOwed,
                        mode: payMode,
                        purpose: "Online Dues Settlement (Customer Portal)",
                        reference: `${payMode}-PORTAL-${Math.floor(1000 + Math.random() * 9000)}`,
                        loggedBy: "Customer Portal (Online)",
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition"
                  >
                    <CreditCard className="h-4 w-4" /> Pay Now (Demo)
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">My GST Invoices &amp; Payments</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Invoice / Receipt</th>
                      <th className="px-4 py-3 text-left">Purpose</th>
                      <th className="px-4 py-3 text-left">Mode</th>
                      <th className="px-4 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {memberPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono text-xs">
                          <div className="font-semibold text-slate-900">{p.invoiceNo}</div>
                          <div className="text-slate-400">{p.receiptNo}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{p.purpose}</td>
                        <td className="px-4 py-3 text-slate-600">{p.mode}</td>
                        <td className="px-4 py-3 text-slate-500">{p.date}</td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-700">
                          {formatINR(p.amount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => setSelectedInvoice(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-900 hover:text-white transition"
                          >
                            <FileText className="h-3.5 w-3.5" /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ATTENDANCE */}
        {tab === "attendance" && (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                My Attendance History ({memberAttendance.length} visits)
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {memberAttendance.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between px-5 py-3.5 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <div>
                      <div className="font-semibold text-slate-900">{att.date}</div>
                      <div className="text-xs text-slate-500">
                        {att.time} • {att.method}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Checked In
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MY PACKAGE */}
        {tab === "membership" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Snowflake className="h-4 w-4 text-sky-600" />
                <h3 className="text-base font-bold text-slate-900">Request Membership Freeze</h3>
              </div>
              {member.freezeRequested && (
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-800">
                  Freeze request submitted ({member.freezeDays} days) — awaiting Admin approval.
                </div>
              )}
              <input
                type="number"
                min={3}
                max={30}
                value={freezeDays}
                onChange={(e) => setFreezeDays(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Days to freeze"
              />
              <input
                type="text"
                value={freezeReason}
                onChange={(e) => setFreezeReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Reason (e.g., travel, medical recovery)"
              />
              <button
                onClick={() => {
                  requestFreeze(member.id, freezeReason || "Personal travel", Number(freezeDays) || 10);
                  setFreezeReason("");
                }}
                className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition"
              >
                Submit Freeze Request
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900">Renew or Upgrade Plan</h3>
              {state.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{pkg.name}</div>
                    <div className="text-xs text-slate-500">
                      {formatINR(pkg.price)} + {pkg.gstPercent}% GST
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      renewMember(member.id, pkg.id, "UPI", Math.round(pkg.price * (1 + pkg.gstPercent / 100)))
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {pkg.id === member.packageId ? "Renew" : "Upgrade"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* NOTICES */}
        {tab === "notices" && (
          <div className="space-y-3">
            {state.notices.map((n) => (
              <div key={n.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {n.category}
                  </span>
                  <span className="text-xs text-slate-400">{n.date}</span>
                </div>
                <h3 className="mt-2 text-base font-bold text-slate-900">{n.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{n.message}</p>
              </div>
            ))}
          </div>
        )}

        {/* PROFILE & PRIVACY */}
        {tab === "profile" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 max-w-2xl">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                Profile, Biometric Consent &amp; Notifications
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-xs text-slate-400">Name</div>
                <div className="font-semibold text-slate-900">{member.name}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-xs text-slate-400">Email</div>
                <div className="font-semibold text-slate-900">{member.email}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-xs text-slate-400">Emergency Contact</div>
                <div className="font-semibold text-slate-900">
                  {member.emergencyContact} ({member.emergencyPhone})
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-xs text-slate-400">KYC Status</div>
                <div className="font-semibold text-emerald-700">{member.kycDoc}</div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 text-sm">
              {[
                {
                  key: "biometricConsent" as const,
                  label: "Allow Face Recognition Check-In (Biometric Consent)",
                  val: member.biometricConsent,
                },
                {
                  key: "notifyWhatsApp" as const,
                  label: "WhatsApp Expiry & Class Reminders",
                  val: member.notifyWhatsApp,
                },
                {
                  key: "notifySMS" as const,
                  label: "SMS Reminders",
                  val: member.notifySMS,
                },
                {
                  key: "notifyEmail" as const,
                  label: "Email Invoices & Notices",
                  val: member.notifyEmail,
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 cursor-pointer"
                >
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.val}
                    onChange={(e) =>
                      updateMemberPrefs(member.id, { [item.key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </main>

      <InvoiceModal payment={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
