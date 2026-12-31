"use client";

import React, { useState } from "react";
import {
  Plus,
  ReceiptIndianRupee,
  TrendingUp,
  TrendingDown,
  Wallet,
  ShieldAlert,
  FileText,
  Download,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { formatINR, todayISO } from "@/lib/format";
import { ExpenseRecord, PaymentMode, PaymentRecord } from "@/lib/types";
import { InvoiceModal } from "@/components/InvoiceModal";

export function BillingAndPnLView({ subTab }: { subTab: "billing" | "pnl" }) {
  const { state, user, logPayment, addExpense, waiveLateFee, applyDailyLateFeeCheck } = useGym();
  const [selectedInvoice, setSelectedInvoice] = useState<PaymentRecord | null>(null);

  // Payment form
  const [payMemberId, setPayMemberId] = useState("");
  const activePayMemberId = payMemberId || state.members[0]?.id || "";
  const [payAmount, setPayAmount] = useState("2500");
  const [payMode, setPayMode] = useState<PaymentMode>("UPI");
  const [payPurpose, setPayPurpose] = useState("Pending Membership Dues");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");

  // Expense form
  const [expCategory, setExpCategory] = useState<ExpenseRecord["category"]>("Rent");
  const [expVendor, setExpVendor] = useState("");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expGst, setExpGst] = useState("");
  const [expMode, setExpMode] = useState<PaymentMode>("UPI");
  const [expRef, setExpRef] = useState("");

  // Waiver modal state
  const [waiveTarget, setWaiveTarget] = useState<string | null>(null);
  const [waiveReason, setWaiveReason] = useState("");

  // Calculations
  const totalRevenueGross = state.payments.reduce((s, p) => s + p.amount, 0);
  const totalGstOutput = state.payments.reduce((s, p) => s + p.gstAmount, 0);
  const totalRevenueNet = totalRevenueGross - totalGstOutput;

  const totalCogs = state.expenses
    .filter((e) => e.category === "Supplements / COGS" || e.category === "Trainer Commissions")
    .reduce((s, e) => s + e.amount, 0);
  const totalOpex = state.expenses
    .filter((e) => e.category !== "Supplements / COGS" && e.category !== "Trainer Commissions")
    .reduce((s, e) => s + e.amount, 0);
  const totalGstInput = state.expenses.reduce((s, e) => s + e.gstPaid, 0);
  const totalExpenses = totalCogs + totalOpex;
  const grossProfit = totalRevenueNet - totalCogs;
  const netProfit = totalRevenueNet - totalExpenses;

  const totalDues = state.members.reduce((s, m) => s + m.balanceDue, 0);
  const totalLateFees = state.members.reduce((s, m) => s + m.lateFee, 0);

  const byMode = (["UPI", "Card", "Cash", "Bank Transfer"] as PaymentMode[]).map((mode) => ({
    mode,
    total: state.payments.filter((p) => p.mode === mode).reduce((s, p) => s + p.amount, 0),
  }));

  const handleLogPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!activePayMemberId || !amt || amt <= 0) return;
    logPayment({
      memberId: activePayMemberId,
      amount: amt,
      mode: payMode,
      purpose: payPurpose || "Membership Payment",
      reference: payRef,
      notes: payNotes,
      loggedBy: user?.name || "Admin",
    });
    setPayRef("");
    setPayNotes("");
  };

  const handleLogExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expVendor || !amt || amt <= 0) return;
    addExpense({
      date: todayISO(),
      category: expCategory,
      vendor: expVendor,
      description: expDesc || expCategory,
      amount: amt,
      gstPaid: Number(expGst) || 0,
      mode: expMode,
      billRef: expRef || `BILL-${Math.floor(100 + Math.random() * 900)}`,
      loggedBy: user?.name || "Admin",
    });
    setExpVendor("");
    setExpDesc("");
    setExpAmount("");
    setExpGst("");
    setExpRef("");
  };

  const exportPnLCSV = () => {
    const rows = [
      ["Line Item", "Amount (INR)"],
      ["Gross Revenue (Incl. GST)", String(totalRevenueGross)],
      ["GST Collected (Output)", String(totalGstOutput)],
      ["Net Revenue (Excl. GST)", String(totalRevenueNet)],
      ["COGS & Commissions", String(totalCogs)],
      ["Gross Profit", String(grossProfit)],
      ["Operating Expenses", String(totalOpex)],
      ["Net Profit / (Loss)", String(netProfit)],
      ["GST Input Credit", String(totalGstInput)],
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `IronPulse_PnL_${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (subTab === "billing") {
    return (
      <div className="space-y-6">
        {/* Top Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Total Collected (Gross)</div>
            <div className="mt-1.5 text-2xl font-bold text-emerald-600">
              {formatINR(totalRevenueGross)}
            </div>
            <div className="mt-1 text-xs text-slate-400">{state.payments.length} receipts logged</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Pending Dues</div>
            <div className="mt-1.5 text-2xl font-bold text-amber-600">
              {formatINR(totalDues)}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {state.members.filter((m) => m.balanceDue > 0).length} members with balance
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Active Late Fees</div>
            <div className="mt-1.5 text-2xl font-bold text-rose-600">
              {formatINR(totalLateFees)}
            </div>
            <button
              onClick={applyDailyLateFeeCheck}
              className="mt-1 text-xs font-semibold text-slate-600 hover:text-emerald-600 underline"
            >
              Run late fee check now
            </button>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">GST Collected (Output)</div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900">
              {formatINR(totalGstOutput)}
            </div>
            <div className="mt-1 text-xs text-slate-400">18% tax invoice series</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Log Payment Form */}
          <form
            onSubmit={handleLogPayment}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Plus className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Log Payment</h3>
                <p className="text-xs text-slate-500">UPI, Card, Cash or part-payment • Generates GST invoice</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Member</label>
              <select
                value={activePayMemberId}
                disabled={state.members.length === 0}
                onChange={(e) => setPayMemberId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
              >
                {state.members.length === 0 ? (
                  <option value="">No members yet — add a member first</option>
                ) : (
                  state.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.code}) — Due: {formatINR(m.balanceDue + m.lateFee)}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Mode</label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Purpose / Item</label>
              <input
                type="text"
                required
                value={payPurpose}
                onChange={(e) => setPayPurpose(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">UTR / Ref No.</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Part payment / remark"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!activePayMemberId}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition disabled:opacity-50"
            >
              Record Payment &amp; Sync to Portal
            </button>
          </form>

          {/* Late Fee Owner Waiver + Mode Summary */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Collections by Mode</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {byMode.map((b) => (
                  <div key={b.mode} className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <div className="text-xs text-slate-500">{b.mode}</div>
                    <div className="mt-1 text-base font-bold text-slate-900">{formatINR(b.total)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5">
              <div className="flex items-center gap-2 mb-3">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Owner-Only Late Fee Waiver Queue
                </h3>
              </div>
              {state.members.filter((m) => m.lateFee > 0).length === 0 ? (
                <p className="text-xs text-slate-500">No pending late fees right now.</p>
              ) : (
                <div className="space-y-2.5">
                  {state.members
                    .filter((m) => m.lateFee > 0)
                    .map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-rose-100 p-3.5"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {m.name} <span className="text-xs text-slate-400">({m.code})</span>
                          </div>
                          <div className="text-xs text-slate-500">
                            Balance: {formatINR(m.balanceDue)} • Late Fee:{" "}
                            <span className="font-semibold text-rose-600">{formatINR(m.lateFee)}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => setWaiveTarget(m.id)}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition"
                        >
                          Waive (Owner Only)
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {waiveTarget && (
                <div className="mt-3 rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-700">
                    Mandatory Audit Reason for Waiving Late Fee:
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={waiveReason}
                      onChange={(e) => setWaiveReason(e.target.value)}
                      placeholder="e.g., Medical emergency approved by owner"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => {
                        if (!waiveReason.trim()) return;
                        waiveLateFee(waiveTarget, waiveReason.trim());
                        setWaiveTarget(null);
                        setWaiveReason("");
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setWaiveTarget(null)}
                      className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Payments Table */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Payment &amp; GST Invoice Ledger</h3>
            <span className="text-xs text-slate-500">Click invoice icon to preview/print PDF</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Receipt / Invoice</th>
                  <th className="px-4 py-3 text-left">Member</th>
                  <th className="px-4 py-3 text-left">Purpose</th>
                  <th className="px-4 py-3 text-left">Mode / Ref</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">GST</th>
                  <th className="px-4 py-3 text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {state.payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                      No payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  state.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs">
                      <div className="font-semibold text-slate-900">{p.receiptNo}</div>
                      <div className="text-slate-400">{p.invoiceNo}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.memberName}</td>
                    <td className="px-4 py-3 text-slate-600">{p.purpose}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {p.mode}
                      </span>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">{p.reference}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{p.date}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatINR(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">{formatINR(p.gstAmount)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedInvoice(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-900 hover:text-white transition"
                      >
                        <FileText className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <InvoiceModal payment={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      </div>
    );
  }

  // P&L & Expenses View
  const margin = totalRevenueNet > 0 ? Math.round((netProfit / totalRevenueNet) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* P&L KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            Net Revenue (Excl. GST) <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{formatINR(totalRevenueNet)}</div>
          <div className="mt-1 text-xs text-slate-400">Gross: {formatINR(totalRevenueGross)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            Total Expenses <TrendingDown className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600">{formatINR(totalExpenses)}</div>
          <div className="mt-1 text-xs text-slate-400">{state.expenses.length} bills logged</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            Net Profit / (Loss) <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div
            className={`mt-2 text-2xl font-bold ${
              netProfit >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {formatINR(netProfit)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Net Margin: {margin}%</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            Net GST Payable Est. <ReceiptIndianRupee className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatINR(Math.max(0, totalGstOutput - totalGstInput))}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Out {formatINR(totalGstOutput)} − In {formatINR(totalGstInput)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* P&L Statement */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Profit &amp; Loss Statement</h3>
              <p className="text-xs text-slate-500">Cash basis live rollup of logged payments &amp; expenses</p>
            </div>
            <button
              onClick={exportPnLCSV}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-900 hover:text-white transition"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Gross Revenue (Collected incl. GST)</span>
              <span className="font-semibold text-slate-900">{formatINR(totalRevenueGross)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Less: GST Output Liability (18%)</span>
              <span className="text-slate-500">({formatINR(totalGstOutput)})</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-200 font-semibold">
              <span className="text-slate-900">Net Operating Revenue</span>
              <span className="text-emerald-700">{formatINR(totalRevenueNet)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Less: COGS (Supplements &amp; Commissions)</span>
              <span className="text-rose-600">({formatINR(totalCogs)})</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-200 font-semibold bg-slate-50 px-3 rounded-lg">
              <span>Gross Profit</span>
              <span>{formatINR(grossProfit)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Less: Operating Expenses (Rent, Utilities, AMC, Ads)</span>
              <span className="text-rose-600">({formatINR(totalOpex)})</span>
            </div>
            <div
              className={`flex justify-between py-3 px-4 rounded-xl text-base font-bold ${
                netProfit >= 0
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-rose-50 text-rose-800 border border-rose-200"
              }`}
            >
              <span>Net Profit / (Loss)</span>
              <span>{formatINR(netProfit)}</span>
            </div>
          </div>
        </div>

        {/* Log Expense Form */}
        <form
          onSubmit={handleLogExpense}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
        >
          <h3 className="text-base font-bold text-slate-900">Log Business Expense</h3>
          <p className="text-xs text-slate-500">Every expense updates P&amp;L and GST Input Credit instantly.</p>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as ExpenseRecord["category"])}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {[
                "Rent",
                "Utilities",
                "Staff Salaries",
                "Trainer Commissions",
                "Equipment & AMC",
                "Marketing & Ads",
                "Supplements / COGS",
                "Housekeeping",
                "Software & Admin",
                "Petty Cash",
              ].map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            required
            placeholder="Vendor name (e.g., BESCOM, Landlord)"
            value={expVendor}
            onChange={(e) => setExpVendor(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <input
            type="text"
            placeholder="Description / remark"
            value={expDesc}
            onChange={(e) => setExpDesc(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              required
              min={1}
              placeholder="Amount (₹)"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              placeholder="GST Paid (₹)"
              value={expGst}
              onChange={(e) => setExpGst(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <select
              value={expMode}
              onChange={(e) => setExpMode(e.target.value as PaymentMode)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
            <input
              type="text"
              placeholder="Bill Ref #"
              value={expRef}
              onChange={(e) => setExpRef(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition"
          >
            Log Expense to P&amp;L
          </button>
        </form>
      </div>

      {/* Expense Register */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">Expense Register</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-left">Vendor / Description</th>
                <th className="px-4 py-3 text-left">Mode / Bill</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">GST Input</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {state.expenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    No expenses logged yet.
                  </td>
                </tr>
              ) : (
                state.expenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-slate-500">{exp.date}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {exp.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{exp.vendor}</div>
                    <div className="text-xs text-slate-400">{exp.description}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {exp.mode} • <span className="font-mono text-xs">{exp.billRef}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-rose-600">
                    {formatINR(exp.amount)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-500">{formatINR(exp.gstPaid)}</td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
