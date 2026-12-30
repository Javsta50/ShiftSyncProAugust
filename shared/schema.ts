import { pgTable, text, varchar, json, serial, integer, boolean, timestamp, pgEnum, index, uuid } from "drizzle-orm/pg-core";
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
  clinicalGrade: userRoleEnum("clinical_grade").notNull(),
  paramedicBase: text("paramedic_base"),
  hub: hubEnum("hub"),
  phoneNumber: text("phone_number"),
  experience: text("experience"),
  activelySeekingSwaps: boolean("actively_seeking_swaps").default(false),
  swapUrgency: swapUrgencyEnum("swap_urgency").default("none"),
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
  // The responder's shifts that the requester has offered to work
  selectedResponderShiftIds: integer("selected_responder_shift_ids").array(),
  // The one the responder picked when they agreed. Not a foreign key, so they can still delete the shift
  agreedResponderShiftId: integer("agreed_responder_shift_id"),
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

// Session table for persistent authentication. The name and columns must match
// what connect-pg-simple expects (see the store setup in server/database-storage.ts).
export const sessions = pgTable("session", {
  sid: varchar("sid").primaryKey(),
  sess: json("sess").notNull(),
  expire: timestamp("expire", { precision: 6 }).notNull(),
}, (table) => [
  index("IDX_session_expire").on(table.expire),
]);

// Pending sign-ups and password resets, each waiting for an emailed code
export const emailCodePurposeEnum = pgEnum("email_code_purpose", ["signup", "reset"]);
export const emailCodes = pgTable("email_codes", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull(),
  purpose: emailCodePurposeEnum("purpose").notNull(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  // The account to create once the email is confirmed (password already hashed)
  signup: json("signup").$type<InsertUser>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => [
  index("email_codes_email_idx").on(table.email),
]);

// Favorite clinicians table
export const favoriteClinicians = pgTable("favorite_clinicians", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  favoriteClinician: integer("favorite_clinician_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const passwordSchema = z.string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/\d/, "Password must include a number")
  .regex(/[^A-Za-z0-9\s]/, "Password must include a symbol");

// Create insert schemas with custom validation
export const insertUserSchema = createInsertSchema(users)
  .omit({ id: true, createdAt: true })
  .extend({
    password: passwordSchema,
    email: z.string()
      .trim()
      .toLowerCase()
      .email("Invalid email address")
      .refine((email) => email.endsWith("@wmas.nhs.uk"), {
        message: "Please sign up with your NHS email"
      })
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

// Dates arrive as ISO strings in JSON, so convert them before validating
export const insertAvailabilitySchema = createInsertSchema(availability, {
  date: z.union([z.string(), z.date()]).pipe(z.coerce.date()),
}).omit({ id: true });

// Only the date and status can change; ownership can't
export const updateAvailabilitySchema = insertAvailabilitySchema
  .pick({ date: true, status: true })
  .partial()
  .refine((data) => data.date !== undefined || data.status !== undefined, {
    message: "Provide a date or status to update",
  });

export const insertSwapRequestSchema = createInsertSchema(swapRequests).omit({ id: true, createdAt: true, updatedAt: true, agreedResponderShiftId: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export const insertFavoriteClinicianSchema = createInsertSchema(favoriteClinicians).omit({ id: true, createdAt: true });

// Create login schema
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const codeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");
export const verifySignupSchema = z.object({ id: z.string().uuid(), code: codeSchema });
export const requestResetSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
});
export const resetPasswordSchema = z.object({ id: z.string().uuid(), code: codeSchema, password: passwordSchema });

// Hub selection schema
export const hubSelectionSchema = z.object({
  hub: z.enum([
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
  ])
});

// Define types
export type User = typeof users.$inferSelect;
// The only user fields that may be sent to other users
export type PublicUser = Pick<User, "id" | "firstName" | "lastName" | "clinicalGrade" | "paramedicBase" | "hub" | "swapUrgency">;
export type SwapMatch = {
  user: PublicUser;
  restDay: { id: number; date: Date };
};
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Shift = typeof shifts.$inferSelect;
export type InsertShift = z.infer<typeof insertShiftSchema>;
export type Availability = typeof availability.$inferSelect;
export type InsertAvailability = z.infer<typeof insertAvailabilitySchema>;
export type SwapRequest = typeof swapRequests.$inferSelect;
export type InsertSwapRequest = z.infer<typeof insertSwapRequestSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type FavoriteClinician = typeof favoriteClinicians.$inferSelect;
export type InsertFavoriteClinician = z.infer<typeof insertFavoriteClinicianSchema>;
export type EmailCode = typeof emailCodes.$inferSelect;
export type Login = z.infer<typeof loginSchema>;
export type HubSelection = z.infer<typeof hubSelectionSchema>;
