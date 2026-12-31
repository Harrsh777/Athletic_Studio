"use client";

import React, { useState } from "react";
import {
  Mail,
  Send,
  UserCheck,
  PhoneCall,
  Megaphone,
  Trash2,
  Plus,
  CheckCircle2,
  FileSpreadsheet,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { formatINR } from "@/lib/format";
import { CallLogEntry, GymNotice, StaffMember } from "@/lib/types";
import { BulkStaffImportModal } from "@/components/admin/BulkStaffImportModal";

export function StaffAutomationGrowthView({
  subTab,
}: {
  subTab: "staff" | "automation" | "growth";
}) {
  const {
    state,
    toggleStaffAttendance,
    addStaff,
    sendNotification,
    toggleAutomationRule,
    addNotice,
    deleteNotice,
    logCallOutcome,
  } = useGym();

  // Add staff state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [stfName, setStfName] = useState("");
  const [stfRole, setStfRole] = useState<StaffMember["role"]>("Trainer");
  const [stfPhone, setStfPhone] = useState("");
  const [stfEmail, setStfEmail] = useState("");
  const [stfSalary, setStfSalary] = useState("25000");
  const [stfShift, setStfShift] = useState<StaffMember["shift"]>("Morning (6 AM - 2 PM)");

  // Email / Notification Composer
  const [channel, setChannel] = useState<"Email" | "WhatsApp" | "SMS">("Email");
  const [recipientId, setRecipientId] = useState(state.members[0]?.id ?? "");
  const [notifType, setNotifType] = useState<
    "Expiry Reminder" | "Offer Broadcast" | "Holiday Notice" | "Birthday Wish" | "Win-Back Offer"
  >("Expiry Reminder");
  const [subject, setSubject] = useState("Friendly Reminder: Renew Your IronPulse Plan");
  const [body, setBody] = useState(
    "Hi! Your membership is approaching renewal. Renew before expiry to lock in your current rate and earn bonus steam sessions."
  );

  // Notice broadcaster
  const [ntcTitle, setNtcTitle] = useState("");
  const [ntcMsg, setNtcMsg] = useState("");
  const [ntcCat, setNtcCat] = useState<GymNotice["category"]>("Offer");

  // Call log
  const [callOutcome, setCallOutcome] = useState<CallLogEntry["outcome"]>("Reached - Coming Back");
  const [callNote, setCallNote] = useState("");

  if (subTab === "staff") {
    const totalPayroll = state.staff.reduce(
      (s, st) => s + st.baseSalary + st.commissionEarned,
      0
    );

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">Total Staff</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{state.staff.length}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">Present Today</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">
              {state.staff.filter((s) => s.presentToday).length} / {state.staff.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">Monthly Payroll + Commissions</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{formatINR(totalPayroll)}</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              Staff Directory, Shifts, Attendance &amp; Payroll
            </h3>
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Bulk Import Excel
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Staff Member</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Shift</th>
                  <th className="px-4 py-3 text-right">Base Salary</th>
                  <th className="px-4 py-3 text-right">Commissions</th>
                  <th className="px-4 py-3 text-center">Today</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {state.staff.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      No staff added yet. Add a staff member below or click{" "}
                      <strong>Bulk Import Excel</strong>.
                    </td>
                  </tr>
                ) : (
                  state.staff.map((st) => (
                  <tr key={st.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{st.name}</div>
                      <div className="text-xs text-slate-400">{st.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {st.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{st.shift}</td>
                    <td className="px-4 py-3 text-right text-slate-800">
                      {st.baseSalary > 0 ? formatINR(st.baseSalary) : "Owner"}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-semibold">
                      {formatINR(st.commissionEarned)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => toggleStaffAttendance(st.id)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          st.presentToday
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        {st.presentToday ? "Present" : "Absent"}
                      </button>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!stfName.trim()) return;
            addStaff({
              name: stfName.trim(),
              role: stfRole,
              email: stfEmail || `${stfName.toLowerCase().replace(/\s+/g, ".")}@ironpulse.in`,
              phone: stfPhone || "9900009999",
              shift: stfShift,
              baseSalary: Number(stfSalary) || 0,
              status: "active",
            });
            setStfName("");
            setStfPhone("");
            setStfEmail("");
          }}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-emerald-600" /> Add Staff / Trainer
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Full Name" value={stfName} onChange={(e) => setStfName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={stfRole} onChange={(e) => setStfRole(e.target.value as StaffMember["role"])} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="Trainer">Trainer</option>
              <option value="Receptionist">Receptionist</option>
              <option value="Manager">Manager</option>
              <option value="Accountant">Accountant</option>
              <option value="Physiotherapist">Physiotherapist</option>
            </select>
            <select value={stfShift} onChange={(e) => setStfShift(e.target.value as StaffMember["shift"])} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="Morning (6 AM - 2 PM)">Morning (6 AM - 2 PM)</option>
              <option value="Evening (2 PM - 10 PM)">Evening (2 PM - 10 PM)</option>
              <option value="Full Day (9 AM - 6 PM)">Full Day (9 AM - 6 PM)</option>
            </select>
            <input placeholder="Email" value={stfEmail} onChange={(e) => setStfEmail(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Phone" value={stfPhone} onChange={(e) => setStfPhone(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="number" placeholder="Base Salary (₹)" value={stfSalary} onChange={(e) => setStfSalary(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 transition">
            Add Staff Member
          </button>
        </form>

        <BulkStaffImportModal open={bulkOpen} onClose={() => setBulkOpen(false)} />
      </div>
    );
  }

  if (subTab === "growth") {
    const absentMembers = state.members.filter((m) => m.daysAbsent >= 7 && m.status !== "expired");
    const expiredMembers = state.members.filter((m) => m.status === "expired" || m.status === "grace_period");

    return (
      <div className="space-y-6">
        {/* 7-10 Day Absence Call List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 mb-3">
            <PhoneCall className="h-4 w-4 text-amber-600" />
            <h3 className="text-base font-bold text-slate-900">
              Churn Prevention — Absent 7+ Days Call List ({absentMembers.length})
            </h3>
          </div>
          {absentMembers.length === 0 ? (
            <p className="text-sm text-slate-500">Great retention — no active members absent 7+ days.</p>
          ) : (
            <div className="space-y-3">
              {absentMembers.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {m.name} <span className="text-xs font-normal text-slate-500">({m.phone})</span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Absent <span className="font-bold text-amber-700">{m.daysAbsent} days</span> • Last visit: {m.lastCheckIn ?? "N/A"} • {m.packageName}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={callOutcome}
                      onChange={(e) => setCallOutcome(e.target.value as CallLogEntry["outcome"])}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="Reached - Coming Back">Reached - Coming Back</option>
                      <option value="Travelling / Busy">Travelling / Busy</option>
                      <option value="Freeze Requested">Freeze Requested</option>
                      <option value="Injury / Health">Injury / Health</option>
                      <option value="No Answer">No Answer</option>
                      <option value="Callback Scheduled">Callback Scheduled</option>
                    </select>
                    <input
                      placeholder="Short note"
                      value={callNote}
                      onChange={(e) => setCallNote(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => {
                        logCallOutcome({
                          memberId: m.id,
                          memberName: m.name,
                          outcome: callOutcome,
                          note: callNote || "Follow-up completed.",
                          staffName: "Vikram Rathore",
                        });
                        setCallNote("");
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                    >
                      Log Call
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Expired Win-Back */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-base font-bold text-slate-900 mb-3">
            Win-Back Targets (Expired / Grace Period)
          </h3>
          <div className="space-y-2.5">
            {expiredMembers.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
              >
                <div>
                  <div className="font-semibold text-slate-900">{m.name}</div>
                  <div className="text-xs text-slate-500">
                    {m.email} • Expired: {m.expiryDate}
                  </div>
                </div>
                <button
                  onClick={() =>
                    sendNotification({
                      channel: "WhatsApp",
                      recipient: m.name,
                      recipientEmail: m.email,
                      type: "Win-Back Offer",
                      subject: "We miss you at IronPulse — 15% Off Comeback Offer!",
                      body: `Hi ${m.name}, come back this week and get 15% off your renewal + 1 free PT session.`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Send className="h-3.5 w-3.5" /> Send Win-Back Offer
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Call History */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Call Logs</h3>
          <div className="space-y-2 text-xs">
            {state.callLogs.map((cl) => (
              <div key={cl.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 p-3 border border-slate-100">
                <div>
                  <span className="font-semibold text-slate-900">{cl.memberName}</span>{" "}
                  <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold">
                    {cl.outcome}
                  </span>
                  <div className="text-slate-500 mt-0.5">{cl.note}</div>
                </div>
                <div className="text-slate-400">
                  {cl.date} • {cl.staffName}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Email / Automation Infra View
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Email / WhatsApp / SMS Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const target = state.members.find((m) => m.id === recipientId);
            sendNotification({
              channel,
              recipient: target?.name ?? "All Active Members",
              recipientEmail: target?.email,
              type: notifType,
              subject,
              body,
            });
          }}
          className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Email / WhatsApp / SMS Sending Infra
              </h3>
              <p className="text-xs text-slate-500">
                Phase 1 dummy dispatcher &amp; log (plugs into Resend/SES &amp; WhatsApp API in Phase 2).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <select value={channel} onChange={(e) => setChannel(e.target.value as "Email" | "WhatsApp" | "SMS")} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="Email">Email</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="SMS">SMS</option>
            </select>
            <select value={notifType} onChange={(e) => setNotifType(e.target.value as typeof notifType)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="Expiry Reminder">Expiry Reminder</option>
              <option value="Offer Broadcast">Offer Broadcast</option>
              <option value="Holiday Notice">Holiday Notice</option>
              <option value="Birthday Wish">Birthday Wish</option>
              <option value="Win-Back Offer">Win-Back Offer</option>
            </select>
          </div>

          <select value={recipientId} onChange={(e) => setRecipientId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="all">All Active Members</option>
            {state.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.email})
              </option>
            ))}
          </select>

          <input
            required
            placeholder="Subject line"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <textarea
            rows={3}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition"
          >
            <Send className="h-4 w-4" /> Send {channel} &amp; Log Delivery
          </button>
        </form>

        {/* Reminder Engine Rules */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900">Automated Reminder Rules</h3>
          <p className="text-xs text-slate-500">Toggle daily triggers for T-7, T-3, T-1, T-0, overdue, birthdays &amp; absence lists.</p>
          <div className="space-y-2.5 pt-1">
            {state.automationRules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{rule.label}</div>
                  <div className="text-xs text-slate-500">
                    {rule.trigger} • {rule.channels.join(" / ")}
                  </div>
                </div>
                <button
                  onClick={() => toggleAutomationRule(rule.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border transition ${
                    rule.enabled
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {rule.enabled ? "Enabled" : "Paused"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Publish Notice to Customer Portal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ntcTitle.trim() || !ntcMsg.trim()) return;
            addNotice({ title: ntcTitle.trim(), message: ntcMsg.trim(), category: ntcCat });
            setNtcTitle("");
            setNtcMsg("");
          }}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Megaphone className="h-4 w-4 text-emerald-600" /> Publish Notice to Customer Portal
          </div>
          <input required placeholder="Title (e.g., Diwali Timings)" value={ntcTitle} onChange={(e) => setNtcTitle(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <select value={ntcCat} onChange={(e) => setNtcCat(e.target.value as GymNotice["category"])} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="Holiday">Holiday</option>
            <option value="Offer">Offer</option>
            <option value="Update">Update</option>
            <option value="Maintenance">Maintenance</option>
          </select>
          <textarea rows={2} required placeholder="Message shown in Customer Portal..." value={ntcMsg} onChange={(e) => setNtcMsg(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
            Publish Live Notice
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">Active Customer Portal Notices</h3>
          {state.notices.map((n) => (
            <div key={n.id} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 border border-slate-100 p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {n.category}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
              </div>
              <button onClick={() => deleteNotice(n.id)} className="text-slate-400 hover:text-rose-600 p-1">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Delivery Log */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">Message &amp; Email Delivery Log</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Channel</th>
                <th className="px-4 py-3 text-left">Recipient</th>
                <th className="px-4 py-3 text-left">Subject</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {state.notifications.map((n) => (
                <tr key={n.id}>
                  <td className="px-4 py-3 text-slate-500">{n.date}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{n.channel}</td>
                  <td className="px-4 py-3 text-slate-700">{n.recipient}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{n.subject}</div>
                    <div className="text-xs text-slate-400 truncate max-w-md">{n.body}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> {n.status}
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
