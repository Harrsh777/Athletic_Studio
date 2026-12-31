import fs from "fs";
import path from "path";
import { createEmptyState } from "@/lib/empty-state";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  AuditLogEntry,
  BiometricConfig,
  GymState,
  SmtpConfig,
} from "@/lib/types";

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "gym-data")
  : path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "gym-db.json");
const SUPABASE_STORE_TABLE = "gym_app_store";
const SUPABASE_STORE_ID = "primary";

export interface BiometricEmbeddingRecord {
  personId: string;
  personType: "member" | "staff";
  name: string;
  embeddings: (number[] | string)[];
  modelName: string;
  enrolledAt: string;
}

export interface ServerDatabase extends GymState {
  biometricTemplates: BiometricEmbeddingRecord[];
}

export interface DbStatus {
  backend: "supabase" | "local_fallback";
  supabaseConfigured: boolean;
  supabaseConnected: boolean;
  migrationNeeded: boolean;
  error?: string;
}

function defaultSmtpConfig(): SmtpConfig {
  return {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    password: process.env.SMTP_PASS || "",
    fromName: process.env.SMTP_FROM_NAME || "Gym Management OS",
    fromEmail: process.env.SMTP_FROM_EMAIL || "",
    enabled: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
  };
}

function defaultBiometricConfig(): BiometricConfig {
  return {
    serviceUrl:
      process.env.BIOMETRIC_AI_URL ||
      process.env.BIOMETRIC_SERVICE_URL ||
      "http://127.0.0.1:8010",
    apiKey: process.env.BIOMETRIC_API_KEY || process.env.BIOMETRIC_AI_API_KEY || "",
    matchThreshold: Number(process.env.BIOMETRIC_MATCH_THRESHOLD || 0.62),
    requireLiveness: false,
    cooldownMinutes: 1,
  };
}

export function buildEmptyDatabase(): ServerDatabase {
  return {
    ...createEmptyState(),
    smtpConfig: defaultSmtpConfig(),
    biometricConfig: defaultBiometricConfig(),
    biometricTemplates: [],
  };
}

function normalizeDb(parsed: Partial<ServerDatabase> | null | undefined): ServerDatabase {
  const empty = buildEmptyDatabase();
  if (!parsed) return empty;
  return {
    ...empty,
    ...parsed,
    members: Array.isArray(parsed.members) ? parsed.members : [],
    packages: Array.isArray(parsed.packages) ? parsed.packages : [],
    payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    classes: Array.isArray(parsed.classes) ? parsed.classes : [],
    serviceSlots: Array.isArray(parsed.serviceSlots) ? parsed.serviceSlots : [],
    staff: Array.isArray(parsed.staff) ? parsed.staff : [],
    attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
    alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    notices: Array.isArray(parsed.notices) ? parsed.notices : [],
    callLogs: Array.isArray(parsed.callLogs) ? parsed.callLogs : [],
    automationRules: Array.isArray(parsed.automationRules) ? parsed.automationRules : [],
    staffAttendanceLogs: Array.isArray(parsed.staffAttendanceLogs) ? parsed.staffAttendanceLogs : [],
    payrollRuns: Array.isArray(parsed.payrollRuns) ? parsed.payrollRuns : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    smtpConfig: { ...empty.smtpConfig!, ...(parsed.smtpConfig || {}) },
    biometricConfig: {
      ...empty.biometricConfig!,
      ...(parsed.biometricConfig || {}),
      // Always honor BIOMETRIC_AI_URL / BIOMETRIC_API_KEY from env when set
      serviceUrl:
        process.env.BIOMETRIC_AI_URL ||
        parsed.biometricConfig?.serviceUrl ||
        empty.biometricConfig!.serviceUrl,
      apiKey:
        process.env.BIOMETRIC_API_KEY ||
        parsed.biometricConfig?.apiKey ||
        empty.biometricConfig!.apiKey,
    },
    biometricTemplates: Array.isArray(parsed.biometricTemplates) ? parsed.biometricTemplates : [],
    lateFeeSettings: { ...empty.lateFeeSettings, ...(parsed.lateFeeSettings || {}) },
  };
}

