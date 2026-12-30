/**
 * Sends one email with the settings in .env, to check they work:
 *   npm run email:test -- you@example.com
 */
import "dotenv/config";
import { isEmailConfigured, sendEmail } from "../server/email";

const to = process.argv[2];

if (!to?.includes("@")) {
  console.error("Usage: npm run email:test -- you@example.com");
  process.exitCode = 1;
} else if (!isEmailConfigured) {
  console.error("Set SMTP_HOST, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM in .env first.");
  process.exitCode = 1;
} else {
  try {
    await sendEmail({
      to,
      subject: "ShiftSyncPro test email",
      text: "If you can read this, ShiftSyncPro can send email.",
    });
    console.log(`Accepted by ${process.env.SMTP_HOST} for ${to}. Check the inbox and junk folder.`);
  } catch (error) {
    console.error("Not sent:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
