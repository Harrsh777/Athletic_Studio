"use client";

import React, { useState } from "react";
import {
  Mail,
  Send,
  Settings,
  CheckCircle2,
  AlertTriangle,
  Eye,
  X,
  Sparkles,
  Users,
  Zap,
  Server,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { NotificationLog, SmtpConfig } from "@/lib/types";

const TEMPLATES = [
  {
    name: "Expiry Reminder (T-3)",
    type: "Expiry Reminder" as const,
    subject: "Your IronPulse membership expires in 3 days",
    body: "Hi there,\n\nThis is a friendly reminder that your gym membership is expiring soon. Renew online via the Customer Portal or visit the front desk to keep your streak going without interruption.\n\nSee you on the floor!",
  },
  {
    name: "Pending Dues & Late Fee Notice",
    type: "Late Fee Notice" as const,
    subject: "Action Required: Pending Membership Balance",
    body: "Hi there,\n\nOur records show an overdue balance on your account. Please clear the pending amount via UPI, Card, or Cash to avoid additional late fees and keep biometric check-in active.\n\nThank you!",
  },
  {
    name: "Festive / Holiday Notice",
    type: "Holiday Notice" as const,
    subject: "Updated Gym Hours — Upcoming Holiday",
    body: "Dear Member,\n\nPlease note our revised timings for the upcoming holiday:\n• Morning Batch: 7:00 AM – 11:00 AM\n• Evening: Closed\n\nRegular hours resume the next day. Stay strong!",
  },
  {
    name: "Win-Back Offer (15% Off)",
    type: "Win-Back Offer" as const,
    subject: "We miss you! Enjoy 15% off your comeback plan",
    body: "Hi there,\n\nIt's been a while since your last workout. Restart your fitness journey with 15% off any 3, 6, or 12-month membership plus a complimentary PT assessment.\n\nReply or visit reception to claim!",
  },
];

export function EmailInfraView() {
  const { state, sendEmailReal, toggleAutomationRule, refreshFromServer, showToast } = useGym();

  const [subTab, setSubTab] = useState<"compose" | "outbox" | "smtp" | "rules">("compose");
  const [audience, setAudience] = useState<"single" | "active" | "expiring" | "dues">("single");
  const [toEmail, setToEmail] = useState(state.members[0]?.email || "aarav@example.com");
  const [toName, setToName] = useState(state.members[0]?.name || "Aarav Mehta");
  const [subject, setSubject] = useState(TEMPLATES[0].subject);
  const [body, setBody] = useState(TEMPLATES[0].body);
  const [type, setType] = useState<NotificationLog["type"]>("Expiry Reminder");
  const [sending, setSending] = useState(false);

  const [previewEmail, setPreviewEmail] = useState<NotificationLog | null>(null);

  const [smtp, setSmtp] = useState<SmtpConfig>(
    state.smtpConfig || {
      host: "",
      port: 587,
      secure: false,
      user: "",
      password: "",
      fromName: "IronPulse Gym OS",
      fromEmail: "noreply@ironpulsegym.in",
      enabled: false,
    }
  );
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testRecipient, setTestRecipient] = useState("admin@ironpulsegym.in");

  const emailLogs = state.notifications.filter((n) => n.channel === "Email");
  const sentCount = emailLogs.filter((n) => n.status === "sent" || n.status === "delivered").length;
  const simulatedCount = emailLogs.filter((n) => n.status === "simulated").length;
  const failedCount = emailLogs.filter((n) => n.status === "failed").length;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      if (audience === "single") {
        await sendEmailReal({ to: toEmail, toName, subject, body, type });
      } else {
        const targets = state.members.filter((m) => {
          if (!m.email) return false;
          if (audience === "active") return m.status === "active";
          if (audience === "expiring") return m.status === "expiring_soon" || m.status === "grace_period";
          return m.balanceDue + m.lateFee > 0;
        });
        for (const m of targets.slice(0, 10)) {
          await sendEmailReal({
            to: m.email,
            toName: m.name,
            subject,
            body,
            type,
          });
        }
        showToast(`Dispatched ${Math.min(targets.length, 10)} email(s) to ${audience} segment.`);
      }
      setSubTab("outbox");
    } finally {
      setSending(false);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSmtp(true);
    try {
      const res = await fetch("/api/email/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(smtp),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.smtpConfig) setSmtp(data.smtpConfig);
        await refreshFromServer();
        showToast("SMTP settings saved securely on server.");
      } else {
        showToast("Failed to save SMTP settings.");
      }
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testRecipient.trim()) return;
    setSending(true);
    try {
      await sendEmailReal({
        to: testRecipient.trim(),
        toName: "SMTP Tester",
        subject: "IronPulse SMTP Health Check — Test Email",
        body: "This is a test message from your IronPulse Gym OS email sending infrastructure.\n\nIf you see this in your inbox, live Nodemailer SMTP delivery is configured correctly!",
        type: "Test Email",
      });
      setSubTab("outbox");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Status Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Delivery Mode</span>
            <Server className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${smtp.enabled && smtp.host ? "bg-emerald-500" : "bg-amber-400"}`}
            />
            <span className="text-lg font-bold text-slate-900">
              {smtp.enabled && smtp.host ? "Live SMTP" : "Outbox Sim"}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 truncate">
            {smtp.enabled && smtp.host ? `${smtp.host}:${smtp.port}` : "Safe preview mode active"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Sent / Delivered</div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">{sentCount}</div>
          <p className="mt-1 text-[11px] text-slate-500">Verified dispatches</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Simulated / Queued</div>
          <div className="mt-2 text-2xl font-bold text-amber-600">{simulatedCount}</div>
          <p className="mt-1 text-[11px] text-slate-500">HTML preview ready</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Failed</div>
          <div className="mt-2 text-2xl font-bold text-rose-600">{failedCount}</div>
          <p className="mt-1 text-[11px] text-slate-500">Retryable SMTP errors</p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "compose", label: "Compose & Broadcast", icon: Send },
          { id: "outbox", label: `Outbox & Logs (${emailLogs.length})`, icon: Mail },
          { id: "smtp", label: "SMTP Server Config", icon: Settings },
          { id: "rules", label: "Automation Triggers", icon: Zap },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setSubTab(item.id as typeof subTab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition border ${
                subTab === item.id
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Compose & Broadcast */}
      {subTab === "compose" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSend}
            className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Send Email / Broadcast</h3>
              <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                Nodemailer Backend
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: "single", label: "Single Email" },
                { id: "active", label: "All Active" },
                { id: "expiring", label: "Expiring / Grace" },
                { id: "dues", label: "Dues Pending" },
              ].map((a) => (
                <button
                  type="button"
                  key={a.id}
                  onClick={() => setAudience(a.id as typeof audience)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    audience === a.id
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>

            {audience === "single" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Recipient Email</label>
                  <input
                    type="email"
                    required
                    value={toEmail}
                    onChange={(e) => setToEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Recipient Name</label>
                  <input
                    type="text"
                    value={toName}
                    onChange={(e) => setToName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-2.5 text-xs text-sky-800 flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0" />
                Sending branded HTML email to up to 10 members matching the{" "}
                <strong className="uppercase">{audience}</strong> segment.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as NotificationLog["type"])}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Expiry Reminder">Expiry Reminder</option>
                  <option value="Payment Receipt">Payment Receipt</option>
                  <option value="Late Fee Notice">Late Fee Notice</option>
                  <option value="Holiday Notice">Holiday Notice</option>
                  <option value="Offer Broadcast">Offer Broadcast</option>
                  <option value="Win-Back Offer">Win-Back Offer</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Message Body</label>
              <textarea
                required
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sending ? "Dispatching..." : audience === "single" ? "Send Email Now" : "Send Broadcast"}
            </button>
          </form>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" /> Quick Templates
            </h4>
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => {
                  setSubject(tpl.subject);
                  setBody(tpl.body);
                  setType(tpl.type);
                }}
                className="w-full text-left rounded-xl border border-slate-200 bg-slate-50 p-3 hover:border-emerald-400 hover:bg-emerald-50/40 transition"
              >
                <div className="text-xs font-bold text-slate-900">{tpl.name}</div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">{tpl.subject}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Outbox & Logs */}
      {subTab === "outbox" && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {emailLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{log.date}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 text-xs">{log.recipient}</div>
                      <div className="text-[11px] text-slate-500">{log.recipientEmail || "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-800 max-w-xs truncate">{log.subject}</td>
                    <td className="px-4 py-3 text-[11px] font-medium text-slate-600">{log.type}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          log.status === "sent" || log.status === "delivered"
                            ? "bg-emerald-50 text-emerald-700"
                            : log.status === "simulated"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {log.status === "failed" ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setPreviewEmail(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SMTP Config */}
      {subTab === "smtp" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveSmtp}
            className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">SMTP Transport Configuration</h3>
                <p className="text-xs text-slate-500">
                  Works with Gmail App Passwords, AWS SES, Resend SMTP, Brevo, Zoho, or custom mail servers.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smtp.enabled}
                  onChange={(e) => setSmtp({ ...smtp, enabled: e.target.checked })}
                  className="h-4 w-4 accent-emerald-600 rounded"
                />
                Enable Live SMTP
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">SMTP Host</label>
                <input
                  type="text"
                  placeholder="smtp.gmail.com"
                  value={smtp.host}
                  onChange={(e) => setSmtp({ ...smtp, host: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Port</label>
                <input
                  type="number"
                  value={smtp.port}
                  onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">SMTP Username</label>
                <input
                  type="text"
                  placeholder="you@gmail.com"
                  value={smtp.user}
                  onChange={(e) => setSmtp({ ...smtp, user: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">SMTP Password / App Key</label>
                <input
                  type="password"
                  placeholder="Leave blank to keep existing"
                  value={smtp.password}
                  onChange={(e) => setSmtp({ ...smtp, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">From Name</label>
                <input
                  type="text"
                  value={smtp.fromName}
                  onChange={(e) => setSmtp({ ...smtp, fromName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">From Email</label>
                <input
                  type="email"
                  value={smtp.fromEmail}
                  onChange={(e) => setSmtp({ ...smtp, fromEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={smtp.secure}
                onChange={(e) => setSmtp({ ...smtp, secure: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
              Use SSL/TLS (check for port 465; leave unchecked for STARTTLS on 587)
            </label>

            <div>
              <button
                type="submit"
                disabled={savingSmtp}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition disabled:opacity-60"
              >
                {savingSmtp ? "Saving..." : "Save SMTP Configuration"}
              </button>
            </div>
          </form>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">Send Test Email</h4>
            <p className="text-xs text-slate-500">
              Verify delivery right away. When SMTP is disabled, messages safely log into the Outbox with full HTML preview.
            </p>
            <input
              type="email"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="you@domain.com"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <button
              onClick={handleTestEmail}
              disabled={sending}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition disabled:opacity-60"
            >
              {sending ? "Sending..." : "Send Test Email"}
            </button>
          </div>
        </div>
      )}

      {/* Automation Rules */}
      {subTab === "rules" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.automationRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 flex items-start justify-between gap-4"
            >
              <div>
                <div className="text-sm font-bold text-slate-900">{rule.label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{rule.trigger}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {rule.channels.map((ch) => (
                    <span
                      key={ch}
                      className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                    >
                      {ch}
                    </span>
                  ))}
                </div>
              </div>
              <button
                onClick={() => toggleAutomationRule(rule.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold shrink-0 transition ${
                  rule.enabled
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {rule.enabled ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* HTML Email Preview Modal */}
      {previewEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setPreviewEmail(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 truncate">{previewEmail.subject}</div>
                <div className="text-xs text-slate-500">
                  To: {previewEmail.recipient} ({previewEmail.recipientEmail || "—"}) • Status:{" "}
                  <strong className="uppercase">{previewEmail.status}</strong>
                </div>
              </div>
              <button
                onClick={() => setPreviewEmail(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto">
              {previewEmail.error && (
                <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                  SMTP Error: {previewEmail.error}
                </div>
              )}
              {previewEmail.htmlBody ? (
                <iframe
                  title="Email Preview"
                  srcDoc={previewEmail.htmlBody}
                  className="w-full h-[380px] rounded-xl border border-slate-200"
                />
              ) : (
                <div className="whitespace-pre-wrap text-sm text-slate-700 bg-slate-50 rounded-xl p-4 border border-slate-200">
                  {previewEmail.body}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