function readLocalFile(): ServerDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const fresh = buildEmptyDatabase();
      writeLocalFile(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    return normalizeDb(JSON.parse(raw) as Partial<ServerDatabase>);
  } catch {
    const fresh = buildEmptyDatabase();
    writeLocalFile(fresh);
    return fresh;
  }
}

function writeLocalFile(data: ServerDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

/**
 * Synchronous read helper (used by legacy routes) — prefers local cache.
 * Prefer `readDbAsync()` for Supabase-first reads.
 */
export function readDb(): ServerDatabase {
  return readLocalFile();
}

export function writeDb(data: ServerDatabase): void {
  writeLocalFile(data);
  if (isSupabaseConfigured()) {
    void persistToSupabase(data).catch(() => {});
  }
}

export function resetDb(): ServerDatabase {
  const fresh = buildEmptyDatabase();
  writeLocalFile(fresh);
  if (isSupabaseConfigured()) {
    void persistToSupabase(fresh).catch(() => {});
  }
  return fresh;
}

async function persistToSupabase(data: ServerDatabase): Promise<{ ok: boolean; migrationNeeded?: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase env vars not set" };
  }
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from(SUPABASE_STORE_TABLE)
      .upsert(
        {
          id: SUPABASE_STORE_ID,
          data,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );
    if (error) {
      const missingTable =
        error.code === "PGRST205" ||
        error.code === "42P01" ||
        error.message.includes("Could not find the table");
      return { ok: false, migrationNeeded: missingTable, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function readDbAsync(): Promise<{ db: ServerDatabase; status: DbStatus }> {
  if (!isSupabaseConfigured()) {
    return {
      db: readLocalFile(),
      status: {
        backend: "local_fallback",
        supabaseConfigured: false,
        supabaseConnected: false,
        migrationNeeded: false,
        error: "NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.",
      },
    };
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(SUPABASE_STORE_TABLE)
      .select("data")
      .eq("id", SUPABASE_STORE_ID)
      .maybeSingle();

    if (error) {
      const missingTable =
        error.code === "PGRST205" ||
        error.code === "42P01" ||
        error.message.includes("Could not find the table");
      return {
        db: readLocalFile(),
        status: {
          backend: "local_fallback",
          supabaseConfigured: true,
          supabaseConnected: true,
          migrationNeeded: missingTable,
          error: missingTable
            ? "Run supabase/migrations/001_initial_schema.sql in your Supabase SQL Editor to enable live cloud DB persistence."
            : error.message,
        },
      };
    }

    if (!data?.data) {
      const fresh = buildEmptyDatabase();
      await persistToSupabase(fresh);
      writeLocalFile(fresh);
      return {
        db: fresh,
        status: {
          backend: "supabase",
          supabaseConfigured: true,
          supabaseConnected: true,
          migrationNeeded: false,
        },
      };
    }

    const normalized = normalizeDb(data.data as Partial<ServerDatabase>);
    writeLocalFile(normalized);
    return {
      db: normalized,
      status: {
        backend: "supabase",
        supabaseConfigured: true,
        supabaseConnected: true,
        migrationNeeded: false,
      },
    };
  } catch (err) {
    return {
      db: readLocalFile(),
      status: {
        backend: "local_fallback",
        supabaseConfigured: true,
        supabaseConnected: false,
        migrationNeeded: false,
        error: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

export async function writeDbAsync(data: ServerDatabase): Promise<DbStatus> {
  writeLocalFile(data);
  if (!isSupabaseConfigured()) {
    return {
      backend: "local_fallback",
      supabaseConfigured: false,
      supabaseConnected: false,
      migrationNeeded: false,
    };
  }

  const res = await persistToSupabase(data);
  if (res.ok) {
    return {
      backend: "supabase",
      supabaseConfigured: true,
      supabaseConnected: true,
      migrationNeeded: false,
    };
  }

  return {
    backend: "local_fallback",
    supabaseConfigured: true,
    supabaseConnected: Boolean(res.migrationNeeded),
    migrationNeeded: Boolean(res.migrationNeeded),
    error: res.error,
  };
}

export async function resetDbAsync(): Promise<{ db: ServerDatabase; status: DbStatus }> {
  const fresh = buildEmptyDatabase();
  const status = await writeDbAsync(fresh);
  return { db: fresh, status };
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
