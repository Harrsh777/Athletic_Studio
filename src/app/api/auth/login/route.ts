import { NextResponse } from "next/server";
import {
  authenticateUser,
  createSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/server/auth";
import { appendAudit, readDb, writeDb } from "@/lib/server/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const loginId = String(body.loginId ?? body.email ?? "").trim();
    const password = String(body.password ?? "");

    const user = authenticateUser(loginId, password);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid User ID or password. Use admin123 / password123 or cust123 / password123." },
        { status: 401 }
      );
    }

    const token = createSessionToken(user);
    const db = readDb();
    appendAudit(db, user.name, "Sign In", "Auth", `Signed in as ${user.role} (${loginId})`);
    writeDb(db);

    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
