import { NextResponse } from "next/server";
import { appendAudit, readDbAsync, writeDbAsync } from "@/lib/server/db";
import { StaffMember } from "@/lib/types";

const ALLOWED_ROLES: StaffMember["role"][] = [
  "Owner",
  "Manager",
  "Receptionist",
  "Accountant",
  "Trainer",
  "Physiotherapist",
];

const ALLOWED_SHIFTS: StaffMember["shift"][] = [
  "Morning (6 AM - 2 PM)",
  "Evening (2 PM - 10 PM)",
  "Full Day (9 AM - 6 PM)",
];

interface BulkStaffInput {
  name?: string;
  role?: string;
  email?: string;
  phone?: string;
  shift?: string;
  baseSalary?: number | string;
  status?: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rows = Array.isArray(body.rows) ? (body.rows as BulkStaffInput[]) : [];

    if (rows.length === 0) {
      return NextResponse.json({ error: "No staff rows provided." }, { status: 400 });
    }

    const { db } = await readDbAsync();
    const existingEmails = new Set(db.staff.map((s) => s.email.trim().toLowerCase()));
    const seenInBatch = new Set<string>();

    const errors: { index: number; message: string }[] = [];
    const newStaff: StaffMember[] = [];

    rows.forEach((raw, index) => {
      const name = String(raw.name || "").trim();
      const email = String(raw.email || "").trim().toLowerCase();
      const phone = String(raw.phone || "").trim();
      const roleInput = String(raw.role || "Trainer").trim();
      const shiftInput = String(raw.shift || "Morning (6 AM - 2 PM)").trim();
      const salary = Number(raw.baseSalary ?? 0);
      const statusInput = String(raw.status || "active").trim().toLowerCase();

      if (!name) {
        errors.push({ index, message: "Name is required" });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({ index, message: "Valid email is required" });
        return;
      }
      if (existingEmails.has(email)) {
        errors.push({ index, message: `Email ${email} already exists in DB` });
        return;
      }
      if (seenInBatch.has(email)) {
        errors.push({ index, message: `Duplicate email ${email} in upload` });
        return;
      }
      if (Number.isNaN(salary) || salary < 0) {
        errors.push({ index, message: "Base salary must be a non-negative number" });
        return;
      }

      const role =
        ALLOWED_ROLES.find((r) => r.toLowerCase() === roleInput.toLowerCase()) || "Trainer";
      const shift =
        ALLOWED_SHIFTS.find((s) => s.toLowerCase() === shiftInput.toLowerCase()) ||
        "Morning (6 AM - 2 PM)";
      const status: StaffMember["status"] =
        statusInput === "on_leave" || statusInput === "on leave" ? "on_leave" : "active";

      seenInBatch.add(email);
      newStaff.push({
        id: `stf-${Date.now()}-${index}-${Math.floor(Math.random() * 1000)}`,
        name,
        role,
        email,
        phone,
        shift,
        baseSalary: Math.round(salary),
        commissionEarned: 0,
        attendancePercent: 0,
        presentToday: false,
        status,
      });
    });

    if (errors.length > 0 && body.strict !== false) {
      return NextResponse.json(
        {
          ok: false,
          error: `${errors.length} row(s) failed server validation.`,
          errors,
        },
        { status: 422 }
      );
    }

    if (newStaff.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid staff rows to import.", errors },
        { status: 400 }
      );
    }

    db.staff = [...newStaff, ...db.staff];
    appendAudit(
      db,
      "Admin",
      "Bulk Staff Import",
      "Staff",
      `Imported ${newStaff.length} staff member(s) via Excel upload.`
    );
    const dbStatus = await writeDbAsync(db);

    return NextResponse.json({
      ok: true,
      importedCount: newStaff.length,
      staff: newStaff,
      errors,
      dbStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Bulk import failed." },
      { status: 500 }
    );
  }
}
