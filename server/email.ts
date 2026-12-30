import nodemailer, { type Transporter, type TransportOptions } from "nodemailer";

// Any provider that offers SMTP works, e.g. Resend, Postmark or Amazon SES
const { SMTP_URL, EMAIL_FROM } = process.env;
const isDevelopment = process.env.NODE_ENV === "development";

const transport: Transporter | null = SMTP_URL && EMAIL_FROM
  ? nodemailer.createTransport({
      url: SMTP_URL,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    } as TransportOptions)
  : null;

if (!transport && !isDevelopment) {
  console.error("SMTP_URL and EMAIL_FROM are not set: sign-up and password reset will not work.");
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
  console.log(`\n--- Email (not sent, no SMTP_URL) ---\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n---\n`);
}
