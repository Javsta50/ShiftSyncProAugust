import { 
  users, type User, type InsertUser, 
  shifts, type Shift, type InsertShift,
  availability, type Availability, type InsertAvailability,
  swapRequests, type SwapRequest, type InsertSwapRequest,
  messages, type Message, type InsertMessage
} from "@shared/schema";
import { db } from "./db";
import { eq, and, between, or, sql, inArray, ne } from "drizzle-orm";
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
      tableName: 'session', // Match the table name we just created
      createTableIfMissing: true,
      pruneSessionInterval: 60 * 15 // Prune expired sessions every 15 minutes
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
  
  async updateLastLogin(userId: number): Promise<void> {
    await db.update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, userId));
  }

  async getUserByParamedicId(paramedicId: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.paramedicId, paramedicId));
    return result[0];
  }
  
  // Fetch users by hub, excluding the current user
  async getUsersByHub(hub: string, excludeUserId?: number): Promise<User[]> {
    let query;
    
    console.log(`Getting users for hub: "${hub}", excluding user ID: ${excludeUserId}`);
    
    if (hub === "" || hub === "All Hubs") {
      // Get all users if hub is empty or "All Hubs"
      console.log("Fetching users from all hubs");
      query = db.select().from(users);
    } else {
      // Get users from a specific hub
      console.log(`Fetching users from specific hub: "${hub}"`);
      // Use SQL instead of eq to avoid type issues
      query = db.select().from(users).where(sql`${users.hub} = ${hub}`);
    }
    
    let result = await query;
    console.log(`Found ${result.length} users before filtering`);
    
    // If excludeUserId is provided, filter out that user
    if (excludeUserId) {
      result = result.filter(user => user.id !== excludeUserId);
      console.log(`After excluding user ${excludeUserId}, ${result.length} users remain`);
    }
    
    // Log user details for debugging
    result.forEach(user => {
      console.log(`User: ID=${user.id}, Name=${user.firstName} ${user.lastName}, Hub=${user.hub}, SwapUrgency=${user.swapUrgency}`);
    });
    
    return result;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }
  
  // Update user profile
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    // Remove fields that shouldn't be updated via this method
    const { id: _, password, ...updateData } = userData;
    
    const result = await db.update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
      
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
  
  async clearShiftsByMonth(userId: number, year: number, month: number): Promise<number> {
    // JavaScript months are 0-indexed, but we accept 1-indexed months for user convenience
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0); // Last day of the month
    
    const result = await db
      .delete(shifts)
      .where(
        and(
          eq(shifts.userId, userId),
          between(shifts.date, startDate, endDate)
        )
      )
      .returning();
    
    return result.length;
  }
  
  async clearShiftsByYear(userId: number, year: number): Promise<number> {
    const startDate = new Date(year, 0, 1); // January 1st
    const endDate = new Date(year, 11, 31); // December 31st
    
    const result = await db
      .delete(shifts)
      .where(
        and(
          eq(shifts.userId, userId),
          between(shifts.date, startDate, endDate)
        )
      )
      .returning();
    
    return result.length;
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
  async findPotentialSwaps(userId: number, shiftId: number): Promise<{ user: User, availability: Availability, shift?: Shift }[]> {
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
    
    // Get all available users who are accepting swaps (based on swapUrgency)
    const allPotentialMatches = await db
      .select({
        user: users,
        availability: availability
      })
      .from(availability)
      .innerJoin(users, eq(availability.userId, users.id))
      .where(
        and(
          // User is accepting swaps (swapUrgency is not "none")
          ne(users.swapUrgency, "none"),
          // User has availability on requested day
          eq(availability.status, "available"),
          // Match the day (ignoring time)
          sql`DATE(${availability.date}) = DATE(${sql.param(shiftDate)})`,
          // Not the same user
          ne(users.id, userId)
        )
      );
    
    // Now apply our matching rules
    const results = [];
    
    for (const match of allPotentialMatches) {
      // 1. Apply clinical grade matching rules
      let isGradeCompatible = false;
      
      if (user.clinicalGrade === 'paramedic' && match.user.clinicalGrade === 'paramedic') {
        isGradeCompatible = true; // Paramedics can only match with other paramedics
      } else if (user.clinicalGrade === 'technician' && match.user.clinicalGrade === 'technician') {
        isGradeCompatible = true; // Technicians can match with technicians
      } else if (user.clinicalGrade === 'student_paramedic' && 
                (match.user.clinicalGrade === 'technician' || match.user.clinicalGrade === 'student_paramedic')) {
        isGradeCompatible = true; // Student paramedics can match with technicians or other student paramedics
      }
      
      if (!isGradeCompatible) continue;
      
      // 2. Check if the user had a night shift the day before the requested swap day
      const previousDay = new Date(shiftDate);
      previousDay.setDate(previousDay.getDate() - 1);
      
      const nightShifts = await db
        .select()
        .from(shifts)
        .where(
          and(
            eq(shifts.userId, match.user.id),
            eq(shifts.shiftType, "night"),
            sql`DATE(${shifts.date}) = DATE(${sql.param(previousDay)})`
          )
        );
      
      // If user was NOT on a night shift the day before, they're eligible
      if (nightShifts.length === 0) {
        results.push(match);
      }
    }
    
    return results;
  }
}