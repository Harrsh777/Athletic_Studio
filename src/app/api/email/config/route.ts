import { NextResponse } from "next/server";
import { appendAudit, readDb, writeDb } from "@/lib/server/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const db = readDb();
    const prev = db.smtpConfig!;

    const rawPass = String(body.password ?? "");
    const nextPassword =
      rawPass === "••••••••" || rawPass === "" ? prev.password : rawPass;

    db.smtpConfig = {
      host: String(body.host ?? prev.host).trim(),
      port: Number(body.port ?? prev.port) || 587,
      secure: Boolean(body.secure),
      user: String(body.user ?? prev.user).trim(),
      password: nextPassword,
      fromName: String(body.fromName ?? prev.fromName).trim() || "IronPulse Gym OS",
      fromEmail: String(body.fromEmail ?? prev.fromEmail).trim(),
      enabled: Boolean(body.enabled),
    };

    appendAudit(
      db,
      "Admin",
      "SMTP Config Updated",
      "Email",
      `SMTP ${db.smtpConfig.enabled ? "enabled" : "disabled"} (${db.smtpConfig.host || "simulation mode"}:${db.smtpConfig.port})`
    );
    writeDb(db);

    return NextResponse.json({
      ok: true,
      smtpConfig: {
        ...db.smtpConfig,
        password: db.smtpConfig.password ? "••••••••" : "",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to save SMTP config" }, { status: 500 });
  }
}
