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
import { StaffMember } from "@/lib/types";
import { useGym } from "@/lib/store";

type StaffFieldKey = "name" | "email" | "phone" | "role" | "shift" | "baseSalary" | "status";

interface FieldDef {
  key: StaffFieldKey;
  label: string;
  required: boolean;
  aliases: string[];
}

const STAFF_FIELDS: FieldDef[] = [
  { key: "name", label: "Full Name", required: true, aliases: ["name", "full name", "staff name", "employee name", "fullname"] },
  { key: "email", label: "Email", required: true, aliases: ["email", "email address", "e-mail", "mail"] },
  { key: "phone", label: "Phone", required: false, aliases: ["phone", "mobile", "contact", "phone number", "mobile number", "whatsapp"] },
  { key: "role", label: "Role", required: false, aliases: ["role", "designation", "position", "job title"] },
  { key: "shift", label: "Shift", required: false, aliases: ["shift", "timing", "work shift", "schedule"] },
  { key: "baseSalary", label: "Base Salary (₹)", required: false, aliases: ["salary", "base salary", "basesalary", "pay", "monthly salary", "ctc"] },
  { key: "status", label: "Status", required: false, aliases: ["status", "state", "active"] },
];

const ROLE_OPTIONS: StaffMember["role"][] = [
  "Trainer",
  "Receptionist",
  "Manager",
  "Accountant",
  "Physiotherapist",
  "Owner",
];

const SHIFT_OPTIONS: StaffMember["shift"][] = [
  "Morning (6 AM - 2 PM)",
  "Evening (2 PM - 10 PM)",
  "Full Day (9 AM - 6 PM)",
];

interface EditableRow {
  rowId: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  shift: string;
  baseSalary: string;
  status: string;
}

type FieldErrors = Partial<Record<StaffFieldKey, string>>;

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim();
}

