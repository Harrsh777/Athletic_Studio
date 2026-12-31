"use client";

import React, { useState } from "react";
import {
  Search,
  UserPlus,
  Snowflake,
  RefreshCw,
  ScanFace,
  CheckCircle2,
  X,
  Plus,
  FileSpreadsheet,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { formatINR, getDaysRemaining, getStatusBadge, todayISO } from "@/lib/format";
import { MembershipStatus, PaymentMode } from "@/lib/types";
import { BulkMemberImportModal } from "@/components/admin/BulkMemberImportModal";

export function MembersAndPackagesView({ subTab }: { subTab: "members" | "packages" }) {
  const { state, addMember, toggleFreezeMember, renewMember, addPackage } = useGym();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<MembershipStatus | "all">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  // Add Member state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [dob, setDob] = useState("1997-05-15");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [healthDeclaration, setHealthDeclaration] = useState("No chronic conditions; cleared for workouts.");
  const [kycDoc, setKycDoc] = useState("Aadhaar (Verified)");
  const [biometricConsent, setBiometricConsent] = useState(true);
  const [faceRegistered, setFaceRegistered] = useState(true);
  const [packageId, setPackageId] = useState(state.packages[1]?.id ?? state.packages[0]?.id ?? "");
  const [startDate, setStartDate] = useState(todayISO());
  const [initialPayment, setInitialPayment] = useState("6500");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI");
  const [reference, setReference] = useState("");

  // Add Package state
  const [pkgName, setPkgName] = useState("");
  const [pkgMonths, setPkgMonths] = useState("3");
  const [pkgPrice, setPkgPrice] = useState("6999");
  const [pkgFreeze, setPkgFreeze] = useState("15");
  const [pkgDesc, setPkgDesc] = useState("");

  const filtered = state.members.filter((m) => {
    const matchesQ =
      m.name.toLowerCase().includes(query.toLowerCase()) ||
      m.phone.includes(query) ||
      m.code.toLowerCase().includes(query.toLowerCase()) ||
      m.email.toLowerCase().includes(query.toLowerCase());
    const matchesS = statusFilter === "all" || m.status === statusFilter;
    return matchesQ && matchesS;
  });

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    addMember({
      name: name.trim(),
      email: email.trim() || `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
      phone: phone.trim(),
      gender,
      dob,
      emergencyContact: emergencyContact || "Family Contact",
      emergencyPhone: emergencyPhone || phone,
      healthDeclaration,
      kycDoc,
      biometricConsent,
      faceRegistered,
      packageId,
      startDate,
      initialPayment: Number(initialPayment) || 0,
      paymentMode,
      reference,
    });
    setShowAdd(false);
    setName("");
    setEmail("");
    setPhone("");
  };

  const handleCreatePackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) return;
    addPackage({
      name: pkgName.trim(),
      durationMonths: Number(pkgMonths) || 1,
      price: Number(pkgPrice) || 0,
      gstPercent: 18,
      description: pkgDesc || "Full access membership plan.",
      freezeLimitDays: Number(pkgFreeze) || 0,
      transferable: Number(pkgMonths) >= 4,
      includedClasses: ["Yoga", "Zumba"],
      active: true,
    });
    setPkgName("");
    setPkgDesc("");
  };

  if (subTab === "packages") {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.packages.map((pkg) => (
            <div key={pkg.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                    {pkg.durationMonths} {pkg.durationMonths === 1 ? "Month" : "Months"}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">{pkg.name}</h3>
                </div>
                <div className="text-right">
                  <div className="text-xl font-extrabold text-slate-900">{formatINR(pkg.price)}</div>
                  <div className="text-[11px] text-slate-400">+ {pkg.gstPercent}% GST</div>
                </div>
              </div>
              <p className="mt-2.5 text-xs text-slate-600">{pkg.description}</p>
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-2 text-[11px] text-slate-600">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5">
                  Freeze: {pkg.freezeLimitDays}d
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5">
                  {pkg.transferable ? "Transferable" : "Non-transferable"}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5">
                  {pkg.includedClasses.join(", ")}
                </span>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleCreatePackage}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 max-w-2xl"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">Create New Package</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Package Name (e.g., 6 Month Couple)"
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Duration (Months)"
              value={pkgMonths}
              onChange={(e) => setPkgMonths(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Base Price (₹ excl. GST)"
              value={pkgPrice}
              onChange={(e) => setPkgPrice(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              placeholder="Freeze Limit (Days)"
              value={pkgFreeze}
              onChange={(e) => setPkgFreeze(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Short description"
            value={pkgDesc}
            onChange={(e) => setPkgDesc(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-600 transition"
          >
            Add Package
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, code, phone..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as MembershipStatus | "all")}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="expiring_soon">Expiring Soon</option>
            <option value="grace_period">Grace Period</option>
            <option value="expired">Expired</option>
            <option value="frozen">Frozen</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 transition"
          >
            <FileSpreadsheet className="h-4 w-4" /> Bulk Import Excel
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition shadow-sm"
          >
            <UserPlus className="h-4 w-4" /> Onboard New Member
          </button>
        </div>
      </div>

      {/* Members Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Member</th>
                <th className="px-4 py-3 text-left">Package &amp; Expiry</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Biometrics / Docs</th>
                <th className="px-4 py-3 text-right">Dues</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    No members found. Click <strong>Onboard New Member</strong> to add your first member.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                const badge = getStatusBadge(m.status);
                const daysLeft = getDaysRemaining(m.expiryDate);
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">
                        {m.code} • {m.phone}
                      </div>
                      {m.freezeRequested && m.status !== "frozen" && (
                        <span className="mt-1 inline-block rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                          Freeze Requested ({m.freezeDays}d)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{m.packageName}</div>
                      <div className="text-xs text-slate-500">
                        Exp: {m.expiryDate} ({daysLeft >= 0 ? `${daysLeft}d left` : `${Math.abs(daysLeft)}d ago`})
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <ScanFace
                          className={`h-3.5 w-3.5 ${m.faceRegistered ? "text-emerald-600" : "text-slate-300"}`}
                        />
                        {m.faceRegistered ? "Face Registered" : "Not Registered"}
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500 mt-0.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        {m.kycDoc}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {m.balanceDue + m.lateFee > 0 ? (
                        <div>
                          <div className="font-bold text-rose-600">
                            {formatINR(m.balanceDue + m.lateFee)}
                          </div>
                          {m.lateFee > 0 && (
                            <div className="text-[10px] text-rose-500">
                              incl. {formatINR(m.lateFee)} late fee
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-600">Paid</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => toggleFreezeMember(m.id, m.freezeReason || "Admin freeze", m.freezeDays || 14)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-sky-50 hover:border-sky-300 transition"
                        >
                          <Snowflake className="h-3 w-3" />
                          {m.status === "frozen" ? "Unfreeze" : "Freeze"}
                        </button>
                        <button
                          onClick={() => {
                            const pkg = state.packages.find((p) => p.id === m.packageId) ?? state.packages[0];
                            if (!pkg) return;
                            renewMember(m.id, pkg.id, "UPI", Math.round(pkg.price * (1 + pkg.gstPercent / 100)));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-600 transition"
                        >
                          <RefreshCw className="h-3 w-3" /> Renew
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboard New Member Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleCreateMember}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Onboard New Member</h3>
                <p className="text-xs text-slate-500">
                  Creates profile, assigns package, records payment &amp; generates GST invoice.
                </p>
              </div>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Full Name *" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <input required placeholder="Phone Number *" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <input type="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <select value={gender} onChange={(e) => setGender(e.target.value as "Male" | "Female" | "Other")} className="rounded-xl border border-slate-300 px-3 py-2">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="KYC Doc (e.g., Aadhaar)" value={kycDoc} onChange={(e) => setKycDoc(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Emergency Contact Name" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <input placeholder="Emergency Phone" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            </div>

            <textarea
              rows={2}
              placeholder="Health declaration (PAR-Q)..."
              value={healthDeclaration}
              onChange={(e) => setHealthDeclaration(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <div className="flex flex-wrap gap-5 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-medium text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={biometricConsent} onChange={(e) => setBiometricConsent(e.target.checked)} />
                Written biometric consent collected
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={faceRegistered} onChange={(e) => setFaceRegistered(e.target.checked)} />
                Register face at reception camera
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-100">
              {state.packages.length === 0 ? (
                <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  No packages created yet — member will be added on a <strong>Custom Plan (1 month)</strong> using the Amount Paid below. You can create packages in the <strong>Packages</strong> tab anytime.
                </div>
              ) : (
                <select value={packageId} onChange={(e) => setPackageId(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2">
                  {state.packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatINR(Math.round(p.price * (1 + p.gstPercent / 100)))} (incl. GST)
                    </option>
                  ))}
                </select>
              )}
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <input type="number" min={0} placeholder="Amount Paid Now (₹)" value={initialPayment} onChange={(e) => setInitialPayment(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)} className="rounded-xl border border-slate-300 px-3 py-2">
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <input placeholder="Payment Reference / UTR (optional)" value={reference} onChange={(e) => setReference(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition">
                Save Member &amp; Generate Invoice
              </button>
            </div>
          </form>
        </div>
      )}

      <BulkMemberImportModal open={bulkOpen} onClose={() => setBulkOpen(false)} />
    </div>
  );
}
