import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Anything that can send an email. Services depend on this, not on nodemailer. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Development fallback: prints the email in the terminal so no mail account is needed. */
class ConsoleMailer implements Mailer {
  async send(message: MailMessage): Promise<void> {
    console.info(`\n[mail:dev] To: ${message.to}\n[mail:dev] Subject: ${message.subject}\n${message.text}\n`);
  }
}

class SmtpMailer implements Mailer {
  constructor(
    private readonly transporter: Transporter,
    private readonly from: string,
  ) {}

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}

function createMailer(): Mailer {
  if (!env.SMTP_HOST) {
    return new ConsoleMailer();
  }
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return new SmtpMailer(transporter, env.MAIL_FROM ?? `Event Scheduling <${env.SMTP_USER}>`);
}

export const mailer: Mailer = createMailer();
