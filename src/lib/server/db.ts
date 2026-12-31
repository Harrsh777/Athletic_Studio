import fs from "fs";
import path from "path";
import { createInitialSeed } from "@/lib/seed";
import {
  AuditLogEntry,
  BiometricConfig,
  GymState,
  SmtpConfig,
  StaffAttendanceLog,
} from "@/lib/types";
import { todayISO } from "@/lib/format";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "gym-db.json");

export interface BiometricEmbeddingRecord {
  personId: string;
  personType: "member" | "staff";
  name: string;
  embeddings: number[][];
  modelName: string;
  enrolledAt: string;
}

export interface ServerDatabase extends GymState {
  biometricTemplates: BiometricEmbeddingRecord[];
}

function defaultSmtpConfig(): SmtpConfig {
  return {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    password: process.env.SMTP_PASS || "",
    fromName: process.env.SMTP_FROM_NAME || "IronPulse Gym OS",
    fromEmail: process.env.SMTP_FROM_EMAIL || "noreply@ironpulsegym.in",
    enabled: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
  };
}

function defaultBiometricConfig(): BiometricConfig {
  return {
    serviceUrl: process.env.BIOMETRIC_SERVICE_URL || "http://127.0.0.1:8010",
    apiKey: process.env.BIOMETRIC_API_KEY || "",
    matchThreshold: Number(process.env.BIOMETRIC_MATCH_THRESHOLD || 0.62),
    requireLiveness: false,
    cooldownMinutes: 15,
  };
}

function buildSeededDatabase(): ServerDatabase {
  const seed = createInitialSeed();
  const today = todayISO();

  const staffAttendanceLogs: StaffAttendanceLog[] = seed.staff.map((s, idx) => ({
    id: `satt-seed-${idx + 1}`,
    staffId: s.id,
    staffName: s.name,
    role: s.role,
    date: today,
    checkInTime: s.lastCheckIn || (idx === 0 ? "06:02 AM" : idx === 1 ? "08:55 AM" : "09:18 AM"),
    checkOutTime: undefined,
    method: idx % 2 === 0 ? "Biometric Face" : "PIN",
    status: s.presentToday ? (idx === 2 ? "late" : "present") : "absent",
    confidence: idx % 2 === 0 ? 0.94 : undefined,
  }));

  const auditLogs: AuditLogEntry[] = [
    {
      id: "aud-1",
      timestamp: new Date().toISOString(),
      actor: "System",
      action: "Database Initialized",
      module: "Settings",
      details: "Seeded gym branches, members, packages, GST billing, expenses, email outbox & biometric config.",
    },
    {
      id: "aud-2",
      timestamp: new Date(Date.now() - 3600_000).toISOString(),
      actor: "Vikram Rathore (Owner)",
      action: "Biometric Bridge Connected",
      module: "Biometrics",
      details: "Configured Zexovo FastAPI SCRFD+ArcFace endpoint at http://127.0.0.1:8010",
    },
  ];

  return {
    ...seed,
    staffAttendanceLogs,
    payrollRuns: [
      {
        id: "pr-seed-1",
        month: "November 2026",
        processedAt: "2026-11-30",
        totalBase: 142000,
        totalCommissions: 24500,
        netPayout: 166500,
        staffCount: seed.staff.length,
        expenseId: "exp-seed-payroll",
        status: "paid",
      },
    ],
    auditLogs,
    smtpConfig: defaultSmtpConfig(),
    biometricConfig: defaultBiometricConfig(),
    biometricTemplates: [],
  };
}

export function readDb(): ServerDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const fresh = buildSeededDatabase();
    writeDb(fresh);
    return fresh;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
    const defaults = buildSeededDatabase();
    return {
      ...defaults,
      ...parsed,
      staffAttendanceLogs: parsed.staffAttendanceLogs ?? defaults.staffAttendanceLogs,
      payrollRuns: parsed.payrollRuns ?? defaults.payrollRuns,
      auditLogs: parsed.auditLogs ?? defaults.auditLogs,
      smtpConfig: { ...defaults.smtpConfig!, ...(parsed.smtpConfig || {}) },
      biometricConfig: { ...defaults.biometricConfig!, ...(parsed.biometricConfig || {}) },
      biometricTemplates: parsed.biometricTemplates ?? [],
    };
  } catch {
    const fresh = buildSeededDatabase();
    writeDb(fresh);
    return fresh;
  }
}

export function writeDb(data: ServerDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

export function resetDb(): ServerDatabase {
  const fresh = buildSeededDatabase();
  writeDb(fresh);
  return fresh;
}

export function appendAudit(
  db: ServerDatabase,
  actor: string,
  action: string,
  module: AuditLogEntry["module"],
  details: string
): void {
  db.auditLogs = [
    {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      actor,
      action,
      module,
      details,
    },
    ...(db.auditLogs || []).slice(0, 199),
  ];
}