export function BulkStaffImportModal({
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

  // Which columns the user chose to upload + header mapping
  const [enabledFields, setEnabledFields] = useState<Record<StaffFieldKey, boolean>>({
    name: true,
    email: true,
    phone: true,
    role: true,
    shift: true,
    baseSalary: true,
    status: false,
  });
  const [mapping, setMapping] = useState<Record<StaffFieldKey, string>>({
    name: "",
    email: "",
    phone: "",
    role: "",
    shift: "",
    baseSalary: "",
    status: "",
  });

  const [rows, setRows] = useState<EditableRow[]>([]);
  const [filterMode, setFilterMode] = useState<"all" | "errors">("all");
  const [uploading, setUploading] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const existingEmails = useMemo(
    () => new Set(state.staff.map((s) => s.email.trim().toLowerCase())),
    [state.staff]
  );

  // Live validation across every row
  const validation = useMemo(() => {
    const emailCounts: Record<string, number> = {};
    for (const r of rows) {
      const em = r.email.trim().toLowerCase();
      if (em) emailCounts[em] = (emailCounts[em] || 0) + 1;
    }

    const rowErrors: Record<string, FieldErrors> = {};
    let validCount = 0;
    let flaggedCount = 0;

    for (const r of rows) {
      const errs: FieldErrors = {};
      if (!r.name.trim()) {
        errs.name = "Missing full name";
      }

      const em = r.email.trim().toLowerCase();
      if (!em) {
        errs.email = "Missing email";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        errs.email = "Invalid email format";
      } else if (existingEmails.has(em)) {
        errs.email = "Email already exists in DB";
      } else if ((emailCounts[em] || 0) > 1) {
        errs.email = "Duplicate email in file";
      }

      if (enabledFields.phone) {
        const digits = r.phone.replace(/\D/g, "");
        if (!r.phone.trim()) {
          errs.phone = "Missing phone number";
        } else if (digits.length < 7 || digits.length > 15) {
          errs.phone = "Invalid phone length";
        }
      }

      if (enabledFields.role) {
        const matchedRole = ROLE_OPTIONS.find(
          (opt) => opt.toLowerCase() === r.role.trim().toLowerCase()
        );
        if (!r.role.trim()) {
          errs.role = "Missing role";
        } else if (!matchedRole) {
          errs.role = `Unknown role (choose valid)`;
        }
      }

      if (enabledFields.shift) {
        const matchedShift = SHIFT_OPTIONS.find(
          (opt) => opt.toLowerCase() === r.shift.trim().toLowerCase()
        );
        if (!r.shift.trim()) {
          errs.shift = "Missing shift";
        } else if (!matchedShift) {
          errs.shift = "Unknown shift (choose valid)";
        }
      }

      if (enabledFields.baseSalary) {
        const rawSal = r.baseSalary.trim();
        const num = Number(rawSal.replace(/[₹,\s]/g, ""));
        if (rawSal === "") {
          errs.baseSalary = "Missing salary";
        } else if (Number.isNaN(num) || num < 0) {
          errs.baseSalary = "Must be a valid number ≥ 0";
        }
      }

      if (Object.keys(errs).length > 0) {
        rowErrors[r.rowId] = errs;
        flaggedCount += 1;
      } else {
        validCount += 1;
      }
    }

    return { rowErrors, validCount, flaggedCount };
  }, [rows, enabledFields, existingEmails]);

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

    // Auto-map headers
    const nextMap: Record<StaffFieldKey, string> = {
      name: "",
      email: "",
      phone: "",
      role: "",
      shift: "",
      baseSalary: "",
      status: "",
    };
    const nextEnabled: Record<StaffFieldKey, boolean> = {
      name: true,
      email: true,
      phone: false,
      role: false,
      shift: false,
      baseSalary: false,
      status: false,
    };

    for (const field of STAFF_FIELDS) {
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
      setParseError("Could not read file. Please upload a valid .xlsx, .xls, or .csv file.");
    }
  };

  const handleDownloadTemplate = () => {
    const templateRows = [
      {
        "Full Name": "Rahul Sharma",
        Email: "rahul@yourgym.com",
        Phone: "9876543210",
        Role: "Trainer",
        Shift: "Morning (6 AM - 2 PM)",
        "Base Salary": 25000,
        Status: "active",
      },
      {
        "Full Name": "Priya Verma",
        Email: "priya@yourgym.com",
        Phone: "9876543211",
        Role: "Receptionist",
        Shift: "Evening (2 PM - 10 PM)",
        "Base Salary": 18000,
        Status: "active",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(templateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Staff");
    XLSX.writeFile(wb, "staff-import-template.xlsx");
  };

  const buildReviewRows = () => {
    const mapped: EditableRow[] = rawRows
      .filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""))
      .map((r, idx) => ({
        rowId: `row-${Date.now()}-${idx}`,
        name: mapping.name ? String(r[mapping.name] ?? "").trim() : "",
        email: mapping.email ? String(r[mapping.email] ?? "").trim() : "",
        phone: enabledFields.phone && mapping.phone ? String(r[mapping.phone] ?? "").trim() : "",
        role:
          enabledFields.role && mapping.role
            ? String(r[mapping.role] ?? "").trim()
            : enabledFields.role
            ? ""
            : "Trainer",
        shift:
          enabledFields.shift && mapping.shift
            ? String(r[mapping.shift] ?? "").trim()
            : enabledFields.shift
            ? ""
            : "Morning (6 AM - 2 PM)",
        baseSalary:
          enabledFields.baseSalary && mapping.baseSalary
            ? String(r[mapping.baseSalary] ?? "").trim()
            : enabledFields.baseSalary
            ? ""
            : "0",
        status:
          enabledFields.status && mapping.status
            ? String(r[mapping.status] ?? "").trim() || "active"
            : "active",
      }));
    setRows(mapped);
    setFilterMode("all");
    setStep("review");
  };

  const updateCell = (rowId: string, key: StaffFieldKey, value: string) => {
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
        email: r.email.trim(),
        phone: enabledFields.phone ? r.phone.trim() : "",
        role: enabledFields.role ? r.role.trim() : "Trainer",
        shift: enabledFields.shift ? r.shift.trim() : "Morning (6 AM - 2 PM)",
        baseSalary: enabledFields.baseSalary
          ? Number(r.baseSalary.replace(/[₹,\s]/g, "")) || 0
          : 0,
        status: enabledFields.status ? r.status.trim() : "active",
      }));

      const res = await fetch("/api/staff/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payloadRows, strict: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data?.error || "Bulk upload failed.");
        return;
      }

      await refreshFromServer();
      showToast(`Imported ${data.importedCount} staff member(s) into database!`);
      resetAndClose();
    } catch {
      showToast("Network error while uploading staff.");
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
                Bulk Staff Import (Excel / CSV)
              </h2>
              <p className="text-xs text-slate-500">
                Step {step === "upload" ? "1" : step === "columns" ? "2" : "3"} of 3 —{" "}
                {step === "upload"
                  ? "Upload file"
                  : step === "columns"
                  ? "Select & map columns to upload"
                  : "Review, fix flagged issues inline & upload"}
              </p>
            </div>
          </div>
          <button
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close bulk import modal"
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
                  Supports .xlsx, .xls, and .csv • Automatic header detection &amp; row validation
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
                  Need a clean starting file? Download our ready-to-fill Excel template.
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
                  <strong className="text-slate-900">{fileName}</strong> • {rawRows.length} row(s) detected •{" "}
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

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Columns className="h-4 w-4 text-emerald-600" />
                  Select which columns to upload &amp; map them to Excel headers
                </div>
                <p className="text-xs text-slate-500">
                  Uncheck any optional columns you do not want to import. Required fields (Name &amp; Email) are always validated.
                </p>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left w-16">Upload?</th>
                      <th className="px-4 py-2.5 text-left">Staff Field</th>
                      <th className="px-4 py-2.5 text-left">Excel Column</th>
                      <th className="px-4 py-2.5 text-left">Sample Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {STAFF_FIELDS.map((field) => {
                      const mappedHeader = mapping[field.key];
                      const sample =
                        mappedHeader && rawRows[0]
                          ? String(rawRows[0][mappedHeader] ?? "").trim()
                          : "";
                      return (
                        <tr key={field.key} className={!enabledFields[field.key] ? "opacity-50" : ""}>
                          <td className="px-4 py-3">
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
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {field.label}{" "}
                            {field.required && (
                              <span className="text-[10px] font-bold uppercase text-rose-600">
                                Required
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={!enabledFields[field.key]}
                              value={mapping[field.key]}
                              onChange={(e) =>
                                setMapping((prev) => ({
                                  ...prev,
                                  [field.key]: e.target.value,
                                }))
                              }
                              className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                            >
                              <option value="">— Not mapped / blank —</option>
                              {headers.map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 font-mono truncate max-w-[200px]">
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
              {/* Summary Bar */}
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

              {validation.flaggedCount > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                  Edit the highlighted cells directly below to fix missing/invalid values. You can also delete rows or upload only the{" "}
                  <strong>{validation.validCount} valid row(s)</strong>.
                </div>
              )}

              {/* Editable Review Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-2 py-2.5 text-left w-10">#</th>
                      <th className="px-2 py-2.5 text-left min-w-[160px]">Full Name *</th>
                      <th className="px-2 py-2.5 text-left min-w-[190px]">Email *</th>
                      {enabledFields.phone && (
                        <th className="px-2 py-2.5 text-left min-w-[130px]">Phone</th>
                      )}
                      {enabledFields.role && (
                        <th className="px-2 py-2.5 text-left min-w-[140px]">Role</th>
                      )}
                      {enabledFields.shift && (
                        <th className="px-2 py-2.5 text-left min-w-[175px]">Shift</th>
                      )}
                      {enabledFields.baseSalary && (
                        <th className="px-2 py-2.5 text-left min-w-[110px]">Salary (₹)</th>
                      )}
                      {enabledFields.status && (
                        <th className="px-2 py-2.5 text-left min-w-[100px]">Status</th>
                      )}
                      <th className="px-2 py-2.5 text-center w-12">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          {filterMode === "errors"
                            ? "All flagged issues are fixed! Ready to upload."
                            : "No rows to display."}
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
                                placeholder="Required"
                                className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                  errs.name
                                    ? "border-rose-400 bg-rose-50 focus:border-rose-600"
                                    : "border-slate-300 bg-white"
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
                                value={row.email}
                                onChange={(e) => updateCell(row.rowId, "email", e.target.value)}
                                placeholder="name@domain.com"
                                className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                  errs.email
                                    ? "border-rose-400 bg-rose-50 focus:border-rose-600"
                                    : "border-slate-300 bg-white"
                                }`}
                              />
                              {errs.email && (
                                <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                  {errs.email}
                                </div>
                              )}
                            </td>
                            {enabledFields.phone && (
                              <td className="px-2 py-2 align-top">
                                <input
                                  value={row.phone}
                                  onChange={(e) => updateCell(row.rowId, "phone", e.target.value)}
                                  placeholder="9876543210"
                                  className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                    errs.phone
                                      ? "border-rose-400 bg-rose-50"
                                      : "border-slate-300 bg-white"
                                  }`}
                                />
                                {errs.phone && (
                                  <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                    {errs.phone}
                                  </div>
                                )}
                              </td>
                            )}
                            {enabledFields.role && (
                              <td className="px-2 py-2 align-top">
                                <select
                                  value={
                                    ROLE_OPTIONS.find(
                                      (o) => o.toLowerCase() === row.role.trim().toLowerCase()
                                    ) || ""
                                  }
                                  onChange={(e) => updateCell(row.rowId, "role", e.target.value)}
                                  className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                    errs.role
                                      ? "border-rose-400 bg-rose-50"
                                      : "border-slate-300 bg-white"
                                  }`}
                                >
                                  <option value="">Select role...</option>
                                  {ROLE_OPTIONS.map((r) => (
                                    <option key={r} value={r}>
                                      {r}
                                    </option>
                                  ))}
                                </select>
                                {errs.role && (
                                  <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                    {row.role ? `Invalid: "${row.role}"` : errs.role}
                                  </div>
                                )}
                              </td>
                            )}
                            {enabledFields.shift && (
                              <td className="px-2 py-2 align-top">
                                <select
                                  value={
                                    SHIFT_OPTIONS.find(
                                      (o) => o.toLowerCase() === row.shift.trim().toLowerCase()
                                    ) || ""
                                  }
                                  onChange={(e) => updateCell(row.rowId, "shift", e.target.value)}
                                  className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                    errs.shift
                                      ? "border-rose-400 bg-rose-50"
                                      : "border-slate-300 bg-white"
                                  }`}
                                >
                                  <option value="">Select shift...</option>
                                  {SHIFT_OPTIONS.map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                                {errs.shift && (
                                  <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                    {row.shift ? `Invalid: "${row.shift}"` : errs.shift}
                                  </div>
                                )}
                              </td>
                            )}
                            {enabledFields.baseSalary && (
                              <td className="px-2 py-2 align-top">
                                <input
                                  value={row.baseSalary}
                                  onChange={(e) =>
                                    updateCell(row.rowId, "baseSalary", e.target.value)
                                  }
                                  placeholder="25000"
                                  className={`w-full rounded-lg border px-2 py-1.5 text-xs ${
                                    errs.baseSalary
                                      ? "border-rose-400 bg-rose-50"
                                      : "border-slate-300 bg-white"
                                  }`}
                                />
                                {errs.baseSalary && (
                                  <div className="mt-0.5 text-[10px] font-medium text-rose-600">
                                    {errs.baseSalary}
                                  </div>
                                )}
                              </td>
                            )}
                            {enabledFields.status && (
                              <td className="px-2 py-2 align-top">
                                <select
                                  value={
                                    row.status.toLowerCase().includes("leave")
                                      ? "on_leave"
                                      : "active"
                                  }
                                  onChange={(e) => updateCell(row.rowId, "status", e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                >
                                  <option value="active">active</option>
                                  <option value="on_leave">on_leave</option>
                                </select>
                              </td>
                            )}
                            <td className="px-2 py-2 text-center align-top pt-2.5">
                              <button
                                onClick={() => deleteRow(row.rowId)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Remove row"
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
                {uploading
                  ? "Uploading..."
                  : `Upload ${validation.validCount} Valid Staff`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
