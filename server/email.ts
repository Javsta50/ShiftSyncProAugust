import nodemailer, { type Transporter } from "nodemailer";

// Any provider that offers SMTP works, e.g. SendPulse, Resend or Postmark
const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM } = process.env;
const port = Number(process.env.SMTP_PORT || 465);
const isDevelopment = process.env.NODE_ENV === "development";

export const isEmailConfigured = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASSWORD && EMAIL_FROM);

const transport: Transporter | null = isEmailConfigured
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      // Always encrypt: 465 starts encrypted, other ports must upgrade before logging in
      secure: port === 465,
      requireTLS: true,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
  : null;

if (!transport && !isDevelopment) {
  console.error("SMTP_HOST, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM must all be set: sign-up and password reset will not work.");
}

export async function sendEmail(message: { to: string; subject: string; text: string }): Promise<void> {
  if (transport) {
    await transport.sendMail({ from: EMAIL_FROM, ...message });
    return;
  }

  // Emails contain sign-in codes, so only ever print them in development
  if (!isDevelopment) {
    throw new Error("Email is not configured");
  }
  console.log(`\n--- Email (not sent, email is not configured) ---\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n---\n`);
}
