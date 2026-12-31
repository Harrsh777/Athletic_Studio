import { NextResponse } from "next/server";
import { readDbAsync, resetDbAsync, writeDbAsync } from "@/lib/server/db";
import { GymState } from "@/lib/types";

export const dynamic = "force-dynamic";

function sanitizeForClient(db: Awaited<ReturnType<typeof readDbAsync>>["db"]): GymState {
  const { biometricTemplates: _omit, ...rest } = db;
  void _omit;
  return {
    ...rest,
    smtpConfig: rest.smtpConfig
      ? {
          ...rest.smtpConfig,
          password: rest.smtpConfig.password ? "••••••••" : "",
        }
      : undefined,
  };
}

export async function GET() {
  const { db, status } = await readDbAsync();
  return NextResponse.json({
    state: sanitizeForClient(db),
    enrolledTemplatesCount: db.biometricTemplates.length,
    dbStatus: status,
  });
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const incoming = body.state as Partial<GymState> | undefined;
    if (!incoming) {
      return NextResponse.json({ error: "Missing state payload" }, { status: 400 });
    }

    const { db: current } = await readDbAsync();
    const next = {
      ...current,
      ...incoming,
      // Preserve server-only sensitive fields unless changed via dedicated endpoints
      smtpConfig: current.smtpConfig,
      biometricConfig: current.biometricConfig,
      biometricTemplates: current.biometricTemplates,
      auditLogs: current.auditLogs,
    };
    const dbStatus = await writeDbAsync(next);
    return NextResponse.json({ ok: true, dbStatus });
  } catch {
    return NextResponse.json({ error: "Failed to persist database state" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "reset") {
      const { db: fresh, status } = await resetDbAsync();
      return NextResponse.json({ state: sanitizeForClient(fresh), dbStatus: status });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Reset failed" }, { status: 500 });
  }
}
