import { NextResponse } from "next/server";
import { appendAudit, readDb, writeDb } from "@/lib/server/db";
import { callBiometricIdentify } from "@/lib/server/biometric";
import { nowTimeLabel, todayISO } from "@/lib/format";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const image = String(body.image || "");
    const targetType = body.targetType === "staff" ? "staff" : "member";

    if (!image) {
      return NextResponse.json({ error: "Camera image frame is required." }, { status: 400 });
    }

    const db = readDb();
    const templates = db.biometricTemplates.filter((t) => t.personType === targetType);

    if (templates.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          decision: "no_templates",
          message: `No enrolled ${targetType} face templates found yet. Enroll a face in Admin → Check-In & Biometrics first, or use quick ID/Phone fallback.`,
        },
        { status: 200 }
      );
    }

    const candidates = templates.flatMap((t) =>
      t.embeddings.map((embedding) => ({
        staff_id: t.personId,
        embedding,
      }))
    );

    const identifyRes = await callBiometricIdentify(db.biometricConfig!, image, candidates);

    if (identifyRes.decision !== "match" || !identifyRes.staff_id) {
      return NextResponse.json({
        ok: false,
        decision: identifyRes.decision,
        confidence: identifyRes.confidence ?? 0,
        message: identifyRes.failure_reason || "Face did not match any enrolled profile.",
      });
    }

    const matchedId = String(identifyRes.staff_id);
    const today = todayISO();
    const time = nowTimeLabel();

    if (targetType === "staff") {
      const staffMember = db.staff.find((s) => s.id === matchedId);
      if (!staffMember) {
        return NextResponse.json({ ok: false, decision: "unknown", message: "Matched staff record not found." });
      }

      db.staff = db.staff.map((s) =>
        s.id === matchedId ? { ...s, presentToday: true, lastCheckIn: time } : s
      );
      db.staffAttendanceLogs = [
        {
          id: `satt-${Date.now()}`,
          staffId: staffMember.id,
          staffName: staffMember.name,
          role: staffMember.role,
          date: today,
          checkInTime: time,
          method: "Biometric Face",
          status: "present",
          confidence: identifyRes.confidence,
        },
        ...(db.staffAttendanceLogs || []),
      ];
      appendAudit(
        db,
        staffMember.name,
        "Staff Biometric Check-In",
        "Staff",
        `Matched via Zexovo ArcFace (confidence ${Math.round((identifyRes.confidence || 0) * 100)}%)`
      );
      writeDb(db);

      return NextResponse.json({
        ok: true,
        decision: "match",
        targetType: "staff",
        personName: staffMember.name,
        role: staffMember.role,
        confidence: identifyRes.confidence,
        time,
        status: "allowed",
        message: `Staff check-in recorded for ${staffMember.name} (${time})`,
      });
    }

    // Member check-in logic with expiry/dues/frozen alert
    const member = db.members.find((m) => m.id === matchedId);
    if (!member) {
      return NextResponse.json({ ok: false, decision: "unknown", message: "Matched member record not found." });
    }

    const isIssue =
      member.status === "expired" ||
      member.status === "grace_period" ||
      member.status === "frozen";

    db.attendance = [
      {
        id: `att-${Date.now()}`,
        memberId: member.id,
        memberName: member.name,
        date: today,
        time,
        method: "Face Check-In",
        status: isIssue ? "blocked" : "allowed",
        note: `ArcFace ${Math.round((identifyRes.confidence || 0) * 100)}%`,
      },
      ...db.attendance,
    ];

    if (isIssue) {
      db.alerts = [
        {
          id: `alrt-${Date.now()}`,
          memberId: member.id,
          memberName: member.name,
          time: `${time} (Biometric)`,
          severity: member.status === "frozen" ? "amber" : "red",
          reason:
            member.status === "frozen"
              ? "Member is currently Frozen"
              : `Status: ${member.status.replace("_", " ")} — ₹${member.balanceDue + member.lateFee} pending`,
          resolved: false,
        },
        ...db.alerts,
      ];
    } else {
      db.members = db.members.map((m) =>
        m.id === member.id ? { ...m, lastCheckIn: today, daysAbsent: 0 } : m
      );
    }

    appendAudit(
      db,
      "Biometric Kiosk",
      isIssue ? "Member Check-In Blocked" : "Member Check-In Allowed",
      "Biometrics",
      `${member.name} (${member.status}) — confidence ${Math.round((identifyRes.confidence || 0) * 100)}%`
    );
    writeDb(db);

    return NextResponse.json({
      ok: !isIssue,
      decision: "match",
      targetType: "member",
      personName: member.name,
      memberStatus: member.status,
      balanceDue: member.balanceDue + member.lateFee,
      expiryDate: member.expiryDate,
      confidence: identifyRes.confidence,
      time,
      status: isIssue ? "blocked" : "allowed",
      message: isIssue
        ? `Reception alert raised for ${member.name}: ${member.status.replace("_", " ")}`
        : `Welcome in, ${member.name}!`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        decision: "service_offline",
        message:
          err instanceof Error
            ? err.message
            : "Biometric AI service unreachable at http://127.0.0.1:8010",
      },
      { status: 503 }
    );
  }
}
