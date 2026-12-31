import { NextResponse } from "next/server";
import { appendAudit, readDb, writeDb } from "@/lib/server/db";
import { renderGymEmailHtml, sendEmailWithSmtp } from "@/lib/server/mailer";
import { todayISO } from "@/lib/format";
import { NotificationLog } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const to = String(body.to || "").trim();
    const toName = String(body.toName || to).trim();
    const subject = String(body.subject || "IronPulse Gym Notification").trim();
    const text = String(body.body || "").trim();
    const type = (body.type || "Offer Broadcast") as NotificationLog["type"];
    const ctaLabel = body.ctaLabel ? String(body.ctaLabel) : undefined;
    const ctaUrl = body.ctaUrl ? String(body.ctaUrl) : undefined;

    if (!to || !text) {
      return NextResponse.json(
        { error: "Recipient email and message body are required." },
        { status: 400 }
      );
    }

    const db = readDb();
    const html = renderGymEmailHtml({
      title: subject,
      recipientName: toName,
      bodyText: text,
      ctaLabel,
      ctaUrl,
    });

    const result = await sendEmailWithSmtp(db.smtpConfig!, {
      to,
      toName,
      subject,
      text,
      html,
    });

    const logEntry: NotificationLog = {
      id: `not-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: todayISO(),
      channel: "Email",
      recipient: toName,
      recipientEmail: to,
      type,
      subject,
      body: text,
      htmlBody: result.htmlBody,
      messageId: result.messageId,
      error: result.error,
      status: result.status,
    };

    db.notifications = [logEntry, ...db.notifications];
    appendAudit(
      db,
      body.actor || "Admin",
      `Email ${result.status.toUpperCase()}`,
      "Email",
      `To: ${to} | Subject: ${subject}${result.error ? ` | Error: ${result.error}` : ""}`
    );
    writeDb(db);

    return NextResponse.json({
      ok: result.status !== "failed",
      result,
      notification: logEntry,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send email" },
      { status: 500 }
    );
  }
}
