import { AuthUser } from "./types";

const AUTH_STORAGE_KEY = "ironpulse_auth_session_v2";

/**
 * Dummy authentication credentials requested for Phase 1:
 *   Admin:    admin123 / password123
 *   Customer: cust123  / password123
 */
export const DUMMY_ACCOUNTS = [
  {
    id: "usr-admin-01",
    loginId: "admin123",
    email: "admin123",
    password: "password123",
    name: "Vikram Rathore (Owner)",
    role: "admin" as const,
  },
  {
    id: "usr-cust-01",
    loginId: "cust123",
    email: "cust123",
    password: "password123",
    name: "Aarav Mehta",
    role: "customer" as const,
    memberId: "mem-101",
  },
];

export function authenticateUser(
  identifier: string,
  password: string
): AuthUser | null {
  const normalized = identifier.trim().toLowerCase();
  const match = DUMMY_ACCOUNTS.find(
    (acc) =>
      (acc.loginId.toLowerCase() === normalized ||
        acc.email.toLowerCase() === normalized) &&
      acc.password === password
  );
  if (!match) return null;

  return {
    id: match.id,
    email: match.email,
    name: match.name,
    role: match.role,
    memberId: match.memberId,
  };
}

export function saveSession(user: AuthUser): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
}

export function getSession(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_STORAGE_KEY);
}
