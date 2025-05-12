import { pgTable, text, serial, integer, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Define enums
export const userRoleEnum = pgEnum("user_role", ["student_paramedic", "technician", "paramedic", "senior_paramedic", "advanced_paramedic", "consultant_paramedic", "emergency_care_practitioner"]);
export const shiftTypeEnum = pgEnum("shift_type", ["day", "night", "study_leave", "holiday", "rest_day", "annual_leave"]);
export const swapStatusEnum = pgEnum("swap_status", ["pending", "accepted", "declined", "completed", "cancelled"]);
export const availabilityEnum = pgEnum("availability", ["available", "unavailable"]);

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
  phoneNumber: text("phone_number"),
  experience: text("experience"),
  activelySeekingSwaps: boolean("actively_seeking_swaps").default(false),
  createdAt: timestamp("created_at").defaultNow(),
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
});

// Availability table
export const availability = pgTable("availability", {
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

// Create insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertShiftSchema = createInsertSchema(shifts).omit({ id: true });
export const insertAvailabilitySchema = createInsertSchema(availability).omit({ id: true });
export const insertSwapRequestSchema = createInsertSchema(swapRequests).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });

// Create login schema
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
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
