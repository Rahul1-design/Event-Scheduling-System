import { CODE_TTL_MS } from "../../lib/verificationCode";

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

/** Names come from users, so they must never be placed in HTML unescaped. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function verificationEmail(name: string, code: string): EmailContent {
  const minutes = CODE_TTL_MS / 60_000;
  const safeName = escapeHtml(name);

  return {
    subject: `Your Event Scheduling verification code: ${code}`,
    text: [
      `Hi ${name},`,
      "",
      `Your verification code is ${code}.`,
      `It expires in ${minutes} minutes.`,
      "",
      "If you did not create an account, you can ignore this email.",
    ].join("\n"),
    html: `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#eef3f9;font-family:Arial,Helvetica,sans-serif;color:#14233b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
      <tr><td>
        <p style="margin:0 0 8px;font-size:14px;color:#5b6b82;">Event Scheduling</p>
        <h1 style="margin:0 0 16px;font-size:22px;">Verify your email</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:22px;">Hi ${safeName}, enter this code to finish creating your account.</p>
        <p style="margin:0 0 20px;font-size:34px;font-weight:700;letter-spacing:8px;color:#244b7a;">${code}</p>
        <p style="margin:0;font-size:13px;line-height:20px;color:#5b6b82;">The code expires in ${minutes} minutes. If you did not create an account, you can ignore this email.</p>
      </td></tr>
    </table>
  </body>
</html>`,
  };
}
