"use client";

import React, { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Columns,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { todayISO } from "@/lib/format";

type MemberFieldKey =
  | "name"
  | "phone"
  | "email"
  | "gender"
  | "packageName"
  | "startDate"
  | "expiryDate"
  | "totalFee"
  | "amountPaid"
  | "status"
  | "emergencyContact"
  | "kycDoc";

interface FieldDef {
  key: MemberFieldKey;
  label: string;
  required: boolean;
  aliases: string[];
}

const MEMBER_FIELDS: FieldDef[] = [
  { key: "name", label: "Full Name", required: true, aliases: ["name", "full name", "member name", "fullname"] },
  { key: "phone", label: "Phone", required: true, aliases: ["phone", "mobile", "contact", "phone number", "whatsapp"] },
  { key: "email", label: "Email", required: false, aliases: ["email", "e-mail", "mail", "email address"] },
  { key: "gender", label: "Gender", required: false, aliases: ["gender", "sex"] },
  { key: "packageName", label: "Package / Plan", required: false, aliases: ["package", "plan", "membership", "package name"] },
  { key: "startDate", label: "Start Date", required: false, aliases: ["start date", "joining date", "join date", "start"] },
  { key: "expiryDate", label: "Expiry Date", required: false, aliases: ["expiry date", "end date", "expiry", "valid till"] },
  { key: "totalFee", label: "Total Fee (₹)", required: false, aliases: ["total fee", "fee", "price", "amount", "plan fee"] },
  { key: "amountPaid", label: "Amount Paid (₹)", required: false, aliases: ["amount paid", "paid", "received", "advance"] },
  { key: "status", label: "Status", required: false, aliases: ["status", "membership status", "state"] },
  { key: "emergencyContact", label: "Emergency Contact", required: false, aliases: ["emergency contact", "emergency"] },
  { key: "kycDoc", label: "KYC Doc", required: false, aliases: ["kyc", "id proof", "aadhaar", "doc"] },
];

const STATUS_OPTIONS = ["active", "expiring_soon", "grace_period", "expired", "frozen"];
const GENDER_OPTIONS = ["Male", "Female", "Other"];

type EditableRow = { rowId: string } & Record<MemberFieldKey, string>;
type FieldErrors = Partial<Record<MemberFieldKey, string>>;

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim();
}

