import { NextResponse } from "next/server";
import { readDb } from "@/lib/server/db";
import { checkBiometricHealth } from "@/lib/server/biometric";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = readDb();
  const health = await checkBiometricHealth(db.biometricConfig!);
  return NextResponse.json({
    ...health,
    enrolledCount: db.biometricTemplates.length,
    config: {
      serviceUrl: db.biometricConfig!.serviceUrl,
      matchThreshold: db.biometricConfig!.matchThreshold,
      requireLiveness: db.biometricConfig!.requireLiveness,
      cooldownMinutes: db.biometricConfig!.cooldownMinutes,
    },
  });
}
