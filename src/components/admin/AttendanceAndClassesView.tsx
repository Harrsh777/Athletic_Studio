"use client";

import React, { useState } from "react";
import {
  ScanFace,
  AlertTriangle,
  CheckCircle2,
  CalendarCheck,
  Clock,
  Users,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { getStatusBadge } from "@/lib/format";

export function AttendanceAndClassesView({
  subTab,
}: {
  subTab: "attendance" | "classes";
}) {
  const { state, checkInMember, resolveAlert } = useGym();
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const activeMemberId = selectedMemberId || state.members[0]?.id || "";

  if (subTab === "classes") {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-base font-bold text-slate-900 mb-3">
            Group Classes (Zumba, Yoga &amp; CrossFit)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.classes.map((c) => {
              const bookedNames = c.bookedMemberIds
                .map((id) => state.members.find((m) => m.id === id)?.name ?? id)
                .join(", ");
              const waitNames = c.waitlistMemberIds
                .map((id) => state.members.find((m) => m.id === id)?.name ?? id)
                .join(", ");
              const isFull = c.bookedMemberIds.length >= c.capacity;

              return (
                <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {c.name}
                      </span>
                      <h4 className="mt-2 text-base font-bold text-slate-900">{c.title}</h4>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {c.day} • {c.time}
                        </span>
                        <span>{c.studio}</span>
                        <span>{c.instructor}</span>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                        isFull
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {c.bookedMemberIds.length} / {c.capacity}
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                    <div className="text-slate-600">
                      <span className="font-semibold text-slate-800">Booked:</span>{" "}
                      {bookedNames || "None yet"}
                    </div>
                    <div className="text-amber-700">
                      <span className="font-semibold">Waitlist:</span>{" "}
                      {waitNames || "Empty"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-900 mb-3">
            1-on-1 Recovery &amp; Training Slots
          </h3>
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Service</th>
                    <th className="px-4 py-3 text-left">Specialist / Room</th>
                    <th className="px-4 py-3 text-left">Date &amp; Time</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Member</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {state.serviceSlots.map((slot) => (
                    <tr key={slot.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{slot.service}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {slot.specialist} • {slot.room}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {slot.date} at {slot.time} ({slot.durationMin}m)
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                            slot.status === "booked"
                              ? "bg-sky-50 text-sky-700 border-sky-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {slot.status === "booked" ? "Booked" : "Available"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{slot.bookedByName ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const openAlerts = state.alerts.filter((a) => !a.resolved);

  return (
    <div className="space-y-6">
      {/* Face Check-In Simulator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shrink-0">
              <ScanFace className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Entrance Camera Check-In Simulator
              </h3>
              <p className="text-xs text-slate-500">
                Test active vs expired/grace-period face scans. Alerts appear instantly below and sync attendance to Customer Portal.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeMemberId}
              disabled={state.members.length === 0}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm min-w-[210px] disabled:bg-slate-100"
            >
              {state.members.length === 0 ? (
                <option value="">No members yet</option>
              ) : (
                state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({getStatusBadge(m.status).label})
                  </option>
                ))
              )}
            </select>
            <button
              disabled={!activeMemberId}
              onClick={() => activeMemberId && checkInMember(activeMemberId, "Face Check-In", false)}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition disabled:opacity-50"
            >
              Simulate Face Scan
            </button>
            <button
              disabled={!activeMemberId}
              onClick={() => activeMemberId && checkInMember(activeMemberId, "Manual Desk", true)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
            >
              Manual Override
            </button>
          </div>
        </div>
      </div>

      {/* Active Alerts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            <h3 className="text-sm font-bold text-slate-900">
              Reception Alerts ({openAlerts.length} Open)
            </h3>
          </div>
        </div>

        {openAlerts.length === 0 ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> All entrance alerts cleared!
          </div>
        ) : (
          <div className="space-y-2.5">
            {openAlerts.map((a) => (
              <div
                key={a.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  a.severity === "red"
                    ? "bg-rose-50/70 border-rose-200"
                    : "bg-amber-50/70 border-amber-200"
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {a.memberName}{" "}
                    <span className="text-xs font-normal text-slate-500">• {a.time}</span>
                  </div>
                  <div className="text-xs text-slate-700 mt-0.5">{a.reason}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => resolveAlert(a.id, "Allowed once after verbal promise")}
                    className="rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Allow Once
                  </button>
                  <button
                    onClick={() => resolveAlert(a.id, "Spoken & marked resolved")}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Attendance Log */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">Recent Check-In Log</h3>
          </div>
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <Users className="h-3.5 w-3.5" /> {state.attendance.length} records
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Member</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Time</th>
                <th className="px-4 py-3 text-left">Method</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {state.attendance.map((att) => (
                <tr key={att.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{att.memberName}</td>
                  <td className="px-4 py-3 text-slate-500">{att.date}</td>
                  <td className="px-4 py-3 text-slate-500">{att.time}</td>
                  <td className="px-4 py-3 text-slate-600">{att.method}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        att.status === "allowed"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : att.status === "alert_override"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {att.status === "allowed"
                        ? "Allowed"
                        : att.status === "alert_override"
                        ? "Override"
                        : "Alert / Held"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
