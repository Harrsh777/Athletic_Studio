import { NextResponse } from "next/server";
import { appendAudit, readDbAsync, writeDbAsync } from "@/lib/server/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { db } = await readDbAsync();
    const prev = db.biometricConfig!;

    db.biometricConfig = {
      serviceUrl: String(body.serviceUrl ?? prev.serviceUrl).trim() || "http://127.0.0.1:8010",
      apiKey: body.apiKey !== undefined ? String(body.apiKey).trim() : prev.apiKey,
      matchThreshold: Number(body.matchThreshold ?? prev.matchThreshold) || 0.62,
      requireLiveness: Boolean(body.requireLiveness),
      cooldownMinutes: Number(body.cooldownMinutes ?? prev.cooldownMinutes) || 1,
    };

    appendAudit(
      db,
      "Admin",
      "Biometric Config Updated",
      "Biometrics",
      `URL: ${db.biometricConfig.serviceUrl} | Threshold: ${db.biometricConfig.matchThreshold}`
    );
    await writeDbAsync(db);

    return NextResponse.json({ ok: true, config: db.biometricConfig });
  } catch {
    return NextResponse.json({ error: "Failed to save biometric config" }, { status: 500 });
  }
}
