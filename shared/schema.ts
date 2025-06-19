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
  "Bromsgrove Hub",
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
  emailVerified: boolean("email_verified").default(false),
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpires: timestamp("email_verification_expires"),
  passwordResetToken: text("password_reset_token"),
  passwordResetExpires: timestamp("password_reset_expires"),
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

// Sessions table for persistent authentication
export const sessions = pgTable("sessions", {
  sid: text("sid").primaryKey(),
  sess: text("sess").notNull(),
  expire: timestamp("expire", { mode: 'date' }).notNull(),
});

// Create insert schemas with NHS email validation
export const insertUserSchema = createInsertSchema(users)
  .omit({ 
    id: true, 
    createdAt: true, 
    emailVerified: true, 
    emailVerificationToken: true, 
    emailVerificationExpires: true,
    passwordResetToken: true,
    passwordResetExpires: true,
    lastLoginAt: true
  })
  .extend({
    email: z.string()
      .email("Invalid email address")
      .refine(
        (email) => email.endsWith("@wmas.nhs.uk"),
        "Only NHS WMAS email addresses (@wmas.nhs.uk) are allowed"
      ),
    password: z.string().min(6, "Password must be at least 6 characters"),
  });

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

// NHS email validation schema
export const nhsEmailSchema = z.object({
  email: z.string()
    .email("Invalid email address")
    .refine(
      (email) => email.endsWith("@wmas.nhs.uk"),
      "Only NHS WMAS email addresses (@wmas.nhs.uk) are allowed"
    ),
});

// Email verification schemas
export const emailVerificationSchema = z.object({
  token: z.string().min(1, "Verification token is required"),
});

export const resendVerificationSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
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
export type NhsEmail = z.infer<typeof nhsEmailSchema>;
export type EmailVerification = z.infer<typeof emailVerificationSchema>;
export type ResendVerification = z.infer<typeof resendVerificationSchema>;
export type ForgotPassword = z.infer<typeof forgotPasswordSchema>;
export type ResetPassword = z.infer<typeof resetPasswordSchema>;
