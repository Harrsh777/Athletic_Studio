import crypto from "crypto";
import { cookies } from "next/headers";
import { AuthUser } from "@/lib/types";
import { authenticateUser } from "@/lib/auth";

export const SESSION_COOKIE_NAME = "ironpulse_session";
const SESSION_SECRET =
  process.env.SESSION_SECRET || "ironpulse-dev-secret-change-in-production-2026";

function sign(payload: string): string {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
}

export function createSessionToken(user: AuthUser): string {
  const payload = Buffer.from(
    JSON.stringify({ user, iat: Date.now(), exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString("base64url");
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AuthUser | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = sign(payload);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed?.user || (parsed.exp && Date.now() > parsed.exp)) return null;
    return parsed.user as AuthUser;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export { authenticateUser };
