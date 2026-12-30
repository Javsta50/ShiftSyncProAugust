/**
 * One-time codes that prove someone controls an email address, used for
 * sign-up and password reset.
 *
 * Each request gets its own id, which only the requesting browser knows. A code
 * works only with its own id, so a code emailed to someone can't confirm a
 * request that somebody else started with their address.
 */
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "crypto";
import { and, count, eq, gt, lt, max, sql } from "drizzle-orm";
import { emailCodes, type EmailCode } from "@shared/schema";
import { db } from "./db";

const MINUTE = 60 * 1000;
export const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;
const MAX_PER_HOUR = 5;

type Purpose = EmailCode["purpose"];

export class TooManyCodesError extends Error {
  constructor(public retryAfterSeconds: number) {
    super(
      retryAfterSeconds <= RESEND_SECONDS
        ? `Please wait ${retryAfterSeconds} seconds before asking for another code.`
        : "Too many codes requested for this email address. Please try again in an hour.",
    );
  }
}

// Keyed, so a leaked database can't be used to work out the six digits
const hashCode = (id: string, code: string) =>
  createHmac("sha256", process.env.SESSION_SECRET || "shiftsync-secret-key-2024").update(`${id}:${code}`).digest("hex");

export async function createCode(
  email: string,
  purpose: Purpose,
  signup: EmailCode["signup"] = null,
): Promise<{ id: string; code: string }> {
  const id = randomUUID();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const now = Date.now();

  await db.transaction(async (tx) => {
    // One request at a time per address, so the limits can't be raced
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${email}))`);
    await tx.delete(emailCodes).where(lt(emailCodes.createdAt, new Date(now - 60 * MINUTE)));

    const [recent] = await tx
      .select({ total: count(), latest: max(emailCodes.createdAt) })
      .from(emailCodes)
      .where(and(eq(emailCodes.email, email), eq(emailCodes.purpose, purpose)));
    const wait = recent.latest ? Math.ceil(RESEND_SECONDS - (now - recent.latest.getTime()) / 1000) : 0;
    if (wait > 0) throw new TooManyCodesError(wait);
    if (recent.total >= MAX_PER_HOUR) throw new TooManyCodesError(60 * 60);

    await tx.insert(emailCodes).values({
      id,
      email,
      purpose,
      signup,
      codeHash: hashCode(id, code),
      createdAt: new Date(now),
      expiresAt: new Date(now + CODE_MINUTES * MINUTE),
    });
  });

  return { id, code };
}

/** Returns the request if the code is right. Every call uses up an attempt. */
export async function checkCode(id: string, purpose: Purpose, code: string): Promise<EmailCode | null> {
  const [request] = await db
    .update(emailCodes)
    .set({ attempts: sql`${emailCodes.attempts} + 1` })
    .where(and(
      eq(emailCodes.id, id),
      eq(emailCodes.purpose, purpose),
      lt(emailCodes.attempts, MAX_ATTEMPTS),
      gt(emailCodes.expiresAt, new Date()),
    ))
    .returning();
  if (!request) return null;

  const matches = timingSafeEqual(Buffer.from(hashCode(id, code)), Buffer.from(request.codeHash));
  return matches ? request : null;
}

export async function deleteCode(id: string): Promise<void> {
  await db.delete(emailCodes).where(eq(emailCodes.id, id));
}
