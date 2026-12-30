/**
 * Fills a development database with sample users, shifts, swap requests,
 * messages and favourites. Run with `npm run db:seed`.
 *
 * Safe to rerun: it replaces the seed users (seed.*@wmas.nhs.uk) and everything
 * attached to them, and leaves other accounts alone. Shift dates are relative
 * to today, so rerun it when the data gets stale.
 */
import "dotenv/config";
import bcrypt from "bcrypt";
import { inArray, like, or } from "drizzle-orm";
import { db, pool } from "../server/db";
import {
  availability, favoriteClinicians, messages, sessions, shifts, swapRequests, users,
} from "../shared/schema";

const PRODUCTION_ENDPOINT = "ep-tiny-hill-zafuh0q2";
const PASSWORD = "SeedPassword123";
const DAYS_BACK = 7;
const DAYS_AHEAD = 56;

type NewUser = typeof users.$inferInsert;
type NewShift = typeof shifts.$inferInsert;
type Shift = typeof shifts.$inferSelect;

// `offset` staggers everyone's rota so some people are off while others work
const people: (Pick<NewUser, "firstName" | "lastName" | "clinicalGrade" | "hub" | "swapUrgency" | "experience"> & { offset: number })[] = [
  { firstName: "Alice", lastName: "Morgan", clinicalGrade: "paramedic", hub: "Coventry Hub", swapUrgency: "urgent", experience: "8 years", offset: 0 },
  { firstName: "Ben", lastName: "Carter", clinicalGrade: "paramedic", hub: "Coventry Hub", swapUrgency: "urgent", experience: "5 years", offset: 4 },
  { firstName: "Chloe", lastName: "Patel", clinicalGrade: "technician", hub: "Coventry Hub", swapUrgency: "urgent", experience: "3 years", offset: 3 },
  { firstName: "Daniel", lastName: "Hughes", clinicalGrade: "student_paramedic", hub: "Coventry Hub", swapUrgency: "none", experience: "1 year", offset: 6 },
  { firstName: "Emma", lastName: "Walsh", clinicalGrade: "paramedic", hub: "Erdington Hub", swapUrgency: "urgent", experience: "12 years", offset: 5 },
  { firstName: "Farah", lastName: "Khan", clinicalGrade: "technician", hub: "Erdington Hub", swapUrgency: "urgent", experience: "4 years", offset: 1 },
  { firstName: "George", lastName: "Ellis", clinicalGrade: "paramedic", hub: "Stoke Hub", swapUrgency: "urgent", experience: "6 years", offset: 2 },
  { firstName: "Hannah", lastName: "Price", clinicalGrade: "student_paramedic", hub: "Stoke Hub", swapUrgency: "urgent", experience: "2 years", offset: 7 },
  { firstName: "Isaac", lastName: "Brown", clinicalGrade: "technician", hub: "Warwick Hub", swapUrgency: "none", experience: "7 years", offset: 0 },
  { firstName: "Jess", lastName: "Turner", clinicalGrade: "paramedic", hub: "Dudley Hub", swapUrgency: "not_available", experience: "10 years", offset: 4 },
];

function assertNotProduction() {
  const host = new URL(process.env.DATABASE_URL!).hostname;
  const branch = process.env.NEON_BRANCH;
  if (host.startsWith(PRODUCTION_ENDPOINT) || process.env.NODE_ENV === "production" || !branch || branch === "production") {
    throw new Error(`Refusing to seed ${host} (NEON_BRANCH=${branch ?? "unset"}): this script is for development databases only.`);
  }
  console.log(`Seeding ${host} (branch: ${branch})`);
}

const today = new Date();
const dayAt = (offset: number) =>
  new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + offset));

// Two days, two nights, four off
function buildRota(userId: number, person: (typeof people)[number]): NewShift[] {
  const rota: NewShift[] = [];
  for (let day = -DAYS_BACK; day <= DAYS_AHEAD; day++) {
    const position = (((day + person.offset) % 8) + 8) % 8;
    const base = { userId, date: dayAt(day), location: person.hub };
    if (position < 2) {
      rota.push({ ...base, shiftType: "day", startTime: "07:00", endTime: "19:00" });
    } else if (position < 4) {
      rota.push({ ...base, shiftType: "night", startTime: "19:00", endTime: "07:00" });
    } else {
      // The first day off follows a night shift, so it's never offered
      const offered = position > 4 && person.swapUrgency === "urgent";
      rota.push({ userId, date: dayAt(day), shiftType: "rest_day", restDayShiftInterest: offered });
    }
  }

  // People looking for swaps want cover for their first two shifts from next week on.
  // Like the calendar, this is an extra entry alongside the shift itself.
  if (person.swapUrgency === "urgent") {
    const wanted = rota.filter((s) => s.date >= dayAt(7) && s.shiftType !== "rest_day").slice(0, 2);
    rota.push(...wanted.map((s) => ({ ...s, shiftType: "seeking_coverage" as const })));
  }
  return rota;
}

