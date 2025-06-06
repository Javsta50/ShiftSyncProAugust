import { pgTable, text, serial, integer, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Define enums
export const userRoleEnum = pgEnum("user_role", ["student_paramedic", "technician", "paramedic"]);
export const shiftTypeEnum = pgEnum("shift_type", ["day", "night", "rest_day", "annual_leave", "seeking_coverage"]);
export const swapStatusEnum = pgEnum("swap_status", ["pending", "accepted", "declined", "completed", "cancelled"]);
export const availabilityEnum = pgEnum("availability", ["available", "unavailable", "rest"]);
export const swapUrgencyEnum = pgEnum("swap_urgency", ["urgent", "none", "not_available"]);
export const hubEnum = pgEnum("hub", [
  "Coventry Hub",
  "Dudley Hub",
  "Erdington Hub",
  "Hollymoor Hub",
  "Lichfield Hub",
  "Sandwell Hub",
  "Shrewsbury Hub",
  "Stafford Hub",
  "Stoke Hub",
  "Warwick Hub",
  "Willenhall Hub"
]);

// Users table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  paramedicId: text("paramedic_id").notNull().unique(),
  clinicalGrade: userRoleEnum("clinical_grade").notNull(),
  paramedicBase: text("paramedic_base"),
  hub: hubEnum("hub"),
  phoneNumber: text("phone_number"),
  experience: text("experience"),
  activelySeekingSwaps: boolean("actively_seeking_swaps").default(false),
  swapUrgency: swapUrgencyEnum("swap_urgency").default("none"),
  swapKarma: integer("swap_karma").default(100), // Starting karma score
  karmaLevel: text("karma_level").default("Bronze"), // Bronze, Silver, Gold, Platinum, Diamond
  totalSwapsOffered: integer("total_swaps_offered").default(0),
  totalSwapsAccepted: integer("total_swaps_accepted").default(0),
  totalSwapsCompleted: integer("total_swaps_completed").default(0),
  helpfulnessRating: integer("helpfulness_rating").default(0), // Average rating from other users
  responseTimeAvg: integer("response_time_avg").default(0), // Average response time in hours
  createdAt: timestamp("created_at").defaultNow(),
  lastLoginAt: timestamp("last_login_at"),
});

// Shifts table
export const shifts = pgTable("shifts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  date: timestamp("date").notNull(),
  shiftType: shiftTypeEnum("shift_type").notNull(),
  startTime: text("start_time"),
  endTime: text("end_time"),
  location: text("location"),
  isProtected: boolean("is_protected").default(false),
  notes: text("notes"),
  restDayShiftInterest: boolean("rest_day_shift_interest").default(false),
});

// Availability table
export const availability = pgTable("user_availability", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  date: timestamp("date").notNull(),
  status: availabilityEnum("status").notNull().default("unavailable"),
});

// Swap requests table
export const swapRequests = pgTable("swap_requests", {
  id: serial("id").primaryKey(),
  requesterId: integer("requester_id").notNull().references(() => users.id),
  responderId: integer("responder_id").references(() => users.id),
  requesterShiftId: integer("requester_shift_id").notNull().references(() => shifts.id),
  responderAvailabilityId: integer("responder_availability_id").references(() => availability.id),
  status: swapStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at"),
  grsSubmitted: boolean("grs_submitted").default(false),
  grsApproved: boolean("grs_approved").default(false),
  requesterAgreed: boolean("requester_agreed").default(false),
  responderAgreed: boolean("responder_agreed").default(false),
  requesterAgreedAt: timestamp("requester_agreed_at"),
  responderAgreedAt: timestamp("responder_agreed_at"),
  karmaAwarded: integer("karma_awarded").default(0), // Karma points awarded for this swap
  responseTime: integer("response_time"), // Time to respond in hours
  helpfulnessRating: integer("helpfulness_rating"), // 1-5 rating of how helpful the responder was
  ratedByRequester: boolean("rated_by_requester").default(false),
});

// Messages table
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  swapRequestId: integer("swap_request_id").notNull().references(() => swapRequests.id),
  senderId: integer("sender_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  isRead: boolean("is_read").default(false),
});

// Karma transactions table to track all karma changes
export const karmaTransactions = pgTable("karma_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  swapRequestId: integer("swap_request_id").references(() => swapRequests.id),
  karmaChange: integer("karma_change").notNull(), // Positive or negative karma change
  reason: text("reason").notNull(), // "swap_completed", "helpful_response", "quick_response", "rating_received", etc.
  description: text("description"), // Human-readable description
  createdAt: timestamp("created_at").defaultNow(),
});

// Sessions table for persistent authentication
export const sessions = pgTable("sessions", {
  sid: text("sid").primaryKey(),
  sess: text("sess").notNull(),
  expire: timestamp("expire", { mode: 'date' }).notNull(),
});

// Create insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });

// Create shift schema with custom date parsing
export const insertShiftSchema = createInsertSchema(shifts)
  .omit({ id: true })
  .transform((data) => {
    // Ensure date is a Date object
    if (data.date && !(data.date instanceof Date)) {
      // If it's a string ISO date or date string, convert to Date
      data.date = new Date(data.date);
    }
    return data;
  });

export const insertAvailabilitySchema = createInsertSchema(availability)
  .omit({ id: true })
  .transform((data) => {
    // Ensure date is a Date object
    if (data.date && !(data.date instanceof Date)) {
      // If it's a string ISO date or date string, convert to Date
      data.date = new Date(data.date);
    }
    return data;
  });

export const insertSwapRequestSchema = createInsertSchema(swapRequests).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });

// Create login schema
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

// Hub selection schema
export const hubSelectionSchema = z.object({
  hub: z.enum([
    "Coventry Hub", 
    "Dudley Hub", 
    "Erdington Hub", 
    "Hollymoor Hub", 
    "Lichfield Hub", 
    "Sandwell Hub", 
    "Shrewsbury Hub", 
    "Stafford Hub", 
    "Stoke Hub", 
    "Warwick Hub", 
    "Willenhall Hub"
  ])
});

// Define types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Shift = typeof shifts.$inferSelect;
export type InsertShift = z.infer<typeof insertShiftSchema>;
export type Availability = typeof availability.$inferSelect;
export type InsertAvailability = z.infer<typeof insertAvailabilitySchema>;
export type SwapRequest = typeof swapRequests.$inferSelect;
export type InsertSwapRequest = z.infer<typeof insertSwapRequestSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Login = z.infer<typeof loginSchema>;
export type HubSelection = z.infer<typeof hubSelectionSchema>;