export function BulkMemberImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, refreshFromServer, showToast } = useGym();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<"upload" | "columns" | "review">("upload");
  const [fileName, setFileName] = useState("");
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);

  const [enabledFields, setEnabledFields] = useState<Record<MemberFieldKey, boolean>>({
    name: true,
    phone: true,
    email: true,
    gender: false,
    packageName: true,
    startDate: true,
    expiryDate: false,
    totalFee: true,
    amountPaid: true,
    status: false,
    emergencyContact: false,
    kycDoc: false,
  });

  const [mapping, setMapping] = useState<Record<MemberFieldKey, string>>({
    name: "",
    phone: "",
    email: "",
    gender: "",
    packageName: "",
    startDate: "",
    expiryDate: "",
    totalFee: "",
    amountPaid: "",
    status: "",
    emergencyContact: "",
    kycDoc: "",
  });

  const [rows, setRows] = useState<EditableRow[]>([]);
  const [filterMode, setFilterMode] = useState<"all" | "errors">("all");
  const [uploading, setUploading] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const existingPhones = useMemo(
    () => new Set(state.members.map((m) => m.phone.replace(/\D/g, "")).filter(Boolean)),
    [state.members]
  );

  const validation = useMemo(() => {
    const phoneCounts: Record<string, number> = {};
    for (const r of rows) {
      const digits = r.phone.replace(/\D/g, "");
      if (digits) phoneCounts[digits] = (phoneCounts[digits] || 0) + 1;
    }

    const rowErrors: Record<string, FieldErrors> = {};
    let validCount = 0;
    let flaggedCount = 0;

    for (const r of rows) {
      const errs: FieldErrors = {};
      if (!r.name.trim()) errs.name = "Missing full name";

      const digits = r.phone.replace(/\D/g, "");
      if (!r.phone.trim()) {
        errs.phone = "Missing phone number";
      } else if (digits.length < 7 || digits.length > 15) {
        errs.phone = "Invalid phone length";
      } else if (existingPhones.has(digits)) {
        errs.phone = "Phone already in DB";
      } else if ((phoneCounts[digits] || 0) > 1) {
        errs.phone = "Duplicate phone in file";
      }

      if (enabledFields.email && r.email.trim()) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim())) {
          errs.email = "Invalid email format";
        }
      }

      if (enabledFields.totalFee && r.totalFee.trim() !== "") {
        const num = Number(r.totalFee.replace(/[₹,\s]/g, ""));
        if (Number.isNaN(num) || num < 0) errs.totalFee = "Must be ≥ 0";
      }

      if (enabledFields.amountPaid && r.amountPaid.trim() !== "") {
        const num = Number(r.amountPaid.replace(/[₹,\s]/g, ""));
        if (Number.isNaN(num) || num < 0) errs.amountPaid = "Must be ≥ 0";
      }

      if (Object.keys(errs).length > 0) {
        rowErrors[r.rowId] = errs;
        flaggedCount += 1;
      } else {
        validCount += 1;
      }
    }

    return { rowErrors, validCount, flaggedCount };
  }, [rows, enabledFields, existingPhones]);

  const loadSheet = (wb: XLSX.WorkBook, sheetName: string) => {
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: "",
      raw: false,
    });
    const headerMatrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1 });
    const firstRow = (headerMatrix[0] || []) as unknown[];
    const detectedHeaders = firstRow
      .map((cell) => String(cell ?? "").trim())
      .filter((h) => h.length > 0);

    setSelectedSheet(sheetName);
    setHeaders(detectedHeaders);
    setRawRows(json);

    const nextMap: Record<MemberFieldKey, string> = {
      name: "",
      phone: "",
      email: "",
      gender: "",
      packageName: "",
      startDate: "",
      expiryDate: "",
      totalFee: "",
      amountPaid: "",
      status: "",
      emergencyContact: "",
      kycDoc: "",
    };
    const nextEnabled: Record<MemberFieldKey, boolean> = {
      name: true,
      phone: true,
      email: false,
      gender: false,
      packageName: false,
      startDate: false,
      expiryDate: false,
      totalFee: false,
      amountPaid: false,
      status: false,
      emergencyContact: false,
      kycDoc: false,
    };

    for (const field of MEMBER_FIELDS) {
      const match = detectedHeaders.find((h) => {
        const norm = normalizeHeader(h);
        return field.aliases.some((alias) => norm === alias || norm.includes(alias));
      });
      if (match) {
        nextMap[field.key] = match;
        nextEnabled[field.key] = true;
      } else if (field.required) {
        nextEnabled[field.key] = true;
      }
    }

    setMapping(nextMap);
    setEnabledFields(nextEnabled);
  };

  const handleFile = async (file: File) => {
    setParseError(null);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      if (!wb.SheetNames.length) {
        setParseError("This file does not contain any sheets.");
        return;
      }
      setFileName(file.name);
      setWorkbook(wb);
      setSheetNames(wb.SheetNames);
      loadSheet(wb, wb.SheetNames[0]);
      setStep("columns");
    } catch {
      setParseError("Could not read file. Upload a valid .xlsx, .xls, or .csv file.");
    }
  };

  const handleDownloadTemplate = () => {
    const today = todayISO();
    const templateRows = [
      {
        "Full Name": "Amit Kumar",
        Phone: "9876501234",
        Email: "amit@example.com",
        Gender: "Male",
        "Package Name": state.packages[0]?.name || "3 Month Plan",
        "Start Date": today,
        "Total Fee": state.packages[0]
          ? Math.round(state.packages[0].price * (1 + state.packages[0].gstPercent / 100))
          : 6000,
        "Amount Paid": 6000,
        Status: "active",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(templateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Members");
    XLSX.writeFile(wb, "members-import-template.xlsx");
  };

  const buildReviewRows = () => {
    const today = todayISO();
    const mapped: EditableRow[] = rawRows
      .filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""))
      .map((r, idx) => ({
        rowId: `mrow-${Date.now()}-${idx}`,
        name: mapping.name ? String(r[mapping.name] ?? "").trim() : "",
        phone: mapping.phone ? String(r[mapping.phone] ?? "").trim() : "",
        email: enabledFields.email && mapping.email ? String(r[mapping.email] ?? "").trim() : "",
        gender:
          enabledFields.gender && mapping.gender
            ? String(r[mapping.gender] ?? "").trim() || "Other"
            : "Other",
        packageName:
          enabledFields.packageName && mapping.packageName
            ? String(r[mapping.packageName] ?? "").trim()
            : "",
        startDate:
          enabledFields.startDate && mapping.startDate
            ? String(r[mapping.startDate] ?? "").trim() || today
            : today,
        expiryDate:
          enabledFields.expiryDate && mapping.expiryDate
            ? String(r[mapping.expiryDate] ?? "").trim()
            : "",
        totalFee:
          enabledFields.totalFee && mapping.totalFee
            ? String(r[mapping.totalFee] ?? "").trim()
            : "",
        amountPaid:
          enabledFields.amountPaid && mapping.amountPaid
            ? String(r[mapping.amountPaid] ?? "").trim()
            : "",
        status:
          enabledFields.status && mapping.status
            ? String(r[mapping.status] ?? "").trim() || "active"
            : "active",
        emergencyContact:
          enabledFields.emergencyContact && mapping.emergencyContact
            ? String(r[mapping.emergencyContact] ?? "").trim()
            : "",
        kycDoc:
          enabledFields.kycDoc && mapping.kycDoc
            ? String(r[mapping.kycDoc] ?? "").trim()
            : "",
      }));
    setRows(mapped);
    setFilterMode("all");
    setStep("review");
  };

  const updateCell = (rowId: string, key: MemberFieldKey, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, [key]: value } : r))
    );
  };

  const deleteRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleUploadValid = async () => {
    const validRows = rows.filter((r) => !validation.rowErrors[r.rowId]);
    if (validRows.length === 0) {
      showToast("Fix the flagged errors before uploading.");
      return;
    }

    setUploading(true);
    try {
      const payloadRows = validRows.map((r) => ({
        name: r.name.trim(),
        phone: r.phone.trim(),
        email: enabledFields.email ? r.email.trim() : "",
        gender: enabledFields.gender ? r.gender.trim() : "Other",
        packageName: enabledFields.packageName ? r.packageName.trim() : "",
        startDate: enabledFields.startDate ? r.startDate.trim() : todayISO(),
        expiryDate: enabledFields.expiryDate ? r.expiryDate.trim() : "",
        totalFee: enabledFields.totalFee ? r.totalFee.trim() : "",
        amountPaid: enabledFields.amountPaid ? r.amountPaid.trim() : "",
        status: enabledFields.status ? r.status.trim() : "active",
        emergencyContact: enabledFields.emergencyContact ? r.emergencyContact.trim() : "",
        kycDoc: enabledFields.kycDoc ? r.kycDoc.trim() : "",
      }));

      const res = await fetch("/api/members/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payloadRows, strict: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data?.error || "Bulk member upload failed.");
        return;
      }

      await refreshFromServer();
      showToast(`Imported ${data.importedCount} member(s) into database!`);
      resetAndClose();
    } catch {
      showToast("Network error while uploading members.");
    } finally {
      setUploading(false);
    }
  };

  const resetAndClose = () => {
    setStep("upload");
    setFileName("");
    setWorkbook(null);
    setSheetNames([]);
    setHeaders([]);
    setRawRows([]);
    setRows([]);
    setParseError(null);
    onClose();
  };

  if (!open) return null;

  const visibleRows =
    filterMode === "errors"
      ? rows.filter((r) => Boolean(validation.rowErrors[r.rowId]))
      : rows;

  const activeOptionalFields = MEMBER_FIELDS.filter(
    (f) => !f.required && enabledFields[f.key]
  );

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bulk Member Import (Excel / CSV)
              </h2>
              <p className="text-xs text-slate-500">
                Step {step === "upload" ? "1" : step === "columns" ? "2" : "3"} of 3 —{" "}
                {step === "upload"
                  ? "Upload file"
                  : step === "columns"
                  ? "Choose columns to upload & map headers"
                  : "Review, fix flagged issues inline & upload"}
              </p>
            </div>
          </div>
          <button
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === "upload" && (
            <div className="space-y-5">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleFile(f);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-14 text-center transition hover:border-emerald-500 hover:bg-emerald-50/40"
              >
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm text-emerald-600">
                  <Upload className="h-7 w-7" />
                </div>
                <div className="text-sm font-bold text-slate-900">
                  Drop your Excel or CSV file here, or click to browse
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Supports .xlsx, .xls, and .csv • Auto-detects headers &amp; validates every row
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                  }}
                />
              </div>

              {parseError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                  {parseError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="text-xs text-slate-600">
                  Download a ready-to-fill Excel template for members.
                </div>
                <button
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition"
                >
                  <Download className="h-3.5 w-3.5" /> Download Template (.xlsx)
                </button>
              </div>
            </div>
          )}

          {step === "columns" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="text-xs text-slate-700">
                  <strong className="text-slate-900">{fileName}</strong> • {rawRows.length} row(s) •{" "}
                  {headers.length} column(s)
                </div>
                {sheetNames.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-600">Sheet:</span>
                    <select
                      value={selectedSheet}
                      onChange={(e) => workbook && loadSheet(workbook, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {sheetNames.map((sn) => (
                        <option key={sn} value={sn}>
                          {sn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Columns className="h-4 w-4 text-emerald-600" />
                  Select which columns to upload &amp; map them
                </div>
                <p className="text-xs text-slate-500">
                  Full Name and Phone are required. Uncheck any optional columns you want to skip.
                </p>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left w-16">Upload?</th>
                      <th className="px-4 py-2.5 text-left">Member Field</th>
                      <th className="px-4 py-2.5 text-left">Excel Column</th>
                      <th className="px-4 py-2.5 text-left">Sample Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {MEMBER_FIELDS.map((field) => {
                      const mappedHeader = mapping[field.key];
                      const sample =
                        mappedHeader && rawRows[0]
                          ? String(rawRows[0][mappedHeader] ?? "").trim()
                          : "";
                      return (
                        <tr key={field.key} className={!enabledFields[field.key] ? "opacity-50" : ""}>
                          <td className="px-4 py-2.5">
                            <input
                              type="checkbox"
                              disabled={field.required}
                              checked={enabledFields[field.key]}
                              onChange={(e) =>
                                setEnabledFields((prev) => ({
                                  ...prev,
                                  [field.key]: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 accent-emerald-600"
                            />
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {field.label}{" "}
                            {field.required && (
                              <span className="text-[10px] font-bold uppercase text-rose-600">
                                Required
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              disabled={!enabledFields[field.key]}
                              value={mapping[field.key]}
                              onChange={(e) =>
                                setMapping((prev) => ({
                                  ...prev,
                                  [field.key]: e.target.value,
                                }))
                              }
                              className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                            >
                              <option value="">— Not mapped / blank —</option>
                              {headers.map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-500 font-mono truncate max-w-[200px]">
                            {sample || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {step === "review" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                    Total: {rows.length}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Valid: {validation.validCount}
                  </span>
                  {validation.flaggedCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5" /> Flagged: {validation.flaggedCount}
                    </span>
                  )}
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs font-semibold">
                  <button
                    onClick={() => setFilterMode("all")}
                    className={`rounded-md px-3 py-1 ${
                      filterMode === "all" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    All Rows
                  </button>
                  <button
                    onClick={() => setFilterMode("errors")}
                    className={`rounded-md px-3 py-1 ${
                      filterMode === "errors" ? "bg-rose-600 text-white" : "text-slate-600"
                    }`}
                  >
                    Flagged Only ({validation.flaggedCount})
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-2 py-2.5 text-left w-10">#</th>
                      <th className="px-2 py-2.5 text-left min-w-[150px]">Full Name *</th>
                      <th className="px-2 py-2.5 text-left min-w-[130px]">Phone *</th>
                      {activeOptionalFields.map((f) => (
                        <th key={f.key} className="px-2 py-2.5 text-left min-w-[125px]">
                          {f.label}
                        </th>
                      ))}
                      <th className="px-2 py-2.5 text-center w-12">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4 + activeOptionalFields.length}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          All flagged issues are fixed!
                        </td>
                      </tr>
                    ) : (
                      visibleRows.map((row, idx) => {
                        const errs = validation.rowErrors[row.rowId] || {};
                        const hasErr = Object.keys(errs).length > 0;
                        return (
                          <tr
                            key={row.rowId}
                            className={hasErr ? "bg-rose-50/40" : "hover:bg-slate-50/60"}
                          >
                            <td className="px-2 py-2 text-slate-400 align-top pt-3">
                              {idx + 1}
                            </td>
                            <td className="px-2 py-2 align-top">
                              <input
                                value={row.name}
                                onChange={(e) => updateCell(row.rowId, "name", e.target.value)}
                                className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                  errs.name ? "border-rose-400 bg-rose-50" : "border-slate-300 bg-white"
                                }`}
                              />
                              {errs.name && (
                                <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                  {errs.name}
                                </div>
                              )}
                            </td>
                            <td className="px-2 py-2 align-top">
                              <input
                                value={row.phone}
                                onChange={(e) => updateCell(row.rowId, "phone", e.target.value)}
                                className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                  errs.phone ? "border-rose-400 bg-rose-50" : "border-slate-300 bg-white"
                                }`}
                              />
                              {errs.phone && (
                                <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                  {errs.phone}
                                </div>
                              )}
                            </td>
                            {activeOptionalFields.map((f) => (
                              <td key={f.key} className="px-2 py-2 align-top">
                                {f.key === "gender" ? (
                                  <select
                                    value={row.gender}
                                    onChange={(e) => updateCell(row.rowId, "gender", e.target.value)}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                  >
                                    {GENDER_OPTIONS.map((g) => (
                                      <option key={g} value={g}>
                                        {g}
                                      </option>
                                    ))}
                                  </select>
                                ) : f.key === "status" ? (
                                  <select
                                    value={row.status}
                                    onChange={(e) => updateCell(row.rowId, "status", e.target.value)}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                  >
                                    {STATUS_OPTIONS.map((s) => (
                                      <option key={s} value={s}>
                                        {s}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    value={row[f.key]}
                                    onChange={(e) => updateCell(row.rowId, f.key, e.target.value)}
                                    className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                      errs[f.key] ? "border-rose-400 bg-rose-50" : "border-slate-300 bg-white"
                                    }`}
                                  />
                                )}
                                {errs[f.key] && (
                                  <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                    {errs[f.key]}
                                  </div>
                                )}
                              </td>
                            ))}
                            <td className="px-2 py-2 text-center align-top pt-2.5">
                              <button
                                onClick={() => deleteRow(row.rowId)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            {step === "columns" && (
              <button
                onClick={() => setStep("upload")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
            {step === "review" && (
              <button
                onClick={() => setStep("columns")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Edit Column Mapping
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={resetAndClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            {step === "columns" && (
              <button
                onClick={buildReviewRows}
                disabled={rawRows.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                Validate {rawRows.length} Rows <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {step === "review" && (
              <button
                onClick={handleUploadValid}
                disabled={uploading || validation.validCount === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : `Upload ${validation.validCount} Valid Members`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