async function seed() {
  assertNotProduction();
  const password = await bcrypt.hash(PASSWORD, 10);

  await db.transaction(async (tx) => {
    // Remove the previous seed, children first
    const old = (await tx.select({ id: users.id }).from(users).where(like(users.email, "seed.%@wmas.nhs.uk"))).map((u) => u.id);
    if (old.length) {
      const oldShifts = tx.select({ id: shifts.id }).from(shifts).where(inArray(shifts.userId, old));
      const oldSwaps = (await tx.select({ id: swapRequests.id }).from(swapRequests).where(or(
        inArray(swapRequests.requesterId, old),
        inArray(swapRequests.responderId, old),
        inArray(swapRequests.requesterShiftId, oldShifts),
      ))).map((s) => s.id);
      if (oldSwaps.length) {
        await tx.delete(messages).where(inArray(messages.swapRequestId, oldSwaps));
        await tx.delete(swapRequests).where(inArray(swapRequests.id, oldSwaps));
      }
      await tx.delete(favoriteClinicians).where(or(
        inArray(favoriteClinicians.userId, old),
        inArray(favoriteClinicians.favoriteClinician, old),
      ));
      await tx.delete(availability).where(inArray(availability.userId, old));
      await tx.delete(shifts).where(inArray(shifts.userId, old));
      // Log out the old seed users, whose ids no longer exist
      const openSessions = await tx.select().from(sessions);
      const stale = openSessions.filter((s) => old.includes((s.sess as { userId?: number }).userId ?? -1)).map((s) => s.sid);
      if (stale.length) await tx.delete(sessions).where(inArray(sessions.sid, stale));
      await tx.delete(users).where(inArray(users.id, old));
    }

    const created = await tx.insert(users).values(people.map(({ offset, ...person }, i) => {
      const email = `seed.${person.firstName}.${person.lastName}@wmas.nhs.uk`.toLowerCase();
      return {
        ...person,
        email,
        username: email,
        password,
        paramedicBase: person.hub,
        phoneNumber: `07700 9000${String(i + 10)}`, // Ofcom's range for fictional numbers
        activelySeekingSwaps: person.swapUrgency === "urgent",
      };
    })).returning();
    const byName = Object.fromEntries(created.map((u) => [u.firstName, u]));

    const allShifts = await tx.insert(shifts)
      .values(created.flatMap((user, i) => buildRota(user.id, people[i])))
      .returning();

    // Pair a requester's working shift with a day the responder has offered,
    // never using the same person on the same day twice
    const taken = new Set<string>();
    const pair = (requesterId: number, responderId: number): Shift => {
      const shift = allShifts.find((s) =>
        s.userId === requesterId && (s.shiftType === "day" || s.shiftType === "night") &&
        s.date >= dayAt(3) &&
        !taken.has(`${requesterId}:${+s.date}`) && !taken.has(`${responderId}:${+s.date}`) &&
        allShifts.some((r) => r.userId === responderId && +r.date === +s.date && r.shiftType === "rest_day" && r.restDayShiftInterest));
      if (!shift) throw new Error(`No swappable day for users ${requesterId} and ${responderId}`);
      taken.add(`${requesterId}:${+shift.date}`).add(`${responderId}:${+shift.date}`);
      return shift;
    };

    const swaps = [
      { from: "Alice", to: "Ben", status: "pending", talk: ["Hi Ben, any chance you could cover this shift for me?", "Possibly! Let me check and get back to you."] },
      { from: "Emma", to: "Alice", status: "pending", talk: ["Hi Alice, I saw you're free that day. Could you take this one?"] },
      { from: "Chloe", to: "Farah", status: "completed", talk: ["Could you cover this one? Happy to return the favour.", "Yes, that works for me.", "Brilliant, thank you!"] },
      { from: "George", to: "Hannah", status: "declined", talk: ["Would you be able to swap?", "Sorry, I've got plans that day."] },
      { from: "Ben", to: "George", status: "pending", talk: ["Hi George, are you able to take this shift?"] },
    ] as const;

    for (const swap of swaps) {
      const requester = byName[swap.from];
      const responder = byName[swap.to];
      const done = swap.status === "completed";
      const agreedAt = done ? new Date() : null;
      const offer = allShifts.find((s) => s.userId === responder.id && s.shiftType === "seeking_coverage");
      const [request] = await tx.insert(swapRequests).values({
        requesterId: requester.id,
        responderId: responder.id,
        requesterShiftId: pair(requester.id, responder.id).id,
        selectedResponderShiftIds: offer ? [offer.id] : [],
        agreedResponderShiftId: done ? offer?.id : null,
        status: swap.status,
        requesterAgreed: done,
        responderAgreed: done,
        requesterAgreedAt: agreedAt,
        responderAgreedAt: agreedAt,
        updatedAt: new Date(),
      }).returning();
      await tx.insert(messages).values(swap.talk.map((content, i) => ({
        swapRequestId: request.id,
        senderId: i % 2 === 0 ? requester.id : responder.id,
        content,
        createdAt: new Date(Date.now() - (swap.talk.length - i) * 60 * 60 * 1000),
        isRead: i < swap.talk.length - 1, // The latest message is unread
      })));
    }

    await tx.insert(favoriteClinicians).values(
      [["Alice", "Ben"], ["Alice", "Emma"], ["Chloe", "Farah"], ["George", "Hannah"]].map(([user, favourite]) => ({
        userId: byName[user].id,
        favoriteClinician: byName[favourite].id,
      })),
    );

    console.log(`Created ${created.length} users, ${allShifts.length} shifts and ${swaps.length} swap requests.`);
    console.table(created.map((u) => ({ email: u.email, grade: u.clinicalGrade, hub: u.hub, status: u.swapUrgency })));
    console.log(`Password for every seed user: ${PASSWORD}`);
  });
}

seed()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
