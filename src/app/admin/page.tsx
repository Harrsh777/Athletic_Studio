"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  LayoutDashboard,
  Users,
  Package,
  ReceiptIndianRupee,
  TrendingUp,
  ScanFace,
  CalendarCheck,
  UserCog,
  Mail,
  PhoneCall,
  LogOut,
  RotateCcw,
  Menu,
  X,
  AlertTriangle,
  ArrowRight,
  Settings,
  ExternalLink,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { formatINR } from "@/lib/format";
import { BillingAndPnLView } from "@/components/admin/BillingAndPnLView";
import { MembersAndPackagesView } from "@/components/admin/MembersAndPackagesView";
import { AttendanceAndClassesView } from "@/components/admin/AttendanceAndClassesView";
import { StaffAutomationGrowthView } from "@/components/admin/StaffAutomationGrowthView";
import { EmailInfraView } from "@/components/admin/EmailInfraView";
import { BiometricSettingsView } from "@/components/admin/BiometricSettingsView";
import { DashboardCharts } from "@/components/admin/DashboardCharts";

type AdminTab =
  | "overview"
  | "members"
  | "packages"
  | "billing"
  | "pnl"
  | "attendance"
  | "classes"
  | "staff"
  | "automation"
  | "growth"
  | "biometrics";

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ElementType }[] = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "members", label: "Members", icon: Users },
  { id: "packages", label: "Packages", icon: Package },
  { id: "billing", label: "Payments & Dues", icon: ReceiptIndianRupee },
  { id: "pnl", label: "Expenses & P&L", icon: TrendingUp },
  { id: "attendance", label: "Check-In & Alerts", icon: ScanFace },
  { id: "classes", label: "Classes & Slots", icon: CalendarCheck },
  { id: "staff", label: "Staff & Attendance", icon: UserCog },
  { id: "automation", label: "Email Infrastructure", icon: Mail },
  { id: "growth", label: "Call List & Growth", icon: PhoneCall },
  { id: "biometrics", label: "Biometrics & Audit", icon: Settings },
];

