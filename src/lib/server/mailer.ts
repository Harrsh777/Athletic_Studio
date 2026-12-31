import nodemailer from "nodemailer";
import { SmtpConfig } from "@/lib/types";

export interface SendEmailInput {
  to: string;
  toName?: string;
  subject: string;
  text: string;
  html?: string;
  tag?: string;
}

export interface SendEmailResult {
  status: "sent" | "simulated" | "failed";
  messageId?: string;
  error?: string;
  htmlBody: string;
}

export function renderGymEmailHtml(opts: {
  title: string;
  recipientName?: string;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  accent?: string;
}): string {
  const accent = opts.accent || "#10b981";
  const escapedBody = opts.bodyText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");

  const ctaBlock =
    opts.ctaLabel && opts.ctaUrl
      ? `<div style="margin-top:24px;">
          <a href="${opts.ctaUrl}" style="display:inline-block;background:${accent};color:#ffffff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">
            ${opts.ctaLabel}
          </a>
        </div>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${opts.title}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 12px rgba(15,23,42,0.06);">
          <tr>
            <td style="background:#0f172a;padding:22px 28px;">
              <div style="font-size:18px;font-weight:800;letter-spacing:-0.3px;color:#ffffff;">
                Iron<span style="color:#34d399;">Pulse</span> <span style="font-size:12px;font-weight:500;color:#94a3b8;margin-left:6px;">Gym OS</span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;">${opts.title}</h1>
              ${opts.recipientName ? `<p style="margin:0 0 14px;font-size:14px;color:#475569;">Hi <strong>${opts.recipientName}</strong>,</p>` : ""}
              <div style="font-size:14px;line-height:1.65;color:#334155;">${escapedBody}</div>
              ${ctaBlock}
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:28px 0 16px;" />
              <p style="margin:0;font-size:12px;color:#64748b;">
                Sent via IronPulse Automated Messaging Infrastructure &bull; Powered by Nodemailer SMTP
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmailWithSmtp(
  config: SmtpConfig,
  input: SendEmailInput
): Promise<SendEmailResult> {
  const htmlBody =
    input.html ||
    renderGymEmailHtml({
      title: input.subject,
      recipientName: input.toName,
      bodyText: input.text,
    });

  // Safe simulation mode when SMTP isn't configured or enabled yet
  if (!config.enabled || !config.host || !config.user || !config.password) {
    return {
      status: "simulated",
      messageId: `sim-${Date.now()}-${Math.floor(Math.random() * 10000)}@ironpulsegym.local`,
      htmlBody,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.password,
      },
      connectionTimeout: 8000,
    });

    const info = await transporter.sendMail({
      from: `"${config.fromName || "IronPulse Gym"}" <${config.fromEmail || config.user}>`,
      to: input.toName ? `"${input.toName}" <${input.to}>` : input.to,
      subject: input.subject,
      text: input.text,
      html: htmlBody,
    });

    return {
      status: "sent",
      messageId: info.messageId,
      htmlBody,
    };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Unknown SMTP error",
      htmlBody,
    };
  }
}
