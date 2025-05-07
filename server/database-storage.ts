import { 
  users, type User, type InsertUser, 
  shifts, type Shift, type InsertShift,
  availability, type Availability, type InsertAvailability,
  swapRequests, type SwapRequest, type InsertSwapRequest,
  messages, type Message, type InsertMessage
} from "@shared/schema";
import { db } from "./db";
import { eq, and, between, or, sql } from "drizzle-orm";
import { IStorage } from "./storage";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;
  
  constructor() {
    const PostgresSessionStore = connectPg(session);
    this.sessionStore = new PostgresSessionStore({ 
      pool,
      createTableIfMissing: true
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email));
    return result[0];
  }

  async getUserByParamedicId(paramedicId: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.paramedicId, paramedicId));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  // Shift methods
  async getShift(id: number): Promise<Shift | undefined> {
    const result = await db.select().from(shifts).where(eq(shifts.id, id));
    return result[0];
  }

  async getShiftsByUserId(userId: number): Promise<Shift[]> {
    return db.select().from(shifts).where(eq(shifts.userId, userId));
  }
  
  async getShiftsByUserIdAndDateRange(userId: number, startDate: Date, endDate: Date): Promise<Shift[]> {
    return db.select().from(shifts).where(
      and(
        eq(shifts.userId, userId),
        between(shifts.date, startDate, endDate)
      )
    );
  }

  async createShift(insertShift: InsertShift): Promise<Shift> {
    const result = await db.insert(shifts).values(insertShift).returning();
    return result[0];
  }

  async updateShift(id: number, shiftUpdate: Partial<InsertShift>): Promise<Shift | undefined> {
    const result = await db
      .update(shifts)
      .set(shiftUpdate)
      .where(eq(shifts.id, id))
      .returning();
    return result[0];
  }

  async deleteShift(id: number): Promise<boolean> {
    const result = await db.delete(shifts).where(eq(shifts.id, id)).returning();
    return result.length > 0;
  }

  // Availability methods
  async getAvailability(id: number): Promise<Availability | undefined> {
    const result = await db.select().from(availability).where(eq(availability.id, id));
    return result[0];
  }

  async getAvailabilityByUserId(userId: number): Promise<Availability[]> {
    return db.select().from(availability).where(eq(availability.userId, userId));
  }
  
  async getAvailabilityByUserIdAndDateRange(userId: number, startDate: Date, endDate: Date): Promise<Availability[]> {
    return db.select().from(availability).where(
      and(
        eq(availability.userId, userId),
        between(availability.date, startDate, endDate)
      )
    );
  }

  async createAvailability(insertAvailability: InsertAvailability): Promise<Availability> {
    const result = await db.insert(availability).values(insertAvailability).returning();
    return result[0];
  }

  async updateAvailability(id: number, availabilityUpdate: Partial<InsertAvailability>): Promise<Availability | undefined> {
    const result = await db
      .update(availability)
      .set(availabilityUpdate)
      .where(eq(availability.id, id))
      .returning();
    return result[0];
  }

  // Swap request methods
  async getSwapRequest(id: number): Promise<SwapRequest | undefined> {
    const result = await db.select().from(swapRequests).where(eq(swapRequests.id, id));
    return result[0];
  }

  async getSwapRequestsByUserId(userId: number): Promise<SwapRequest[]> {
    return db.select().from(swapRequests).where(
      or(
        eq(swapRequests.requesterId, userId),
        eq(swapRequests.responderId, userId)
      )
    );
  }

  async createSwapRequest(insertSwapRequest: InsertSwapRequest): Promise<SwapRequest> {
    const now = new Date();
    const result = await db.insert(swapRequests).values({
      ...insertSwapRequest,
      createdAt: now,
      updatedAt: now
    }).returning();
    return result[0];
  }

  async updateSwapRequest(id: number, swapRequestUpdate: Partial<InsertSwapRequest>): Promise<SwapRequest | undefined> {
    const result = await db
      .update(swapRequests)
      .set({
        ...swapRequestUpdate,
        updatedAt: new Date()
      })
      .where(eq(swapRequests.id, id))
      .returning();
    return result[0];
  }

  // Message methods
  async getMessage(id: number): Promise<Message | undefined> {
    const result = await db.select().from(messages).where(eq(messages.id, id));
    return result[0];
  }

  async getMessagesBySwapRequestId(swapRequestId: number): Promise<Message[]> {
    return db
      .select()
      .from(messages)
      .where(eq(messages.swapRequestId, swapRequestId))
      .orderBy(messages.createdAt);
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const result = await db.insert(messages).values(insertMessage).returning();
    return result[0];
  }

  async markMessageAsRead(id: number): Promise<Message | undefined> {
    const result = await db
      .update(messages)
      .set({ isRead: true })
      .where(eq(messages.id, id))
      .returning();
    return result[0];
  }

  // Special methods for finding potential swaps
  async findPotentialSwaps(userId: number, shiftId: number): Promise<{ user: User, availability: Availability }[]> {
    // Get the shift
    const shift = await this.getShift(shiftId);
    if (!shift) {
      return [];
    }
    
    // Get the user
    const user = await this.getUser(userId);
    if (!user) {
      return [];
    }
    
    // Get the shift date
    const shiftDate = new Date(shift.date);
    
    // Find users with the same clinical grade who have availability on this day
    const potentialMatches = await db
      .select({
        user: users,
        availability: availability
      })
      .from(availability)
      .innerJoin(users, eq(availability.userId, users.id))
      .where(
        and(
          eq(users.clinicalGrade, user.clinicalGrade),
          eq(availability.status, "available"),
          // Match the day (ignoring time)
          sql`DATE(${availability.date}) = DATE(${sql.param(shiftDate)})`
        )
      );
    
    return potentialMatches;
  }
}