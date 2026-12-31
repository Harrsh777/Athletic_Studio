"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ScanFace,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  History,
  CheckCircle2,
  AlertTriangle,
  Server,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { BiometricConfig } from "@/lib/types";

export function BiometricSettingsView() {
  const { state, refreshFromServer, showToast } = useGym();
  const [health, setHealth] = useState<{
    online: boolean;
    serviceUrl: string;
    engineMode?: string;
    enrolledCount?: number;
    modelsLoaded?: Record<string, boolean>;
    error?: string;
  } | null>(null);

  const [config, setConfig] = useState<BiometricConfig>(
    state.biometricConfig || {
      serviceUrl: "http://127.0.0.1:8010",
      apiKey: "",
      matchThreshold: 0.62,
      requireLiveness: false,
      cooldownMinutes: 15,
    }
  );
  const [saving, setSaving] = useState(false);

  const checkHealth = async () => {
    try {
      const res = await fetch("/api/biometric/health", { cache: "no-store" });
      const data = await res.json();
      setHealth(data);
    } catch {
      setHealth({ online: false, serviceUrl: config.serviceUrl, error: "API unreachable" });
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/biometric/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (res.ok) {
        await refreshFromServer();
        await checkHealth();
        showToast("Biometric bridge configuration saved.");
      }
    } finally {
      setSaving(false);
    }
  };

  const auditLogs = state.auditLogs || [];

  return (
    <div className="space-y-6">
      {/* Health + Launch */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
              health?.online ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
            }`}
          >
            <ScanFace className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Zexovo Biometric Attendance Bridge
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  health?.online
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {health?.online ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <AlertTriangle className="h-3 w-3" />
                )}
                {health?.online ? "Online" : "Offline (Fallback Active)"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Connected to <code className="font-mono">{config.serviceUrl}</code> •{" "}
              {health?.enrolledCount ?? 0} face template(s) enrolled
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Local service: <code className="font-mono">d:\Personal\gym_management\biometric-service</code> (strict auto 1 check-in + 1 check-out/day)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={checkHealth}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Test Connection
          </button>
          <Link
            href="/kiosk"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition"
          >
            Open Live Kiosk <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Config Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Server className="h-4 w-4 text-emerald-600" /> Biometric AI Service Parameters
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              FastAPI Service URL
            </label>
            <input
              type="text"
              value={config.serviceUrl}
              onChange={(e) => setConfig({ ...config, serviceUrl: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              X-Biometric-Key (Optional)
            </label>
            <input
              type="password"
              placeholder="Matches BIOMETRIC_API_KEY in .env"
              value={config.apiKey}
              onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              ArcFace Match Threshold ({config.matchThreshold})
            </label>
            <input
              type="range"
              min={0.4}
              max={0.85}
              step={0.01}
              value={config.matchThreshold}
              onChange={(e) => setConfig({ ...config, matchThreshold: Number(e.target.value) })}
              className="w-full accent-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Cooldown Minutes (Anti-Double Tap)
            </label>
            <input
              type="number"
              min={1}
              max={120}
              value={config.cooldownMinutes}
              onChange={(e) => setConfig({ ...config, cooldownMinutes: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={config.requireLiveness}
            onChange={(e) => setConfig({ ...config, requireLiveness: e.target.checked })}
            className="h-4 w-4 accent-emerald-600"
          />
          Require Liveness / Anti-Spoofing check before marking attendance
        </label>

        <div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Biometric Settings"}
          </button>
        </div>
      </form>

      {/* Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" /> Immutable Audit Log
          </h4>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
            <ShieldCheck className="h-3 w-3" /> {auditLogs.length} entries
          </span>
        </div>
        <div className="overflow-x-auto max-h-[360px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Module</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                    {new Date(a.timestamp).toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      {a.module}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{a.action}</td>
                  <td className="px-4 py-2.5 text-slate-600">{a.actor}</td>
                  <td className="px-4 py-2.5 text-slate-600 max-w-md truncate">{a.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
