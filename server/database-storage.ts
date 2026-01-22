import { 
  users, type User, type InsertUser, 
  shifts, type Shift, type InsertShift,
  availability, type Availability, type InsertAvailability,
  swapRequests, type SwapRequest, type InsertSwapRequest,
  messages, type Message, type InsertMessage,
  favoriteClinicians, type FavoriteClinician, type InsertFavoriteClinician
} from "@shared/schema";
import { db } from "./db";
import { eq, and, between, or, sql, inArray, ne, isNull, not } from "drizzle-orm";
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
      tableName: 'session', // Match the existing session table
      createTableIfMissing: false, // Table already exists
      pruneSessionInterval: 60 * 15, // Prune expired sessions every 15 minutes
      schemaName: 'public'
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


  
  // Fetch users by hub, excluding the current user
  async getUsersByHub(hub: string | null, excludeUserId?: number): Promise<User[]> {
    try {
      console.log(`Getting users for hub: "${hub}", excluding user ID: ${excludeUserId}`);
      
      // Build and execute the query based on hub filter
      let result: User[];
      
      if (hub && hub !== "All Hubs" && hub !== null) {
        console.log(`Filtering by specific hub: "${hub}" - only returning users with exact hub match in profile`);
        if (excludeUserId) {
          result = await db.select().from(users)
            .where(and(
              eq(users.hub, hub as any), 
              ne(users.id, excludeUserId)
            ));
        } else {
          result = await db.select().from(users)
            .where(eq(users.hub, hub as any));
        }
      } else {
        console.log("Fetching users from all hubs - only including users with valid hub assignments");
        if (excludeUserId) {
          result = await db.select().from(users)
            .where(and(
              ne(users.id, excludeUserId),
              // Only include users with valid hub assignments (not null or empty)
              not(isNull(users.hub))
            ));
        } else {
          result = await db.select().from(users)
            .where(
              // Only include users with valid hub assignments (not null or empty)
              not(isNull(users.hub))
            );
        }
      }
      
      console.log(`Found ${result.length} users for hub "${hub}" (excluding user ${excludeUserId})`);
      
      // Debug: Log each user found with their hub information
      result.forEach(user => {
        console.log(`User: ID=${user.id}, Name=${user.firstName} ${user.lastName}, Profile Hub="${user.hub}", SwapUrgency=${user.swapUrgency || 'none'}`);
      });
      
      // For specific hub searches, strict filtering - never fall back to all users
      if (hub && hub !== "All Hubs" && hub !== "" && result.length === 0) {
        console.log(`No users found in hub "${hub}" with valid profile hub assignments - returning empty result`);
      }
      
      return result;
    } catch (error) {
      console.error("Error in getUsersByHub:", error);
      return [];
    }
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Automatically set hub to match paramedicBase if provided
    const userData = {
      ...insertUser,
      hub: insertUser.paramedicBase ? insertUser.paramedicBase as any : insertUser.hub
    };
    
    const result = await db.insert(users).values(userData).returning();
    return result[0];
  }
  
  // Helper function to map paramedic base to valid hub enum
  private mapParamedicBaseToHub(paramedicBase: string): string | null {
    const hubMapping: Record<string, string> = {
      "Coventry Hub": "Coventry Hub",
      "Dudley Hub": "Dudley Hub", 
      "Erdington Hub": "Erdington Hub",
      "Hollymoor Hub": "Hollymoor Hub",
      "Lichfield Hub": "Lichfield Hub",
      "Sandwell Hub": "Sandwell Hub",
      "Shrewsbury Hub": "Shrewsbury Hub",
      "Stafford Hub": "Stafford Hub",
      "Stoke Hub": "Stoke Hub",
      "Warwick Hub": "Warwick Hub",
      "Willenhall Hub": "Willenhall Hub",
      // Add common variations
      "coventry": "Coventry Hub",
      "dudley": "Dudley Hub",
      "erdington": "Erdington Hub", 
      "hollymoor": "Hollymoor Hub",
      "lichfield": "Lichfield Hub",
      "sandwell": "Sandwell Hub",
      "shrewsbury": "Shrewsbury Hub",
      "stafford": "Stafford Hub",
      "stoke": "Stoke Hub",
      "warwick": "Warwick Hub",
      "willenhall": "Willenhall Hub"
    };
    
    const normalizedBase = paramedicBase.toLowerCase().trim();
    const exactMatch = hubMapping[paramedicBase];
    const normalizedMatch = hubMapping[normalizedBase];
    
    return exactMatch || normalizedMatch || null;
  }

  // Update user profile
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    // Remove fields that shouldn't be updated via this method
    const { id: _, password, ...updateData } = userData;
    
    // Automatically sync hub with paramedicBase if paramedicBase is being updated
    if (updateData.paramedicBase) {
      const mappedHub = this.mapParamedicBaseToHub(updateData.paramedicBase);
      if (mappedHub) {
        updateData.hub = mappedHub as any;
      } else {
        // If no valid mapping found, set hub to null
        updateData.hub = null;
      }
    }
    
    const result = await db.update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
      
    return result[0];
  }

  async deleteUser(id: number): Promise<boolean> {
    try {
      // Delete all user-related data in the correct order (to respect foreign key constraints)
      
      // First, delete all messages in swap requests involving this user
      await db.execute(sql`
        DELETE FROM messages 
        WHERE swap_request_id IN (
          SELECT id FROM swap_requests 
          WHERE requester_id = ${id} OR responder_id = ${id}
        )
      `);
      
      // Delete all swap requests where user is requester or responder
      await db.delete(swapRequests)
        .where(or(eq(swapRequests.requesterId, id), eq(swapRequests.responderId, id)));
      
      // Delete all availability records for this user
      await db.delete(availability).where(eq(availability.userId, id));
      
      // Delete all shifts for this user
      await db.delete(shifts).where(eq(shifts.userId, id));
      
      // Finally, delete the user
      const result = await db.delete(users).where(eq(users.id, id));
      
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Error deleting user:", error);
      return false;
    }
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

  async getUserShiftDateRange(userId: number): Promise<{ minDate: Date | null, maxDate: Date | null }> {
    try {
      const userShifts = await db
        .select({ date: shifts.date })
        .from(shifts)
        .where(eq(shifts.userId, userId));
        
      if (userShifts.length === 0) {
        return { minDate: null, maxDate: null };
      }
      
      const dates = userShifts.map(shift => new Date(shift.date));
      const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
      const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
      
      return { minDate, maxDate };
    } catch (error) {
      console.error("Error getting user shift date range:", error);
      return { minDate: null, maxDate: null };
    }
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
    try {
      // First delete all messages for swap requests that reference this shift
      await db
        .delete(messages)
        .where(
          inArray(
            messages.swapRequestId,
            db
              .select({ id: swapRequests.id })
              .from(swapRequests)
              .where(eq(swapRequests.requesterShiftId, id))
          )
        );

      // Then delete all swap requests that reference this shift
      await db
        .delete(swapRequests)
        .where(eq(swapRequests.requesterShiftId, id));

      // Finally delete the shift
      const result = await db.delete(shifts).where(eq(shifts.id, id)).returning();
      return result.length > 0;
    } catch (error) {
      console.error("Error deleting shift:", error);
      return false;
    }
  }
  
  async clearShiftsByMonth(userId: number, year: number, month: number): Promise<number> {
    try {
      // Validate inputs
      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
        throw new Error("Invalid year or month parameters");
      }

      // JavaScript months are 0-indexed, but we accept 1-indexed months for user convenience
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0); // Last day of the month
      
      // First, get all shifts that will be deleted to find related swap requests
      const shiftsToDelete = await db
        .select({ id: shifts.id })
        .from(shifts)
        .where(
          and(
            eq(shifts.userId, userId),
            between(shifts.date, startDate, endDate)
          )
        );

      if (shiftsToDelete.length === 0) {
        return 0;
      }

      const shiftIds = shiftsToDelete.map(shift => shift.id);

      // Delete all messages for swap requests that reference these shifts
      await db
        .delete(messages)
        .where(
          inArray(
            messages.swapRequestId,
            db
              .select({ id: swapRequests.id })
              .from(swapRequests)
              .where(inArray(swapRequests.requesterShiftId, shiftIds))
          )
        );

      // Delete all swap requests that reference these shifts
      await db
        .delete(swapRequests)
        .where(inArray(swapRequests.requesterShiftId, shiftIds));

      // Now delete the shifts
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
    } catch (error) {
      console.error("Error clearing shifts by month:", error);
      throw new Error(`Failed to clear shifts for ${year}-${month}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  
  async clearShiftsByYear(userId: number, year: number): Promise<number> {
    try {
      // Validate inputs
      if (isNaN(year) || year < 1900 || year > 2100) {
        throw new Error("Invalid year parameter");
      }

      const startDate = new Date(year, 0, 1); // January 1st
      const endDate = new Date(year, 11, 31); // December 31st
      
      // First, get all shifts that will be deleted to find related swap requests
      const shiftsToDelete = await db
        .select({ id: shifts.id })
        .from(shifts)
        .where(
          and(
            eq(shifts.userId, userId),
            between(shifts.date, startDate, endDate)
          )
        );

      if (shiftsToDelete.length === 0) {
        return 0;
      }

      const shiftIds = shiftsToDelete.map(shift => shift.id);

      // Delete all messages for swap requests that reference these shifts
      await db
        .delete(messages)
        .where(
          inArray(
            messages.swapRequestId,
            db
              .select({ id: swapRequests.id })
              .from(swapRequests)
              .where(inArray(swapRequests.requesterShiftId, shiftIds))
          )
        );

      // Delete all swap requests that reference these shifts
      await db
        .delete(swapRequests)
        .where(inArray(swapRequests.requesterShiftId, shiftIds));

      // Now delete the shifts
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
    } catch (error) {
      console.error("Error clearing shifts by year:", error);
      throw new Error(`Failed to clear shifts for ${year}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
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

  async deleteSwapRequest(id: number): Promise<boolean> {
    try {
      // First delete all messages associated with this swap request
      await db.delete(messages).where(eq(messages.swapRequestId, id));
      
      // Then delete the swap request itself
      const result = await db.delete(swapRequests).where(eq(swapRequests.id, id)).returning();
      
      return result.length > 0;
    } catch (error) {
      console.error("Error deleting swap request:", error);
      return false;
    }
  }

  async markSwapAgreed(swapRequestId: number, userId: number): Promise<SwapRequest | undefined> {
    // First get the swap request to check if user is requester or responder
    const swapRequest = await this.getSwapRequest(swapRequestId);
    if (!swapRequest) {
      return undefined;
    }

    const now = new Date();
    let updateData: any = { updatedAt: now };

    // Check if user is requester or responder and set appropriate agreed field
    if (swapRequest.requesterId === userId) {
      updateData.requesterAgreed = true;
      updateData.requesterAgreedAt = now;
    } else if (swapRequest.responderId === userId) {
      updateData.responderAgreed = true;
      updateData.responderAgreedAt = now;
    } else {
      return undefined; // User is not part of this swap
    }

    const result = await db
      .update(swapRequests)
      .set(updateData)
      .where(eq(swapRequests.id, swapRequestId))
      .returning();

    const updatedSwap = result[0];

    // If both users have agreed, mark the swap as completed and close conflicting requests
    if (updatedSwap && updatedSwap.requesterAgreed && updatedSwap.responderAgreed) {
      const finalResult = await db
        .update(swapRequests)
        .set({ status: 'completed', updatedAt: now })
        .where(eq(swapRequests.id, swapRequestId))
        .returning();
      
      // Close all other pending/accepted requests for the same shift
      await this.closeConflictingSwapRequests(updatedSwap.requesterShiftId, swapRequestId);
      
      return finalResult[0];
    }

    return updatedSwap;
  }

  async markSwapUnAgreed(swapRequestId: number, userId: number): Promise<SwapRequest | undefined> {
    // First get the swap request to check if user is requester or responder
    const swapRequest = await this.getSwapRequest(swapRequestId);
    if (!swapRequest) {
      return undefined;
    }

    const now = new Date();
    let updateData: any = { updatedAt: now };

    // Check if user is requester or responder and set appropriate agreed field to false
    if (swapRequest.requesterId === userId) {
      updateData.requesterAgreed = false;
      updateData.requesterAgreedAt = null;
    } else if (swapRequest.responderId === userId) {
      updateData.responderAgreed = false;
      updateData.responderAgreedAt = null;
    } else {
      return undefined; // User is not part of this swap
    }

    // If the swap was completed, change it back to accepted status
    if (swapRequest.status === 'completed') {
      updateData.status = 'accepted';
    }

    const result = await db
      .update(swapRequests)
      .set(updateData)
      .where(eq(swapRequests.id, swapRequestId))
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

  async getUnreadMessageCount(userId: number): Promise<number> {
    try {
      // Use a single query with subquery to count unread messages
      const result = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM messages m
        INNER JOIN swap_requests sr ON m.swap_request_id = sr.id
        WHERE (sr.requester_id = ${userId} OR sr.responder_id = ${userId})
          AND m.sender_id != ${userId}
          AND m.is_read = false
      `);
      
      const count = result.rows?.[0]?.count;
      return parseInt(count as string) || 0;
    } catch (error) {
      console.error("Error getting unread message count:", error);
      return 0;
    }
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
    
    // Get all users who have rest days on the requested date
    const allPotentialMatches = await db
      .select({
        user: users,
        availability: availability
      })
      .from(availability)
      .innerJoin(users, eq(availability.userId, users.id))
      .where(
        and(
          // User has a rest day on requested day
          eq(availability.status, "rest"),
          // Match the day (ignoring time)
          sql`DATE(${availability.date}) = DATE(${sql.param(shiftDate)})`,
          // Not the same user
          ne(users.id, userId)
        )
      );
    
    // Now apply our matching rules (removed clinical grade restrictions)
    const results = [];
    
    for (const match of allPotentialMatches) {
      // 1. Filter out users who are not seeking swaps (red status)
      // Only include users with urgent swap status (green status)
      const isSeekingSwaps = match.user.swapUrgency === 'urgent';
      
      if (!isSeekingSwaps) continue;
      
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

  // Swap request locking methods
  async hasActiveSwapRequest(requesterId: number, responderId: number, shiftId: number): Promise<boolean> {
    const result = await db
      .select()
      .from(swapRequests)
      .where(
        and(
          eq(swapRequests.requesterId, requesterId),
          eq(swapRequests.responderId, responderId),
          eq(swapRequests.requesterShiftId, shiftId),
          inArray(swapRequests.status, ['pending', 'accepted'])
        )
      );
    return result.length > 0;
  }

  async hasActivePendingRequestForShift(shiftId: number): Promise<boolean> {
    const result = await db
      .select()
      .from(swapRequests)
      .where(
        and(
          eq(swapRequests.requesterShiftId, shiftId),
          inArray(swapRequests.status, ['pending', 'accepted'])
        )
      );
    return result.length > 0;
  }

  async closeConflictingSwapRequests(shiftId: number, excludeSwapRequestId: number): Promise<number> {
    const result = await db
      .update(swapRequests)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(
        and(
          eq(swapRequests.requesterShiftId, shiftId),
          ne(swapRequests.id, excludeSwapRequestId),
          inArray(swapRequests.status, ['pending', 'accepted'])
        )
      )
      .returning();
    return result.length;
  }

  // Favorite clinicians methods
  async getFavoritesByUserId(userId: number): Promise<FavoriteClinician[]> {
    return db.select().from(favoriteClinicians).where(eq(favoriteClinicians.userId, userId));
  }

  async addFavorite(userId: number, favoriteClinicianId: number): Promise<FavoriteClinician> {
    const result = await db.insert(favoriteClinicians).values({
      userId,
      favoriteClinician: favoriteClinicianId
    }).returning();
    return result[0];
  }

  async removeFavorite(userId: number, favoriteClinicianId: number): Promise<boolean> {
    const result = await db.delete(favoriteClinicians).where(
      and(
        eq(favoriteClinicians.userId, userId),
        eq(favoriteClinicians.favoriteClinician, favoriteClinicianId)
      )
    ).returning();
    return result.length > 0;
  }

  async isFavorite(userId: number, favoriteClinicianId: number): Promise<boolean> {
    const result = await db.select().from(favoriteClinicians).where(
      and(
        eq(favoriteClinicians.userId, userId),
        eq(favoriteClinicians.favoriteClinician, favoriteClinicianId)
      )
    );
    return result.length > 0;
  }
}