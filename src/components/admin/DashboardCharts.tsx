"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useGym } from "@/lib/store";
import { formatINR } from "@/lib/format";

const PIE_COLORS = ["#e3131f", "#f3ece6", "#a50a14", "#6b5a55"];

export function DashboardCharts() {
  const { state } = useGym();

  const totalRev = state.payments.reduce((s, p) => s + p.amount, 0);
  const totalExp = state.expenses.reduce((s, e) => s + e.amount, 0);

  // Payment mode mix
  const modeMap: Record<string, number> = {};
  for (const p of state.payments) {
    modeMap[p.mode] = (modeMap[p.mode] || 0) + p.amount;
  }
  const modeData = Object.entries(modeMap).map(([name, value]) => ({ name, value }));

  // Expense category breakdown
  const catMap: Record<string, number> = {};
  for (const e of state.expenses) {
    catMap[e.category] = (catMap[e.category] || 0) + e.amount;
  }
  const expenseBars = Object.entries(catMap)
    .map(([name, amount]) => ({ name: name.length > 14 ? name.slice(0, 14) + "…" : name, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);

  // Financial summary bar
  const summaryData = [
    { name: "Revenue", amount: totalRev },
    { name: "Expenses", amount: totalExp },
    { name: "Net Profit", amount: Math.max(0, totalRev - totalExp) },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Revenue vs Expense Breakdown */}
      <div className="lg:col-span-7 rounded-[6px] border border-[#3b3232] bg-[#191515] p-5">
        <div className="mb-4 flex items-center justify-between border-b border-[#3b3232] pb-3">
          <div>
            <h3 className="font-display text-2xl font-black text-[#f3ece6]">
              Top Expense Categories
            </h3>
            <p className="text-xs text-[#bdb1aa]">Live distribution from expense ledger</p>
          </div>
          <span className="text-xs font-bold text-[#f3ece6] bg-[#0c0a0a] border border-[#3b3232] px-2.5 py-1 rounded-[4px] tabular-nums">
            Total {formatINR(totalExp)}
          </span>
        </div>
        <div className="h-[240px] w-full flex items-center justify-center">
          {expenseBars.length === 0 && totalRev === 0 && totalExp === 0 ? (
            <p className="text-xs text-[#bdb1aa]">
              No financial records yet. Add payments or expenses to view live analytics.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={expenseBars.length ? expenseBars : summaryData}
                margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#3b3232" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#bdb1aa" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#bdb1aa" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(val: unknown) => formatINR(Number(val) || 0)}
                  contentStyle={{
                    backgroundColor: "#0c0a0a",
                    borderRadius: 4,
                    borderColor: "#3b3232",
                    color: "#f3ece6",
                    fontSize: 12,
                  }}
                  itemStyle={{ color: "#f3ece6" }}
                  cursor={{ fill: "rgba(227,19,31,0.12)" }}
                />
                <Bar dataKey="amount" fill="#e3131f" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Payment Mode Mix */}
      <div className="lg:col-span-5 rounded-[6px] border border-[#3b3232] bg-[#191515] p-5">
        <div className="mb-4 border-b border-[#3b3232] pb-3">
          <h3 className="font-display text-2xl font-black text-[#f3ece6]">
            Collection by Payment Mode
          </h3>
          <p className="text-xs text-[#bdb1aa]">UPI, Card, Cash &amp; Bank Transfer share</p>
        </div>
        <div className="h-[200px] w-full flex items-center justify-center">
          {modeData.length === 0 ? (
            <p className="text-xs text-[#bdb1aa]">No payments recorded yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={modeData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                  stroke="#191515"
                  strokeWidth={2}
                >
                  {modeData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: unknown) => formatINR(Number(val) || 0)}
                  contentStyle={{
                    backgroundColor: "#0c0a0a",
                    borderRadius: 4,
                    borderColor: "#3b3232",
                    color: "#f3ece6",
                    fontSize: 12,
                  }}
                  itemStyle={{ color: "#f3ece6" }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs">
          {modeData.map((entry, idx) => (
            <span key={entry.name} className="inline-flex items-center gap-1.5 text-[#bdb1aa]">
              <span
                className="h-2.5 w-2.5 rounded-[2px]"
                style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
              />
              {entry.name}:{" "}
              <strong className="text-[#f3ece6] tabular-nums">{formatINR(entry.value)}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
