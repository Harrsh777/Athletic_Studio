import { NextResponse } from "next/server";
import { readDb, resetDb, writeDb } from "@/lib/server/db";
import { GymState } from "@/lib/types";

export const dynamic = "force-dynamic";

function sanitizeForClient(db: ReturnType<typeof readDb>): GymState {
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
  const db = readDb();
  return NextResponse.json({
    state: sanitizeForClient(db),
    enrolledTemplatesCount: db.biometricTemplates.length,
  });
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const incoming = body.state as Partial<GymState> | undefined;
    if (!incoming) {
      return NextResponse.json({ error: "Missing state payload" }, { status: 400 });
    }

    const current = readDb();
    const next = {
      ...current,
      ...incoming,
      // Preserve server-only sensitive fields unless changed via dedicated endpoints
      smtpConfig: current.smtpConfig,
      biometricConfig: current.biometricConfig,
      biometricTemplates: current.biometricTemplates,
      auditLogs: current.auditLogs,
    };
    writeDb(next);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to persist database state" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "reset") {
      const fresh = resetDb();
      return NextResponse.json({ state: sanitizeForClient(fresh) });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Reset failed" }, { status: 500 });
  }
}
