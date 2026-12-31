import { NextResponse } from "next/server";
import { appendAudit, readDbAsync, writeDbAsync } from "@/lib/server/db";
import { Member, MembershipStatus } from "@/lib/types";
import { addMonthsISO, todayISO } from "@/lib/format";

const ALLOWED_STATUSES: MembershipStatus[] = [
  "active",
  "expiring_soon",
  "grace_period",
  "expired",
  "frozen",
];

interface BulkMemberInput {
  name?: string;
  phone?: string;
  email?: string;
  gender?: string;
  packageName?: string;
  startDate?: string;
  expiryDate?: string;
  totalFee?: number | string;
  amountPaid?: number | string;
  status?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  kycDoc?: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rows = Array.isArray(body.rows) ? (body.rows as BulkMemberInput[]) : [];

    if (rows.length === 0) {
      return NextResponse.json({ error: "No member rows provided." }, { status: 400 });
    }

    const { db } = await readDbAsync();
    const existingPhones = new Set(db.members.map((m) => m.phone.replace(/\D/g, "")).filter(Boolean));
    const seenPhones = new Set<string>();

    const errors: { index: number; message: string }[] = [];
    const newMembers: Member[] = [];
    const baseCodeNum = 101 + db.members.length;
    const today = todayISO();

    rows.forEach((raw, index) => {
      const name = String(raw.name || "").trim();
      const phone = String(raw.phone || "").trim();
      const phoneDigits = phone.replace(/\D/g, "");
      const email = String(raw.email || "").trim().toLowerCase();
      const genderRaw = String(raw.gender || "Other").trim().toLowerCase();
      const gender: Member["gender"] =
        genderRaw === "male" || genderRaw === "m"
          ? "Male"
          : genderRaw === "female" || genderRaw === "f"
          ? "Female"
          : "Other";

      const pkgNameInput = String(raw.packageName || "").trim();
      const matchedPkg = pkgNameInput
        ? db.packages.find((p) => p.name.toLowerCase() === pkgNameInput.toLowerCase())
        : undefined;

      const startDate = String(raw.startDate || "").trim() || today;
      const durationMonths = matchedPkg ? matchedPkg.durationMonths : 1;
      const expiryDate =
        String(raw.expiryDate || "").trim() || addMonthsISO(startDate, durationMonths);

      const rawTotal = raw.totalFee !== undefined && String(raw.totalFee).trim() !== ""
        ? Number(String(raw.totalFee).replace(/[₹,\s]/g, ""))
        : matchedPkg
        ? Math.round(matchedPkg.price * (1 + matchedPkg.gstPercent / 100))
        : 0;
      const rawPaid = raw.amountPaid !== undefined && String(raw.amountPaid).trim() !== ""
        ? Number(String(raw.amountPaid).replace(/[₹,\s]/g, ""))
        : rawTotal;

      const statusInput = String(raw.status || "active").trim().toLowerCase().replace(/\s+/g, "_");
      const status: MembershipStatus =
        ALLOWED_STATUSES.find((s) => s === statusInput) || "active";

      if (!name) {
        errors.push({ index, message: "Name is required" });
        return;
      }
      if (!phoneDigits || phoneDigits.length < 7) {
        errors.push({ index, message: "Valid phone number is required" });
        return;
      }
      if (existingPhones.has(phoneDigits)) {
        errors.push({ index, message: `Phone ${phone} already exists in DB` });
        return;
      }
      if (seenPhones.has(phoneDigits)) {
        errors.push({ index, message: `Duplicate phone ${phone} in upload` });
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({ index, message: `Invalid email "${email}"` });
        return;
      }
      if (Number.isNaN(rawTotal) || rawTotal < 0) {
        errors.push({ index, message: "Total fee must be a valid number ≥ 0" });
        return;
      }
      if (Number.isNaN(rawPaid) || rawPaid < 0) {
        errors.push({ index, message: "Amount paid must be a valid number ≥ 0" });
        return;
      }

      seenPhones.add(phoneDigits);
      const totalFee = Math.round(rawTotal);
      const amountPaid = Math.min(Math.round(rawPaid), Math.max(totalFee, Math.round(rawPaid)));
      const balanceDue = Math.max(0, totalFee - amountPaid);

      newMembers.push({
        id: `mem-${Date.now()}-${index}-${Math.floor(Math.random() * 1000)}`,
        code: `IPF-${baseCodeNum + newMembers.length}`,
        name,
        email: email || `${phoneDigits}@member.local`,
        phone,
        gender,
        dob: "",
        emergencyContact: String(raw.emergencyContact || "").trim(),
        emergencyPhone: String(raw.emergencyPhone || "").trim(),
        healthDeclaration: "Cleared to exercise.",
        healthSigned: true,
        kycDoc: String(raw.kycDoc || "Pending").trim() || "Pending",
        faceRegistered: false,
        biometricConsent: false,
        packageId: matchedPkg?.id || "",
        packageName: matchedPkg?.name || pkgNameInput || "Custom Plan",
        startDate,
        expiryDate,
        status,
        totalFee,
        amountPaid,
        balanceDue,
        lateFee: 0,
        lateFeeWaived: false,
        daysAbsent: 0,
        ptSessionsLeft: 0,
        massageSessionsLeft: 0,
        physioSessionsLeft: 0,
        steamSessionsLeft: 0,
        notifyWhatsApp: true,
        notifySMS: true,
        notifyEmail: Boolean(email),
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

    if (newMembers.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid member rows to import.", errors },
        { status: 400 }
      );
    }

    db.members = [...newMembers, ...db.members];
    appendAudit(
      db,
      "Admin",
      "Bulk Member Import",
      "Members",
      `Imported ${newMembers.length} member(s) via Excel upload.`
    );
    const dbStatus = await writeDbAsync(db);

    return NextResponse.json({
      ok: true,
      importedCount: newMembers.length,
      members: newMembers,
      errors,
      dbStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Bulk member import failed." },
      { status: 500 }
    );
  }
}
