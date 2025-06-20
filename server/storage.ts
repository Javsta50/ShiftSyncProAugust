import { 
  users, type User, type InsertUser, 
  shifts, type Shift, type InsertShift,
  availability, type Availability, type InsertAvailability,
  swapRequests, type SwapRequest, type InsertSwapRequest,
  messages, type Message, type InsertMessage
} from "@shared/schema";
import { DatabaseStorage } from "./database-storage";
import session from "express-session";
import memorystore from "memorystore";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByParamedicId(paramedicId: string): Promise<User | undefined>;
  getUsersByHub(hub: string | null, excludeUserId?: number): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, userData: Partial<User>): Promise<User | undefined>;
  updateLastLogin(userId: number): Promise<void>;
  deleteUser(id: number): Promise<boolean>;
  
  // Email verification methods
  setEmailVerificationToken(userId: number, token: string, expires: Date): Promise<void>;
  getUserByVerificationToken(token: string): Promise<User | undefined>;
  verifyUserEmail(userId: number): Promise<void>;
  setPasswordResetToken(userId: number, token: string, expires: Date): Promise<void>;
  getUserByPasswordResetToken(token: string): Promise<User | undefined>;
  resetUserPassword(userId: number, hashedPassword: string): Promise<void>;
  
  // Shift methods
  getShift(id: number): Promise<Shift | undefined>;
  getShiftsByUserId(userId: number): Promise<Shift[]>;
  getShiftsByUserIdAndDateRange(userId: number, startDate: Date, endDate: Date): Promise<Shift[]>;
  getUserShiftDateRange(userId: number): Promise<{ minDate: Date | null, maxDate: Date | null }>;
  createShift(shift: InsertShift): Promise<Shift>;
  updateShift(id: number, shift: Partial<InsertShift>): Promise<Shift | undefined>;
  deleteShift(id: number): Promise<boolean>;
  clearShiftsByMonth(userId: number, year: number, month: number): Promise<number>; // Returns count of deleted shifts
  clearShiftsByYear(userId: number, year: number): Promise<number>; // Returns count of deleted shifts
  
  // Availability methods
  getAvailability(id: number): Promise<Availability | undefined>;
  getAvailabilityByUserId(userId: number): Promise<Availability[]>;
  getAvailabilityByUserIdAndDateRange(userId: number, startDate: Date, endDate: Date): Promise<Availability[]>;
  createAvailability(availability: InsertAvailability): Promise<Availability>;
  updateAvailability(id: number, availability: Partial<InsertAvailability>): Promise<Availability | undefined>;
  
  // Swap request methods
  getSwapRequest(id: number): Promise<SwapRequest | undefined>;
  getSwapRequestsByUserId(userId: number): Promise<SwapRequest[]>;
  createSwapRequest(swapRequest: InsertSwapRequest): Promise<SwapRequest>;
  updateSwapRequest(id: number, swapRequest: Partial<InsertSwapRequest>): Promise<SwapRequest | undefined>;
  deleteSwapRequest(id: number): Promise<boolean>;
  markSwapAgreed(swapRequestId: number, userId: number): Promise<SwapRequest | undefined>;
  markSwapUnAgreed(swapRequestId: number, userId: number): Promise<SwapRequest | undefined>;
  
  // Message methods
  getMessage(id: number): Promise<Message | undefined>;
  getMessagesBySwapRequestId(swapRequestId: number): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  markMessageAsRead(id: number): Promise<Message | undefined>;
  getUnreadMessageCount(userId: number): Promise<number>;
  
  // Special methods
  findPotentialSwaps(userId: number, shiftId: number): Promise<{ user: User, availability: Availability }[]>;
  
  // Session store for authentication
  sessionStore: any;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private shifts: Map<number, Shift>;
  private availabilities: Map<number, Availability>;
  private swapRequests: Map<number, SwapRequest>;
  private messages: Map<number, Message>;
  
  private userIdCounter: number;
  private shiftIdCounter: number;
  private availabilityIdCounter: number;
  private swapRequestIdCounter: number;
  private messageIdCounter: number;
  
  public sessionStore: any;

  constructor() {
    this.users = new Map();
    this.shifts = new Map();
    this.availabilities = new Map();
    this.swapRequests = new Map();
    this.messages = new Map();
    
    this.userIdCounter = 1;
    this.shiftIdCounter = 1;
    this.availabilityIdCounter = 1;
    this.swapRequestIdCounter = 1;
    this.messageIdCounter = 1;
    
    // Create in-memory session store
    const MemoryStore = memorystore(session);
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000 // prune expired entries every 24h
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async getUserByParamedicId(paramedicId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.paramedicId === paramedicId);
  }
  
  async getUsersByHub(hub: string | null, excludeUserId?: number): Promise<User[]> {
    return Array.from(this.users.values())
      .filter(user => 
        user.hub === hub && 
        (!excludeUserId || user.id !== excludeUserId)
      );
  }
  
  async updateLastLogin(userId: number): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.lastLoginAt = new Date();
      this.users.set(userId, user);
    }
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userIdCounter++;
    const now = new Date();
    const user: User = { ...insertUser, id, createdAt: now };
    this.users.set(id, user);
    return user;
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) {
      return undefined;
    }
    
    // Remove fields that shouldn't be updated via this method
    const { id: _, password, ...updateData } = userData;
    
    // Update the user with new data
    const updatedUser = { ...user, ...updateData };
    this.users.set(id, updatedUser);
    
    return updatedUser;
  }

  async deleteUser(id: number): Promise<boolean> {
    // Delete all user-related data before deleting the user
    
    // Delete all shifts for this user
    const userShifts = Array.from(this.shifts.entries()).filter(([_, shift]) => shift.userId === id);
    userShifts.forEach(([shiftId, _]) => this.shifts.delete(shiftId));
    
    // Delete all availability records for this user
    const userAvailabilities = Array.from(this.availabilities.entries()).filter(([_, availability]) => availability.userId === id);
    userAvailabilities.forEach(([availabilityId, _]) => this.availabilities.delete(availabilityId));
    
    // Delete all swap requests where user is requester or responder
    const userSwapRequests = Array.from(this.swapRequests.entries()).filter(([_, swapRequest]) => 
      swapRequest.requesterId === id || swapRequest.responderId === id
    );
    
    // For each swap request, delete associated messages first
    userSwapRequests.forEach(([swapRequestId, _]) => {
      const swapMessages = Array.from(this.messages.entries()).filter(([_, message]) => message.swapRequestId === swapRequestId);
      swapMessages.forEach(([messageId, _]) => this.messages.delete(messageId));
      this.swapRequests.delete(swapRequestId);
    });
    
    // Delete any remaining messages sent by this user
    const userMessages = Array.from(this.messages.entries()).filter(([_, message]) => message.senderId === id);
    userMessages.forEach(([messageId, _]) => this.messages.delete(messageId));
    
    // Finally, delete the user
    return this.users.delete(id);
  }

  // Shift methods
  async getShift(id: number): Promise<Shift | undefined> {
    return this.shifts.get(id);
  }

  async getShiftsByUserId(userId: number): Promise<Shift[]> {
    return Array.from(this.shifts.values()).filter(shift => shift.userId === userId);
  }

  async getShiftsByUserIdAndDateRange(userId: number, startDate: Date, endDate: Date): Promise<Shift[]> {
    return Array.from(this.shifts.values()).filter(shift => {
      const shiftDate = new Date(shift.date);
      return shift.userId === userId && shiftDate >= startDate && shiftDate <= endDate;
    });
  }

  async getUserShiftDateRange(userId: number): Promise<{ minDate: Date | null, maxDate: Date | null }> {
    const userShifts = Array.from(this.shifts.values()).filter(shift => shift.userId === userId);
    
    if (userShifts.length === 0) {
      return { minDate: null, maxDate: null };
    }
    
    const dates = userShifts.map(shift => new Date(shift.date));
    const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
    
    return { minDate, maxDate };
  }

  async createShift(insertShift: InsertShift): Promise<Shift> {
    const id = this.shiftIdCounter++;
    const shift: Shift = { ...insertShift, id };
    this.shifts.set(id, shift);
    return shift;
  }

  async updateShift(id: number, shiftUpdate: Partial<InsertShift>): Promise<Shift | undefined> {
    const shift = this.shifts.get(id);
    if (!shift) return undefined;
    
    const updatedShift = { ...shift, ...shiftUpdate };
    this.shifts.set(id, updatedShift);
    return updatedShift;
  }

  async deleteShift(id: number): Promise<boolean> {
    return this.shifts.delete(id);
  }

  async clearShiftsByMonth(userId: number, year: number, month: number): Promise<number> {
    let deletedCount = 0;
    const targetMonth = month - 1; // JavaScript months are 0-indexed (0-11)
    
    // Iterate through all shifts and delete those in the specified month and year
    for (const [shiftId, shift] of this.shifts.entries()) {
      if (shift.userId === userId) {
        const shiftDate = new Date(shift.date);
        if (shiftDate.getFullYear() === year && shiftDate.getMonth() === targetMonth) {
          this.shifts.delete(shiftId);
          deletedCount++;
        }
      }
    }
    
    return deletedCount;
  }
  
  async clearShiftsByYear(userId: number, year: number): Promise<number> {
    let deletedCount = 0;
    
    // Iterate through all shifts and delete those in the specified year
    for (const [shiftId, shift] of this.shifts.entries()) {
      if (shift.userId === userId) {
        const shiftDate = new Date(shift.date);
        if (shiftDate.getFullYear() === year) {
          this.shifts.delete(shiftId);
          deletedCount++;
        }
      }
    }
    
    return deletedCount;
  }

  // Availability methods
  async getAvailability(id: number): Promise<Availability | undefined> {
    return this.availabilities.get(id);
  }

  async getAvailabilityByUserId(userId: number): Promise<Availability[]> {
    return Array.from(this.availabilities.values()).filter(availability => availability.userId === userId);
  }

  async getAvailabilityByUserIdAndDateRange(userId: number, startDate: Date, endDate: Date): Promise<Availability[]> {
    return Array.from(this.availabilities.values()).filter(availability => {
      const availabilityDate = new Date(availability.date);
      return availability.userId === userId && availabilityDate >= startDate && availabilityDate <= endDate;
    });
  }

  async createAvailability(insertAvailability: InsertAvailability): Promise<Availability> {
    const id = this.availabilityIdCounter++;
    const availability: Availability = { ...insertAvailability, id };
    this.availabilities.set(id, availability);
    return availability;
  }

  async updateAvailability(id: number, availabilityUpdate: Partial<InsertAvailability>): Promise<Availability | undefined> {
    const availability = this.availabilities.get(id);
    if (!availability) return undefined;
    
    const updatedAvailability = { ...availability, ...availabilityUpdate };
    this.availabilities.set(id, updatedAvailability);
    return updatedAvailability;
  }

  // Swap request methods
  async getSwapRequest(id: number): Promise<SwapRequest | undefined> {
    return this.swapRequests.get(id);
  }

  async getSwapRequestsByUserId(userId: number): Promise<SwapRequest[]> {
    return Array.from(this.swapRequests.values()).filter(
      request => request.requesterId === userId || request.responderId === userId
    );
  }

  async createSwapRequest(insertSwapRequest: InsertSwapRequest): Promise<SwapRequest> {
    const id = this.swapRequestIdCounter++;
    const now = new Date();
    const swapRequest: SwapRequest = { 
      ...insertSwapRequest, 
      id, 
      createdAt: now,
      updatedAt: now
    };
    this.swapRequests.set(id, swapRequest);
    return swapRequest;
  }

  async updateSwapRequest(id: number, swapRequestUpdate: Partial<InsertSwapRequest>): Promise<SwapRequest | undefined> {
    const swapRequest = this.swapRequests.get(id);
    if (!swapRequest) return undefined;
    
    const now = new Date();
    const updatedSwapRequest = { 
      ...swapRequest, 
      ...swapRequestUpdate,
      updatedAt: now
    };
    this.swapRequests.set(id, updatedSwapRequest);
    return updatedSwapRequest;
  }

  async deleteSwapRequest(id: number): Promise<boolean> {
    // First delete all messages associated with this swap request
    const messagesToDelete = Array.from(this.messages.values()).filter(
      message => message.swapRequestId === id
    );
    
    messagesToDelete.forEach(message => {
      this.messages.delete(message.id);
    });
    
    // Then delete the swap request itself
    return this.swapRequests.delete(id);
  }

  async markSwapAgreed(swapRequestId: number, userId: number): Promise<SwapRequest | undefined> {
    const swapRequest = this.swapRequests.get(swapRequestId);
    if (!swapRequest) return undefined;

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

    const updatedSwapRequest = { ...swapRequest, ...updateData };
    this.swapRequests.set(swapRequestId, updatedSwapRequest);

    // If both users have agreed, mark the swap as completed
    if (updatedSwapRequest.requesterAgreed && updatedSwapRequest.responderAgreed) {
      const finalSwapRequest = { ...updatedSwapRequest, status: 'completed' as const, updatedAt: now };
      this.swapRequests.set(swapRequestId, finalSwapRequest);
      return finalSwapRequest;
    }

    return updatedSwapRequest;
  }

  async markSwapUnAgreed(swapRequestId: number, userId: number): Promise<SwapRequest | undefined> {
    const swapRequest = this.swapRequests.get(swapRequestId);
    if (!swapRequest) {
      return undefined;
    }

    if (swapRequest.requesterId !== userId && swapRequest.responderId !== userId) {
      return undefined; // User is not part of this swap
    }

    const now = new Date();
    
    // Check if user is requester or responder and set appropriate agreed field to false
    if (swapRequest.requesterId === userId) {
      swapRequest.requesterAgreed = false;
      swapRequest.requesterAgreedAt = null;
    } else if (swapRequest.responderId === userId) {
      swapRequest.responderAgreed = false;
      swapRequest.responderAgreedAt = null;
    }

    // If the swap was completed, change it back to accepted status
    if (swapRequest.status === 'completed') {
      swapRequest.status = 'accepted';
    }

    swapRequest.updatedAt = now;
    this.swapRequests.set(swapRequestId, swapRequest);
    return swapRequest;
  }

  // Message methods
  async getMessage(id: number): Promise<Message | undefined> {
    return this.messages.get(id);
  }

  async getMessagesBySwapRequestId(swapRequestId: number): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.swapRequestId === swapRequestId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = this.messageIdCounter++;
    const now = new Date();
    const message: Message = { ...insertMessage, id, createdAt: now };
    this.messages.set(id, message);
    return message;
  }

  async markMessageAsRead(id: number): Promise<Message | undefined> {
    const message = this.messages.get(id);
    if (!message) return undefined;
    
    const updatedMessage = { ...message, isRead: true };
    this.messages.set(id, updatedMessage);
    return updatedMessage;
  }

  async getUnreadMessageCount(userId: number): Promise<number> {
    // Find all swap requests where this user is involved
    const userSwapRequests = Array.from(this.swapRequests.values())
      .filter(sr => sr.requesterId === userId || sr.responderId === userId);
    
    // Count unread messages from these swap requests where the user is not the sender
    let unreadCount = 0;
    for (const swapRequest of userSwapRequests) {
      const messages = Array.from(this.messages.values())
        .filter(msg => msg.swapRequestId === swapRequest.id && msg.senderId !== userId && !msg.isRead);
      unreadCount += messages.length;
    }
    
    return unreadCount;
  }

  // Special methods for finding potential swaps
  async findPotentialSwaps(userId: number, shiftId: number): Promise<{ user: User, availability: Availability }[]> {
    const userShift = this.shifts.get(shiftId);
    if (!userShift || userShift.userId !== userId) return [];
    
    const userRequesting = this.users.get(userId);
    if (!userRequesting) return [];
    
    // Find users with the same clinical grade
    const sameGradeUsers = Array.from(this.users.values())
      .filter(user => user.id !== userId && user.clinicalGrade === userRequesting.clinicalGrade);
    
    const shiftDate = new Date(userShift.date);
    const potentialMatches: { user: User, availability: Availability }[] = [];
    
    // Find availabilities that match the shift date
    for (const user of sameGradeUsers) {
      const userAvailabilities = Array.from(this.availabilities.values())
        .filter(availability => {
          const availDate = new Date(availability.date);
          return (
            availability.userId === user.id && 
            availability.status === "rest" &&
            availDate.getFullYear() === shiftDate.getFullYear() &&
            availDate.getMonth() === shiftDate.getMonth() &&
            availDate.getDate() === shiftDate.getDate()
          );
        });
      
      for (const availability of userAvailabilities) {
        potentialMatches.push({ user, availability });
      }
    }
    
    return potentialMatches;
  }
}

// Use Database storage always to ensure we're querying the database for rest days
export const storage = new DatabaseStorage();