export default function AdminPortalPage() {
  const router = useRouter();
  const { state, dbStatus, user, authReady, logout, resetDemoData } = useGym();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!user || user.role !== "admin") {
      router.replace("/login");
    }
  }, [authReady, user, router]);

  if (!authReady || !user || user.role !== "admin") {
    return (
      <div className="studio-admin min-h-screen flex items-center justify-center bg-[#0c0a0a] text-sm text-[#bdb1aa]">
        Checking admin session...
      </div>
    );
  }

  const totalGrossRev = state.payments.reduce((s, p) => s + p.amount, 0);
  const totalGstOut = state.payments.reduce((s, p) => s + p.gstAmount, 0);
  const totalExpenses = state.expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = totalGrossRev - totalGstOut - totalExpenses;
  const totalDues = state.members.reduce((s, m) => s + m.balanceDue + m.lateFee, 0);
  const openAlerts = state.alerts.filter((a) => !a.resolved).length;
  const absentCount = state.members.filter((m) => m.daysAbsent >= 7 && m.status !== "expired").length;

  return (
    <div className="studio-admin min-h-screen flex bg-[#0c0a0a] text-[#f3ece6]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0c0a0a] border-r border-[#3b3232] text-[#bdb1aa] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#3b3232]">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#e3131f] text-white">
              <Dumbbell className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-[26px] font-black leading-none text-[#f3ece6] tracking-wide">
                Athletic Studio
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e3131f] mt-0.5">
                Admin Desk
              </div>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-[#bdb1aa] hover:text-white"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-[4px] px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? "bg-[#e3131f] text-white pl-4"
                    : "text-[#bdb1aa] hover:bg-[#191515] hover:text-[#f3ece6] hover:pl-4"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === "attendance" && openAlerts > 0 && (
                  <span
                    className={`rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active ? "bg-[#0c0a0a] text-white" : "bg-[#e3131f] text-white"
                    }`}
                  >
                    {openAlerts}
                  </span>
                )}
                {item.id === "growth" && absentCount > 0 && (
                  <span
                    className={`rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active ? "bg-[#0c0a0a] text-white" : "bg-[#f3ece6] text-[#171211]"
                    }`}
                  >
                    {absentCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#3b3232] p-4 space-y-3 bg-[#120f0f]">
          <div className="text-xs">
            <div className="font-bold text-[#f3ece6] truncate">{user.name}</div>
            <div className="text-[#bdb1aa] truncate">{user.email}</div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={resetDemoData}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[4px] border border-[#3b3232] px-2.5 py-2 text-xs font-bold text-[#f3ece6] hover:bg-[#f3ece6] hover:text-[#0c0a0a] transition"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[4px] bg-[#191515] border border-[#3b3232] px-2.5 py-2 text-xs font-bold text-[#ff6a70] hover:bg-[#e3131f] hover:border-[#e3131f] hover:text-white transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#3b3232] bg-[#0c0a0a] px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-[4px] border border-[#3b3232] p-1.5 text-[#f3ece6] hover:bg-[#191515]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-black leading-[0.9] text-[#f3ece6]">
                {NAV_ITEMS.find((i) => i.id === tab)?.label}
              </h1>
              <p className="text-xs text-[#bdb1aa] mt-1">
                {dbStatus?.backend === "supabase"
                  ? "Connected to Supabase PostgreSQL (live)"
                  : dbStatus?.migrationNeeded
                  ? "Supabase connected — run SQL migration to enable cloud tables"
                  : "Live database connected"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/kiosk"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] bg-[#e3131f] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#c10d18] transition"
            >
              <ScanFace className="h-3.5 w-3.5" /> Live Kiosk <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] border border-[#f3ece6] px-3.5 py-2 text-xs font-bold text-[#f3ece6] hover:bg-[#f3ece6] hover:text-[#0c0a0a] transition"
            >
              Landing Page
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {dbStatus?.migrationNeeded && (
            <div className="mb-5 rounded-[6px] border border-[#e3131f]/60 bg-[#e3131f]/10 px-4 py-3 text-xs text-[#f3ece6] flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong className="text-[#ff6a70]">Supabase Migration Needed:</strong>{" "}
                Your Supabase project is connected, but tables do not exist yet. Run{" "}
                <code className="font-mono bg-[#0c0a0a] px-1.5 py-0.5 rounded">
                  supabase/migrations/001_initial_schema.sql
                </code>{" "}
                in your Supabase SQL Editor. Until then, changes persist locally in empty-start mode.
              </div>
            </div>
          )}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-[6px] border border-[#3b3232] border-t-4 border-t-[#f3ece6] bg-[#191515] p-5">
                  <div className="text-xs font-bold uppercase tracking-[0.12em] text-[#bdb1aa]">
                    Total Members
                  </div>
                  <div className="mt-2 font-display text-5xl font-black leading-none text-[#f3ece6] tabular-nums">
                    {state.members.length}
                  </div>
                  <div className="mt-2 text-xs text-[#d7cdc6] font-medium">
                    {state.members.filter((m) => m.status === "active").length} active •{" "}
                    {state.members.filter((m) => m.status === "frozen").length} frozen
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#3b3232] border-t-4 border-t-[#e3131f] bg-[#191515] p-5">
                  <div className="text-xs font-bold uppercase tracking-[0.12em] text-[#bdb1aa]">
                    Gross Revenue Collected
                  </div>
                  <div className="mt-2 font-display text-5xl font-black leading-none text-[#f3ece6] tabular-nums">
                    {formatINR(totalGrossRev)}
                  </div>
                  <div className="mt-2 text-xs text-[#bdb1aa]">
                    Excl. GST: {formatINR(totalGrossRev - totalGstOut)}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#3b3232] border-t-4 border-t-[#f3ece6] bg-[#191515] p-5">
                  <div className="text-xs font-bold uppercase tracking-[0.12em] text-[#bdb1aa]">
                    Net Profit / (Loss)
                  </div>
                  <div
                    className={`mt-2 font-display text-5xl font-black leading-none tabular-nums ${
                      netProfit >= 0 ? "text-[#f3ece6]" : "text-[#e3131f]"
                    }`}
                  >
                    {formatINR(netProfit)}
                  </div>
                  <div className="mt-2 text-xs text-[#bdb1aa]">
                    Expenses: {formatINR(totalExpenses)}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#e3131f] bg-[#e3131f] text-white p-5">
                  <div className="text-xs font-bold uppercase tracking-[0.12em] text-white/85">
                    Pending Dues + Late Fees
                  </div>
                  <div className="mt-2 font-display text-5xl font-black leading-none text-white tabular-nums">
                    {formatINR(totalDues)}
                  </div>
                  <div className="mt-2 text-xs text-white font-semibold">
                    {openAlerts} open reception alert(s)
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Log Payment", target: "billing" as AdminTab },
                  { label: "Manage Profit & Loss", target: "pnl" as AdminTab },
                  { label: "Check-In Simulator", target: "attendance" as AdminTab },
                  { label: "Send Email / Offer", target: "automation" as AdminTab },
                ].map((qa) => (
                  <button
                    key={qa.label}
                    onClick={() => setTab(qa.target)}
                    className="group flex items-center justify-between rounded-[4px] border border-[#3b3232] bg-[#191515] px-4 py-3.5 text-sm font-bold text-[#f3ece6] hover:border-[#e3131f] hover:bg-[#e3131f] hover:text-white transition"
                  >
                    <span>{qa.label}</span>
                    <ArrowRight className="h-4 w-4 text-[#e3131f] group-hover:text-white transition" />
                  </button>
                ))}
              </div>

              {/* Executive Charts */}
              <DashboardCharts />

              {/* Split Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-[6px] border border-[#3b3232] bg-[#191515] p-5">
                  <div className="flex items-center justify-between mb-4 border-b border-[#3b3232] pb-3">
                    <h3 className="font-display text-2xl font-black text-[#f3ece6] flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-[#e3131f]" /> Open Alerts
                    </h3>
                    <button
                      onClick={() => setTab("attendance")}
                      className="text-xs font-bold uppercase tracking-wider text-[#e3131f] hover:text-[#ff6a70]"
                    >
                      Manage →
                    </button>
                  </div>
                  {state.alerts.filter((a) => !a.resolved).length === 0 ? (
                    <p className="text-xs text-[#bdb1aa]">No open alerts.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {state.alerts
                        .filter((a) => !a.resolved)
                        .slice(0, 4)
                        .map((a) => (
                          <div
                            key={a.id}
                            className={`rounded-[4px] border-l-4 border p-3 text-xs ${
                              a.severity === "red"
                                ? "bg-[#e3131f]/15 border-[#3b3232] border-l-[#e3131f] text-[#f3ece6]"
                                : "bg-[#f3ece6]/10 border-[#3b3232] border-l-[#f3ece6] text-[#f3ece6]"
                            }`}
                          >
                            <div className="font-bold text-sm">{a.memberName}</div>
                            <div className="mt-0.5 text-[#bdb1aa]">{a.reason}</div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div className="rounded-[6px] border border-[#3b3232] bg-[#191515] p-5">
                  <div className="flex items-center justify-between mb-4 border-b border-[#3b3232] pb-3">
                    <h3 className="font-display text-2xl font-black text-[#f3ece6]">
                      Recent Payments
                    </h3>
                    <button
                      onClick={() => setTab("billing")}
                      className="text-xs font-bold uppercase tracking-wider text-[#e3131f] hover:text-[#ff6a70]"
                    >
                      View Ledger →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {state.payments.length === 0 ? (
                      <p className="text-xs text-[#bdb1aa]">No payments recorded yet.</p>
                    ) : (
                      state.payments.slice(0, 4).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-[4px] bg-[#0c0a0a] border border-[#3b3232] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#f3ece6]">{p.memberName}</div>
                            <div className="text-[#bdb1aa]">
                              {p.mode} • {p.date}
                            </div>
                          </div>
                          <div className="font-display text-2xl font-black text-[#f3ece6] tabular-nums">
                            {formatINR(p.amount)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "members" && <MembersAndPackagesView subTab="members" />}
          {tab === "packages" && <MembersAndPackagesView subTab="packages" />}
          {tab === "billing" && <BillingAndPnLView subTab="billing" />}
          {tab === "pnl" && <BillingAndPnLView subTab="pnl" />}
          {tab === "attendance" && <AttendanceAndClassesView subTab="attendance" />}
          {tab === "classes" && <AttendanceAndClassesView subTab="classes" />}
          {tab === "staff" && <StaffAutomationGrowthView subTab="staff" />}
          {tab === "automation" && <EmailInfraView />}
          {tab === "growth" && <StaffAutomationGrowthView subTab="growth" />}
          {tab === "biometrics" && <BiometricSettingsView />}
        </main>
      </div>
    </div>
  );
}
