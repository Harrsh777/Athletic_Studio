import { NextResponse } from "next/server";
import { readDbAsync } from "@/lib/server/db";
import { checkBiometricHealth } from "@/lib/server/biometric";

export const dynamic = "force-dynamic";

export async function GET() {
  const { db } = await readDbAsync();
  const health = await checkBiometricHealth(db.biometricConfig!);
  return NextResponse.json({
    ...health,
    enrolledCount: db.biometricTemplates.length,
    enrolledStaffCount: db.biometricTemplates.filter((t) => t.personType === "staff").length,
    enrolledMemberCount: db.biometricTemplates.filter((t) => t.personType === "member").length,
    config: {
      serviceUrl: db.biometricConfig!.serviceUrl,
      matchThreshold: db.biometricConfig!.matchThreshold,
      requireLiveness: db.biometricConfig!.requireLiveness,
      cooldownMinutes: db.biometricConfig!.cooldownMinutes,
    },
  });
}
