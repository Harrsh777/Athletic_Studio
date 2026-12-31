import { NextResponse } from "next/server";
import { appendAudit, readDbAsync, writeDbAsync } from "@/lib/server/db";
import { callBiometricIdentify } from "@/lib/server/biometric";
import { decryptEmbedding } from "@/lib/server/crypto";
import {
  computeLateStatus,
  computeWorkedHours,
  getLocalDateTime,
  getShiftStartTime,
  isWithinCooldown,
} from "@/lib/server/attendance-rules";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const image = String(body.image || "");
    const targetType = body.targetType === "member" ? "member" : "staff";

    if (!image) {
      return NextResponse.json({ error: "Camera image frame is required." }, { status: 400 });
    }

    const { db } = await readDbAsync();
    const templates = db.biometricTemplates.filter((t) => t.personType === targetType);

    if (templates.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          decision: "no_templates",
          message: `No enrolled ${targetType} face templates found yet. Enroll a face first, or use quick lookup fallback.`,
        },
        { status: 200 }
      );
    }

    const candidates: { staff_id: string; embedding: number[] }[] = [];
    for (const t of templates) {
      for (const rawVec of t.embeddings) {
        const vec = decryptEmbedding(rawVec);
        if (vec) candidates.push({ staff_id: t.personId, embedding: vec });
      }
    }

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
    const now = new Date();
    const local = getLocalDateTime(now, "Asia/Kolkata");
    const cooldownSeconds = Math.max(30, (db.biometricConfig?.cooldownMinutes || 1) * 60);

    // ------------------------------------------------------------------
    // Automated strict 1 Check-In + 1 Check-Out per day (Staff)
    // ------------------------------------------------------------------
    if (targetType === "staff") {
      const staffMember = db.staff.find((s) => s.id === matchedId);
      if (!staffMember) {
        return NextResponse.json({
          ok: false,
          decision: "unknown",
          message: "Matched staff record not found.",
        });
      }

      const logs = db.staffAttendanceLogs || [];
      const todayLog = logs.find(
        (l) => l.staffId === staffMember.id && l.date === local.dateStr
      );

      // Case 1: Already completed both check-in and check-out today
      if (todayLog && todayLog.checkInTime && todayLog.checkOutTime) {
        return NextResponse.json({
          ok: false,
          decision: "already_marked",
          action: "completed",
          targetType: "staff",
          personName: staffMember.name,
          role: staffMember.role,
          confidence: identifyRes.confidence,
          time: local.hhmm,
          existingCheckIn: todayLog.checkInTime,
          existingCheckOut: todayLog.checkOutTime,
          message: `Attendance already completed today (In ${todayLog.checkInTime.slice(0, 5)} • Out ${todayLog.checkOutTime.slice(0, 5)})`,
        });
      }

      // Case 2: Checked in today, NO check-out yet -> Automated Check-Out (with cooldown guard)
      if (todayLog && todayLog.checkInTime && !todayLog.checkOutTime) {
        const lastCheckInIso = (todayLog as { checkInAt?: string }).checkInAt;
        if (isWithinCooldown(lastCheckInIso, now, cooldownSeconds)) {
          return NextResponse.json({
            ok: false,
            decision: "already_marked",
            action: "cooldown",
            targetType: "staff",
            personName: staffMember.name,
            role: staffMember.role,
            confidence: identifyRes.confidence,
            time: local.hhmm,
            existingCheckIn: todayLog.checkInTime,
            message: `Check-in already recorded at ${todayLog.checkInTime.slice(0, 5)}. Please wait before checking out.`,
          });
        }

        const hoursWorked = computeWorkedHours(todayLog.checkInTime, local.timeStr);
        const finalStatus = hoursWorked < 4 ? ("half_day" as const) : todayLog.status;

        db.staffAttendanceLogs = logs.map((l) =>
          l.id === todayLog.id
            ? {
                ...l,
                checkOutTime: local.timeStr,
                hoursWorked,
                status: finalStatus,
              }
            : l
        );
        db.staff = db.staff.map((s) =>
          s.id === matchedId ? { ...s, presentToday: false } : s
        );

        appendAudit(
          db,
          staffMember.name,
          "Staff Biometric Check-Out",
          "Staff",
          `Auto check-out at ${local.hhmm} (${hoursWorked}h worked) • ArcFace ${Math.round((identifyRes.confidence || 0) * 100)}%`
        );
        await writeDbAsync(db);

        return NextResponse.json({
          ok: true,
          decision: "match",
          action: "check_out",
          targetType: "staff",
          personName: staffMember.name,
          role: staffMember.role,
          confidence: identifyRes.confidence,
          time: local.hhmm,
          hoursWorked,
          status: finalStatus,
          message: `Checked out ${staffMember.name} at ${local.hhmm} (${hoursWorked}h worked)`,
        });
      }

      // Case 3: No check-in today -> Automated Check-In
      const shiftStart = getShiftStartTime(staffMember.shift);
      const { isLate, lateMinutes } = computeLateStatus(local.timeStr, shiftStart, 15);
      const status = isLate ? ("late" as const) : ("present" as const);

      db.staff = db.staff.map((s) =>
        s.id === matchedId
          ? { ...s, presentToday: true, lastCheckIn: local.hhmm }
          : s
      );
      db.staffAttendanceLogs = [
        {
          id: `satt-${Date.now()}`,
          staffId: staffMember.id,
          staffName: staffMember.name,
          role: staffMember.role,
          date: local.dateStr,
          checkInTime: local.timeStr,
          checkOutTime: undefined,
          checkInAt: now.toISOString(),
          method: "Biometric Face",
          status,
          confidence: identifyRes.confidence,
          lateMinutes,
        } as typeof logs[number],
        ...logs,
      ];

      appendAudit(
        db,
        staffMember.name,
        "Staff Biometric Check-In",
        "Staff",
        `Auto check-in at ${local.hhmm}${isLate ? ` (Late by ${lateMinutes}m)` : " (On time)"} • ArcFace ${Math.round((identifyRes.confidence || 0) * 100)}%`
      );
      await writeDbAsync(db);

      return NextResponse.json({
        ok: true,
        decision: "match",
        action: "check_in",
        targetType: "staff",
        personName: staffMember.name,
        role: staffMember.role,
        confidence: identifyRes.confidence,
        time: local.hhmm,
        status,
        isLate,
        lateMinutes,
        message: isLate
          ? `Checked in ${staffMember.name} at ${local.hhmm} (Late by ${lateMinutes} min)`
          : `Checked in ${staffMember.name} on time at ${local.hhmm}`,
      });
    }

    // ------------------------------------------------------------------
    // Member Check-In / Check-Out (strict 1 in + 1 out per day)
    // ------------------------------------------------------------------
    const member = db.members.find((m) => m.id === matchedId);
    if (!member) {
      return NextResponse.json({
        ok: false,
        decision: "unknown",
        message: "Matched member record not found.",
      });
    }

    const isIssue =
      member.status === "expired" ||
      member.status === "grace_period" ||
      member.status === "frozen";

    const todayMemberLogs = db.attendance.filter(
      (a) => a.memberId === member.id && a.date === local.dateStr && a.status !== "blocked"
    );

    if (todayMemberLogs.length >= 2) {
      return NextResponse.json({
        ok: false,
        decision: "already_marked",
        action: "completed",
        targetType: "member",
        personName: member.name,
        confidence: identifyRes.confidence,
        time: local.hhmm,
        message: `Check-in & check-out already completed today for ${member.name}.`,
      });
    }

    const isCheckOut = todayMemberLogs.length === 1 && !isIssue;

    db.attendance = [
      {
        id: `att-${Date.now()}`,
        memberId: member.id,
        memberName: member.name,
        date: local.dateStr,
        time: local.hhmm,
        method: "Face Check-In",
        status: isIssue ? "blocked" : "allowed",
        note: `${isCheckOut ? "Check-Out" : "Check-In"} • ArcFace ${Math.round((identifyRes.confidence || 0) * 100)}%`,
      },
      ...db.attendance,
    ];

    if (isIssue) {
      db.alerts = [
        {
          id: `alrt-${Date.now()}`,
          memberId: member.id,
          memberName: member.name,
          time: `${local.hhmm} (Biometric)`,
          severity: member.status === "frozen" ? "amber" : "red",
          reason:
            member.status === "frozen"
              ? "Member is currently Frozen"
              : `Status: ${member.status.replace("_", " ")} — ₹${member.balanceDue + member.lateFee} pending`,
          resolved: false,
        },
        ...db.alerts,
      ];
    } else if (!isCheckOut) {
      db.members = db.members.map((m) =>
        m.id === member.id ? { ...m, lastCheckIn: local.dateStr, daysAbsent: 0 } : m
      );
    }

    appendAudit(
      db,
      "Biometric Kiosk",
      isIssue
        ? "Member Check-In Blocked"
        : isCheckOut
        ? "Member Check-Out"
        : "Member Check-In",
      "Biometrics",
      `${member.name} (${member.status}) — confidence ${Math.round((identifyRes.confidence || 0) * 100)}%`
    );
    await writeDbAsync(db);

    return NextResponse.json({
      ok: !isIssue,
      decision: "match",
      action: isIssue ? "blocked" : isCheckOut ? "check_out" : "check_in",
      targetType: "member",
      personName: member.name,
      memberStatus: member.status,
      balanceDue: member.balanceDue + member.lateFee,
      expiryDate: member.expiryDate,
      confidence: identifyRes.confidence,
      time: local.hhmm,
      status: isIssue ? "blocked" : "allowed",
      message: isIssue
        ? `Reception alert raised for ${member.name}: ${member.status.replace("_", " ")}`
        : isCheckOut
        ? `Checked out ${member.name} at ${local.hhmm}`
        : `Checked in ${member.name} at ${local.hhmm}`,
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
