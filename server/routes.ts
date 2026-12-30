import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { WebSocketServer, WebSocket } from "ws";
import bcrypt from "bcrypt";
import { pool } from "./db";
import { 
  loginSchema, 
  insertUserSchema, 
  verifySignupSchema,
  requestResetSchema,
  resetPasswordSchema,
  insertShiftSchema,
  insertAvailabilitySchema,
  updateAvailabilitySchema,
  insertSwapRequestSchema,
  insertMessageSchema,
  Shift,
  SwapRequest,
  User
} from "@shared/schema";
import { upload } from "./middlewares/upload";
import { importShifts } from "./controllers/import-controller";
import { ZodError } from "zod";
import { fromZodError } from "zod-validation-error";
import session from "express-session";
import { testSessionConfiguration, logAuthAttempt } from "./test-auth";
import { sendEmail } from "./email";
import { CODE_MINUTES, TooManyCodesError, checkCode, createCode, deleteCode } from "./email-codes";

// Extend the Express session interface with our custom properties
declare module 'express-session' {
  interface Session {
    userId?: number;
  }
}

// Message types for WebSocket
interface WSMessage {
  type: string;
  payload: any;
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Setup WebSocket server for real-time chat
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws' 
  });
  
  // Session configuration with database persistence
  const isProduction = process.env.NODE_ENV === 'production';
  console.log('Environment settings:', {
    nodeEnv: process.env.NODE_ENV,
    isProduction
  });
  
  // Run authentication configuration test
  testSessionConfiguration();
  
  // Configure session with production-safe settings
  app.set('trust proxy', 1); // Trust the hosting platform's HTTPS proxy
  
  app.use(session({
    secret: process.env.SESSION_SECRET || "shiftsync-secret-key-2024",
    resave: false, // Don't force session save if unmodified 
    saveUninitialized: false, // Don't save uninitialized sessions
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      httpOnly: true, // Secure cookie access
      secure: isProduction, // Production must be served over HTTPS
      sameSite: "lax", // Use lax for better compatibility
      domain: undefined // Let browser handle domain automatically
    },
    store: storage.sessionStore,
    name: 'shiftsync.sid',
    rolling: true // Refresh session on each request
  }));
  
  // Enhanced session debugging
  app.use((req, res, next) => {
    const sessionInfo = {
      sessionId: req.session.id,
      userId: req.session.userId || 'not logged in',
      secure: req.secure,
      protocol: req.protocol,
      isProduction: isProduction,
      cookies: req.headers.cookie ? 'present' : 'missing'
    };
    console.log('Session Debug:', JSON.stringify(sessionInfo));
    next();
  });
  
  // Enhanced authentication middleware
  const requireAuth = (req: Request, res: Response, next: Function) => {
    // Force session regeneration if session exists but userId is missing
    if (req.session && !req.session.userId) {
      console.log('Auth check failed:', {
        hasSession: !!req.session,
        sessionId: req.session.id,
        userId: req.session.userId,
        cookies: req.headers.cookie ? 'present' : 'missing',
        userAgent: req.headers['user-agent']?.substring(0, 50)
      });
      return res.status(401).json({ 
        message: "Unauthorized",
        code: "AUTH_REQUIRED",
        debug: {
          sessionId: req.session.id,
          hasSession: !!req.session,
          userId: req.session.userId,
          cookies: req.headers.cookie ? 'present' : 'missing'
        }
      });
    }
    
    if (!req.session || !req.session.userId) {
      console.log('No session or userId found');
      return res.status(401).json({ 
        message: "Unauthorized",
        code: "NO_SESSION"
      });
    }
    
    next();
  };

  // Log in on a fresh session id, so an id planted beforehand is useless
  const startSession = (req: Request, userId: number) =>
    new Promise<void>((resolve, reject) => {
      req.session.regenerate((regenerateErr) => {
        if (regenerateErr) return reject(regenerateErr);
        req.session.userId = userId;
        req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
      });
    });

  const sendAuthError = (res: Response, error: unknown, fallback: string) => {
    if (error instanceof ZodError) {
      return res.status(400).json({ message: fromZodError(error, { prefix: null }).message });
    }
    if (error instanceof TooManyCodesError) {
      return res.status(429).json({ message: error.message, retryAfter: error.retryAfterSeconds });
    }
    console.error(fallback, error);
    return res.status(500).json({ message: fallback });
  };

  const WRONG_CODE = "That code is incorrect or has expired. Check it, or ask for a new one.";

  // Authentication routes

  // Sign-up, step 1: email a code. The account isn't created until step 2.
  app.post("/api/auth/register", async (req, res) => {
    try {
      const details = insertUserSchema.omit({ username: true }).parse(req.body);
      const password = await bcrypt.hash(details.password, 10);
      const existingUser = await storage.getUserByEmail(details.email);

      const { id, code } = await createCode(details.email, "signup", existingUser ? null : {
        email: details.email,
        username: details.email, // Using email as username
        password,
        firstName: details.firstName,
        lastName: details.lastName,
        clinicalGrade: details.clinicalGrade,
        paramedicBase: details.paramedicBase,
        hub: details.hub,
        activelySeekingSwaps: false,
        swapUrgency: "none",
      });

      // Reply the same way either way, so this can't be used to find out who has an account
      try {
        await sendEmail(existingUser ? {
          to: details.email,
          subject: "You already have a ShiftSyncPro account",
          text: "Someone tried to sign up to ShiftSyncPro with this email address, but it already has an account.\n\nIf it was you, sign in instead, or use \"Forgot password\" to set a new password. If it wasn't, you can ignore this email.",
        } : {
          to: details.email,
          subject: `${code} is your ShiftSyncPro code`,
          text: `Your ShiftSyncPro sign-up code is ${code}\n\nIt expires in ${CODE_MINUTES} minutes. Don't share it with anyone.\n\nIf you didn't try to sign up, you can ignore this email.`,
        });
      } catch (error) {
        await deleteCode(id); // Let them retry straight away
        console.error("Sign-up email failed:", error);
        return res.status(502).json({ message: "We couldn't send your code. Please try again in a few minutes." });
      }

      res.status(202).json({ id });
    } catch (error) {
      sendAuthError(res, error, "Failed to register user");
    }
  });

  // Sign-up, step 2: check the code, then create the account
  app.post("/api/auth/register/verify", async (req, res) => {
    try {
      const { id, code } = verifySignupSchema.parse(req.body);
      const request = await checkCode(id, "signup", code);
      if (!request?.signup) {
        return res.status(400).json({ message: WRONG_CODE });
      }

      const user = await storage.createUser(request.signup);
      await deleteCode(id);
      await startSession(req, user.id);

      const { password, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error: any) {
      if (error?.code === "23505") {
        return res.status(409).json({ message: "This email address already has an account. Please sign in." });
      }
      sendAuthError(res, error, "Failed to register user");
    }
  });

  // Password reset, step 1: email a code if the account exists
  app.post("/api/auth/password-reset", async (req, res) => {
    try {
      const { email } = requestResetSchema.parse(req.body);
      const { id, code } = await createCode(email, "reset");

      // Reply without waiting, so neither the answer nor its timing shows who has an account
      res.status(202).json({ id });

      void (async () => {
        if (!(await storage.getUserByEmail(email))) return;
        await sendEmail({
          to: email,
          subject: `${code} is your ShiftSyncPro password reset code`,
          text: `Your ShiftSyncPro password reset code is ${code}\n\nIt expires in ${CODE_MINUTES} minutes. Don't share it with anyone.\n\nIf you didn't ask to reset your password, you can ignore this email.`,
        });
      })().catch((error) => console.error("Password reset email failed:", error));
    } catch (error) {
      sendAuthError(res, error, "Failed to start password reset");
    }
  });

  // Password reset, step 2: check the code, then set the new password
  app.post("/api/auth/password-reset/verify", async (req, res) => {
    try {
      const { id, code, password: newPassword } = resetPasswordSchema.parse(req.body);
      const request = await checkCode(id, "reset", code);
      const user = request && await storage.resetPassword(request.email, await bcrypt.hash(newPassword, 10));
      if (!user) {
        return res.status(400).json({ message: WRONG_CODE });
      }

      await startSession(req, user.id);
      const { password, ...userWithoutPassword } = user;
      res.status(200).json(userWithoutPassword);
    } catch (error) {
      sendAuthError(res, error, "Failed to reset password");
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      console.log("Login attempt:", req.body.email);
      const loginData = loginSchema.parse(req.body);
      
      const user = await storage.getUserByEmail(loginData.email);
      if (!user) {
        console.log(`Login failed: No user found with email ${loginData.email}`);
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      const isPasswordValid = await bcrypt.compare(loginData.password, user.password);
      if (!isPasswordValid) {
        console.log(`Login failed: Invalid password for ${loginData.email}`);
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      console.log(`User authenticated with ID: ${user.id}`);
      
      // Update last login timestamp
      await storage.updateLastLogin(user.id);
      
      // Set user session directly without regeneration to avoid data loss
      req.session.userId = user.id;
      req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds
      
      // Save session explicitly to ensure it's persisted
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error("Session save error:", saveErr);
          logAuthAttempt(req, 'failure', 'Session save failed');
          return res.status(500).json({ message: "Failed to create session" });
        }
        
        // Log successful authentication
        logAuthAttempt(req, 'success', 'Login successful');
        
        // Return user data without password
        const { password, ...userWithoutPassword } = user;
        console.log("User logged in successfully with session ID:", req.session.id, "userId:", req.session.userId);
        res.status(200).json(userWithoutPassword);
      });
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        console.log("Validation error:", validationError.message);
        return res.status(400).json({ message: validationError.message });
      }
      console.error("Login error details:", error);
      res.status(500).json({ message: "Failed to log in" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Failed to log out" });
      }
      res.status(200).json({ message: "Logged out successfully" });
    });
  });
  
  app.get("/api/auth/user", async (req, res) => {
    try {
      // Enhanced authentication check with detailed logging
      if (!req.session || !req.session.userId) {
        console.log("Auth check failed:", {
          hasSession: !!req.session,
          sessionId: req.session?.id,
          userId: req.session?.userId,
          cookies: req.headers.cookie ? 'present' : 'missing',
          userAgent: req.headers['user-agent']?.substring(0, 50)
        });
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Get the user data
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        console.log(`User with ID ${req.session.userId} not found in database`);
        return res.status(401).json({ message: "User not found" });
      }
      
      // Return user data without password
      const { password, ...userWithoutPassword } = user;
      res.status(200).json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching user data:", error);
      res.status(500).json({ message: "Failed to get user data" });
    }
  });

  // Test endpoint to verify authentication setup
  app.get("/api/test/auth", (req, res) => {
    const authStatus = {
      sessionExists: !!req.session,
      sessionId: req.session?.id,
      userId: req.session?.userId,
      isAuthenticated: !!req.session?.userId,
      cookies: req.headers.cookie ? 'present' : 'missing',
      secure: req.secure,
      protocol: req.protocol
    };
    
    console.log('Auth test endpoint called:', authStatus);
    res.json(authStatus);
  });

  // Shifts routes
  app.get("/api/shifts", requireAuth, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      if (startDate && endDate) {
        const shifts = await storage.getShiftsByUserIdAndDateRange(
          req.session.userId!,
          new Date(startDate as string),
          new Date(endDate as string)
        );
        return res.status(200).json(shifts);
      }
      
      // Get all shifts for the user without date range restrictions
      const shifts = await storage.getShiftsByUserId(req.session.userId!);
      res.status(200).json(shifts);
    } catch (error) {
      console.error("Error in shifts API:", error);
      res.status(500).json({ message: "Failed to get shifts" });
    }
  });
  
  // Get all shifts for the current user (for the Auto Match Finder)
  app.get("/api/shifts/me", requireAuth, async (req, res) => {
    try {
      // Get shifts that are upcoming (today or in the future)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const shifts = await storage.getShiftsByUserId(req.session.userId!);
      
      // Filter to only upcoming shifts and exclude rest days/holidays
      const upcomingShifts = shifts.filter(shift => {
        const shiftDate = new Date(shift.date);
        return shiftDate >= today && 
               shift.shiftType !== 'rest_day' && 
               shift.shiftType !== 'annual_leave';
      });
      
      // Sort by date (closest first)
      upcomingShifts.sort((a, b) => 
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      
      res.status(200).json(upcomingShifts);
    } catch (error) {
      console.error("Error getting user shifts:", error);
      res.status(500).json({ message: "Failed to get shifts" });
    }
  });
  
  // Get shifts for a specific user (used for swap availability checking)
  app.get("/api/shifts/user/:userId", requireAuth, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) {
        return res.status(400).json({ message: "Invalid user ID" });
      }
      
      // Get the user to check if they're in the same hub
      const currentUser = await storage.getUser(req.session.userId!);
      const targetUser = await storage.getUser(userId);
      
      if (!currentUser || !targetUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Only allow viewing shifts of users in the same hub or if viewing "All Hubs"
      // Handling empty hub values with default strings
      const currentUserHub = currentUser.hub || "";
      const targetUserHub = targetUser.hub || "";
      
      if (currentUserHub !== targetUserHub) {
        return res.status(403).json({ message: "You can only view shifts of users in your hub" });
      }
      
      // Only return upcoming shifts
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const shifts = await storage.getShiftsByUserId(userId);
      
      // Filter to only upcoming shifts
      const upcomingShifts = shifts.filter(shift => {
        const shiftDate = new Date(shift.date);
        return shiftDate >= today;
      });
      
      // Sort by date (closest first)
      upcomingShifts.sort((a, b) => 
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      
      res.status(200).json(upcomingShifts);
    } catch (error) {
      console.error("Error fetching shifts by user ID:", error);
      res.status(500).json({ message: "Failed to fetch shifts" });
    }
  });

  app.post("/api/shifts", requireAuth, async (req, res) => {
    try {
      console.log("Received shift data:", req.body);
      
      // Parse the ISO date string to a Date object for Zod validation
      let parsedBody = {
        ...req.body,
        date: req.body.date ? new Date(req.body.date) : undefined,
        userId: req.session.userId
      };
      
      // Auto-match shift times for "seeking_coverage" shifts
      if (parsedBody.shiftType === "seeking_coverage" && parsedBody.date) {
        console.log("Processing new seeking coverage shift on date:", parsedBody.date);
        
        // Priority 1: If times are provided from frontend, use those
        if (parsedBody.startTime && parsedBody.endTime) {
          console.log(`Using provided times for seeking coverage: ${parsedBody.startTime}-${parsedBody.endTime}`);
        }
        // Priority 2: Try to find another shift on the same date
        else {
          console.log("Looking for matching shift times on the same date");
          const existingShifts = await storage.getShiftsByUserId(req.session.userId!);
          const sameDate = parsedBody.date.toDateString();
          
          const matchingShift = existingShifts.find(shift => {
            const shiftDate = new Date(shift.date).toDateString();
            return shiftDate === sameDate && 
                   shift.shiftType !== "seeking_coverage" && 
                   shift.shiftType !== "rest_day" && 
                   shift.shiftType !== "annual_leave" &&
                   shift.startTime && 
                   shift.endTime;
          });
          
          if (matchingShift) {
            console.log(`Found matching shift on ${sameDate}: ${matchingShift.shiftType} (${matchingShift.startTime}-${matchingShift.endTime})`);
            parsedBody.startTime = matchingShift.startTime;
            parsedBody.endTime = matchingShift.endTime;
            parsedBody.location = parsedBody.location || matchingShift.location;
          } else {
            console.log(`No matching shift found on ${sameDate}, using default day shift times`);
            parsedBody.startTime = parsedBody.startTime || "07:00";
            parsedBody.endTime = parsedBody.endTime || "19:00";
          }
        }
        
        console.log(`Final seeking coverage times: ${parsedBody.startTime}-${parsedBody.endTime}`);
      }
      
      console.log("Parsed shift data for validation:", parsedBody);
      
      const shiftData = insertShiftSchema.parse(parsedBody);
      
      const shift = await storage.createShift(shiftData);
      res.status(201).json(shift);
    } catch (error) {
      console.error("Error creating shift:", error);
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      res.status(500).json({ message: "Failed to create shift" });
    }
  });

  app.patch("/api/shifts/:id", requireAuth, async (req, res) => {
    try {
      console.log("Received shift update data:", req.body);
      const shiftId = parseInt(req.params.id);
      
      // Check if shift exists and belongs to user
      const existingShift = await storage.getShift(shiftId);
      if (!existingShift) {
        return res.status(404).json({ message: "Shift not found" });
      }
      
      if (existingShift.userId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to update this shift" });
      }
      
      // Parse the date string to a Date object if it exists
      let parsedBody = {
        ...req.body,
        date: req.body.date ? new Date(req.body.date) : undefined
      };
      
      // Auto-match shift times when changing TO "seeking_coverage"
      if (parsedBody.shiftType === "seeking_coverage") {
        const shiftDate = parsedBody.date || existingShift.date;
        console.log("Processing seeking coverage shift on date:", shiftDate);
        
        // Priority 1: If the existing shift has valid times and is being converted to seeking coverage, keep those times
        if (existingShift.shiftType !== "seeking_coverage" && 
            existingShift.startTime && existingShift.endTime &&
            existingShift.shiftType !== "rest_day" && existingShift.shiftType !== "annual_leave") {
          console.log(`Converting existing ${existingShift.shiftType} shift to seeking coverage, preserving times: ${existingShift.startTime}-${existingShift.endTime}`);
          parsedBody.startTime = existingShift.startTime;
          parsedBody.endTime = existingShift.endTime;
          parsedBody.location = parsedBody.location || existingShift.location;
        }
        // Priority 2: If times are already provided from frontend, use those
        else if (parsedBody.startTime && parsedBody.endTime) {
          console.log(`Using provided times for seeking coverage: ${parsedBody.startTime}-${parsedBody.endTime}`);
        }
        // Priority 3: Try to find another shift on the same date
        else {
          console.log("Looking for matching shift times on the same date");
          const existingShifts = await storage.getShiftsByUserId(req.session.userId!);
          const sameDate = new Date(shiftDate).toDateString();
          
          const matchingShift = existingShifts.find(shift => {
            const shiftDateStr = new Date(shift.date).toDateString();
            return shiftDateStr === sameDate && 
                   shift.id !== shiftId &&  // Exclude the current shift being updated
                   shift.shiftType !== "seeking_coverage" && 
                   shift.shiftType !== "rest_day" && 
                   shift.shiftType !== "annual_leave" &&
                   shift.startTime && 
                   shift.endTime;
          });
          
          if (matchingShift) {
            console.log(`Found matching shift on ${sameDate}: ${matchingShift.shiftType} (${matchingShift.startTime}-${matchingShift.endTime})`);
            parsedBody.startTime = matchingShift.startTime;
            parsedBody.endTime = matchingShift.endTime;
            parsedBody.location = parsedBody.location || matchingShift.location;
          } else {
            console.log(`No matching shift found on ${sameDate}, using default day shift times`);
            parsedBody.startTime = parsedBody.startTime || "07:00";
            parsedBody.endTime = parsedBody.endTime || "19:00";
          }
        }
        
        console.log(`Final seeking coverage times: ${parsedBody.startTime}-${parsedBody.endTime}`);
      }
      
      console.log("Parsed shift update data:", parsedBody);
      const updatedShift = await storage.updateShift(shiftId, parsedBody);
      res.status(200).json(updatedShift);
    } catch (error) {
      console.error("Error updating shift:", error);
      res.status(500).json({ message: "Failed to update shift" });
    }
  });

  app.delete("/api/shifts/:id", requireAuth, async (req, res) => {
    try {
      const shiftId = parseInt(req.params.id);
      
      if (isNaN(shiftId)) {
        return res.status(400).json({ message: "Invalid shift ID" });
      }
      
      // Check if shift exists and belongs to user
      const existingShift = await storage.getShift(shiftId);
      if (!existingShift) {
        return res.status(404).json({ message: "Shift not found" });
      }
      
      if (existingShift.userId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to delete this shift" });
      }
      
      const deleted = await storage.deleteShift(shiftId);
      if (deleted) {
        res.status(200).json({ message: "Shift deleted successfully" });
      } else {
        res.status(500).json({ message: "Failed to delete shift - no rows affected" });
      }
    } catch (error) {
      console.error("Error deleting shift:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to delete shift";
      res.status(500).json({ message: errorMessage });
    }
  });

  // Import shifts from file (XML/Excel) - Custom auth for multipart requests
  app.post("/api/shifts/import", async (req, res) => {
    try {
      // Handle file upload first
      upload.single('file')(req, res, async (uploadErr) => {
        if (uploadErr) {
          console.log('File upload error:', uploadErr.message);
          return res.status(400).json({ error: uploadErr.message });
        }
        
        // Check authentication after multer processing
        if (!req.session?.userId) {
          console.log('File upload auth failure:', {
            sessionId: req.session?.id,
            hasSession: !!req.session,
            cookies: req.headers.cookie ? 'present' : 'missing',
            userAgent: req.headers['user-agent']?.substring(0, 50),
            path: req.path,
            contentType: req.headers['content-type']
          });
          return res.status(401).json({ 
            error: 'Authentication required. Please log in and try again.',
            code: 'AUTH_REQUIRED'
          });
        }
        
        console.log('File upload authenticated successfully for user:', req.session.userId);
        
        // Pass control to the importShifts controller
        return importShifts(req, res);
      });
    } catch (error) {
      console.error('File upload route error:', error);
      res.status(500).json({ error: 'Internal server error during file upload' });
    }
  });
  
  // Clear shifts by month
  app.delete("/api/shifts/clear/month/:year/:month", requireAuth, async (req, res) => {
    try {
      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);
      
      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
        return res.status(400).json({ message: "Invalid year or month" });
      }
      
      const deletedCount = await storage.clearShiftsByMonth(req.session.userId!, year, month);
      res.status(200).json({ 
        message: `Successfully cleared ${deletedCount} shifts for ${year}-${String(month).padStart(2, '0')}`,
        deletedCount
      });
    } catch (error) {
      console.error("Error clearing shifts by month:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to clear shifts";
      res.status(500).json({ message: errorMessage });
    }
  });
  
  // Clear shifts by year
  app.delete("/api/shifts/clear/year/:year", requireAuth, async (req, res) => {
    try {
      const year = parseInt(req.params.year);
      
      if (isNaN(year) || year < 1900 || year > 2100) {
        return res.status(400).json({ message: "Invalid year parameter" });
      }
      
      const deletedCount = await storage.clearShiftsByYear(req.session.userId!, year);
      res.status(200).json({ 
        message: `Successfully cleared ${deletedCount} shifts for ${year}`,
        deletedCount
      });
    } catch (error) {
      console.error("Error clearing shifts by year:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to clear shifts";
      res.status(500).json({ message: errorMessage });
    }
  });

  // Availability routes
  app.get("/api/availability", requireAuth, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      if (startDate && endDate) {
        const availabilities = await storage.getAvailabilityByUserIdAndDateRange(
          req.session.userId!,
          new Date(startDate as string),
          new Date(endDate as string)
        );
        return res.status(200).json(availabilities);
      }
      
      // Default to 12-month range from today if no date range specified
      const today = new Date();
      const twelveMonthsFromNow = new Date();
      twelveMonthsFromNow.setFullYear(today.getFullYear() + 1);
      
      const availabilities = await storage.getAvailabilityByUserIdAndDateRange(
        req.session.userId!,
        today,
        twelveMonthsFromNow
      );
      res.status(200).json(availabilities);
    } catch (error) {
      res.status(500).json({ message: "Failed to get availability" });
    }
  });

  app.post("/api/availability", requireAuth, async (req, res) => {
    try {
      const availabilityData = insertAvailabilitySchema.parse({
        ...req.body,
        userId: req.session.userId
      });
      
      const availability = await storage.createAvailability(availabilityData);
      res.status(201).json(availability);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      res.status(500).json({ message: "Failed to create availability" });
    }
  });

  app.patch("/api/availability/:id", requireAuth, async (req, res) => {
    try {
      const availabilityId = parseInt(req.params.id);
      
      // Check if availability exists and belongs to user
      const existingAvailability = await storage.getAvailability(availabilityId);
      if (!existingAvailability) {
        return res.status(404).json({ message: "Availability not found" });
      }
      
      if (existingAvailability.userId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to update this availability" });
      }
      
      const updatedAvailability = await storage.updateAvailability(
        availabilityId,
        updateAvailabilitySchema.parse(req.body)
      );
      res.status(200).json(updatedAvailability);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      res.status(500).json({ message: "Failed to update availability" });
    }
  });
  


  // API endpoint to get all shifts with "seeking_coverage" type from all users
  app.get("/api/shifts/seeking-coverage", requireAuth, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      console.log("Seeking coverage API called with params:", { startDate, endDate });
      
      // Get all users to fetch their seeking coverage shifts
      const allUsers = await storage.getUsersByHub("", req.session.userId!);
      const seekingCoverageShifts = [];
      
      for (const user of allUsers) {
        let shifts;
        // Only apply date filtering if BOTH startDate and endDate are provided and not "undefined" strings
        if (startDate && endDate && startDate !== "undefined" && endDate !== "undefined") {
          console.log(`Fetching shifts for user ${user.firstName} with date range: ${startDate} to ${endDate}`);
          shifts = await storage.getShiftsByUserIdAndDateRange(
            user.id,
            new Date(startDate as string),
            new Date(endDate as string)
          );
        } else {
          console.log(`Fetching all shifts for user ${user.firstName} (no date filter)`);
          shifts = await storage.getShiftsByUserId(user.id);
        }
        
        // Filter for seeking_coverage shifts
        const coverageShifts = shifts.filter(shift => 
          shift.shiftType === "seeking_coverage" && 
          new Date(shift.date) > new Date() // Only future shifts
        );
        
        console.log(`User ${user.firstName} has ${coverageShifts.length} seeking coverage shifts`);
        
        // Add user info to each shift
        for (const shift of coverageShifts) {
          seekingCoverageShifts.push({
            ...shift,
            user: {
              id: user.id,
              firstName: user.firstName,
              lastName: user.lastName,
              clinicalGrade: user.clinicalGrade,
              hub: user.hub
            }
          });
        }
      }
      
      // Sort by date
      seekingCoverageShifts.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      console.log(`Total seeking coverage shifts found: ${seekingCoverageShifts.length}`);
      
      res.status(200).json(seekingCoverageShifts);
    } catch (error) {
      console.error("Error fetching seeking coverage shifts:", error);
      res.status(500).json({ message: "Failed to fetch seeking coverage shifts" });
    }
  });

  // API endpoint for users by hub with their available off days - using REAL DATABASE users
  app.get("/api/users/hub/:hub", requireAuth, async (req, res) => {
    try {
      const hub = decodeURIComponent(req.params.hub);
      const currentUserId = req.session.userId!;
      
      console.log(`Finding clinicians with available off days for hub: ${hub}, requested by user ${currentUserId}`);
      
      // Get current user information
      const currentUser = await storage.getUser(currentUserId);
      if (!currentUser) {
        return res.status(404).json({ message: "Current user not found" });
      }
      
      // Get date range from query parameters if provided
      const fromDateStr = req.query.fromDate as string;
      const toDateStr = req.query.toDate as string;
      
      // Set default date range if not provided (current date to 12 months in future)
      const today = new Date();
      const fromDate = fromDateStr ? new Date(fromDateStr) : today;
      const twelveMonthsFromNow = new Date();
      twelveMonthsFromNow.setFullYear(today.getFullYear() + 1);
      const toDate = toDateStr ? new Date(toDateStr) : twelveMonthsFromNow;
      
      console.log(`Date range: ${fromDate.toDateString()} to ${toDate.toDateString()}`);
      
      // Hub filtering logic:
      // - If "All Hubs" is selected, search all hubs
      // - If a specific hub is selected, only search that hub
      // - Apply clinical grade matching within the hub filter
      
      let usersToCheck: User[] = [];
      
      // Determine which hub(s) to search based on the dropdown selection
      const searchHub = hub === "All Hubs" ? null : hub;
      console.log(`Searching hub: "${searchHub}" (original: "${hub}")`);
      
      // Get users from the selected hub(s)
      // For "All Hubs", don't exclude current user so they can see all urgent users including themselves
      const excludeCurrentUser = hub !== "All Hubs" ? currentUserId : undefined;
      const hubUsers = await storage.getUsersByHub(searchHub, excludeCurrentUser);
      console.log(`Found ${hubUsers.length} users in hub "${searchHub}"`);
      
      // For specific hub selection, ensure strict filtering based on user's profile hub
      if (hub !== "All Hubs") {
        console.log(`Strict hub filtering for "${hub}" - only showing users with exact hub match in their profile`);
        
        // Filter users to only include those from the exact selected hub (must match user's profile hub exactly)
        const exactHubUsers = hubUsers.filter(user => {
          const userHub = user.hub?.trim();
          const selectedHub = hub.trim();
          const isMatch = userHub === selectedHub;
          
          console.log(`User ${user.firstName} ${user.lastName} (ID: ${user.id}): Profile Hub="${userHub}" vs Selected Hub="${selectedHub}" -> Match: ${isMatch}`);
          
          // Only include users if their profile hub exactly matches the selected hub
          // AND they have a valid hub assigned (not empty/null)
          return isMatch && userHub && userHub.length > 0;
        });
        
        console.log(`After strict hub filtering for "${hub}": ${exactHubUsers.length} users with matching profile hubs`);
        
        // Apply filtering and exclude current user (removed clinical grade restrictions)
        console.log("Filtering for all users with urgent status");
        usersToCheck = exactHubUsers.filter(user => 
          user.id !== currentUserId && // Exclude current user
          user.swapUrgency === "urgent" // Only include users with urgent swap status
        );
        console.log(`Found ${usersToCheck.length} users available for swaps in ${hub}`);
      } else {
        // For "All Hubs", only include users who have a valid hub assigned in their profile
        console.log("All Hubs selected - filtering for users with valid hub assignments in their profiles");
        const usersWithValidHubs = hubUsers.filter(user => {
          const userHub = user.hub?.trim();
          const hasValidHub = userHub && userHub.length > 0;
          console.log(`User ${user.firstName} ${user.lastName} (ID: ${user.id}): Profile Hub="${userHub}" -> Valid: ${hasValidHub}`);
          return hasValidHub;
        });
        
        console.log(`Found ${usersWithValidHubs.length} users with valid hub assignments across all hubs`);
        
        // Filter for all users with urgent status (removed clinical grade restrictions)
        console.log("Filtering for all users with urgent status across all hubs");
        usersToCheck = usersWithValidHubs.filter(user => 
          user.id !== currentUserId && // Exclude current user
          user.swapUrgency === "urgent" // Only include users with urgent swap status
        );
        console.log(`Found ${usersToCheck.length} users available for swaps across all hubs`);
      }
      
      // For each user, get their rest days from the shifts table (shiftType = 'rest_day')
      const usersWithRestDays = [];
      
      for (const user of usersToCheck) {
        // Get ALL shifts for this user first (not limited by date range)
        // We need all shifts to determine if they have seeking coverage shifts anywhere
        const allUserShifts = await storage.getShiftsByUserId(user.id);
        
        console.log(`Getting shifts for user ${user.firstName} ${user.lastName} (ID: ${user.id})`);
        console.log(`Found ${allUserShifts.length} total shifts for user`);
        
        // First, check if this user has ANY seeking coverage shifts (anywhere, not just in date range)
        const allSeekingCoverageShifts = allUserShifts.filter(shift => {
          return shift.shiftType === "seeking_coverage" && 
                 new Date(shift.date) > new Date(); // Only future shifts
        });
        
        // Determine if this user has any seeking coverage shifts (to decide rest day filtering)
        const hasSeekingCoverageShifts = allSeekingCoverageShifts.length > 0;
        
        // Filter seeking coverage shifts by date range for display
        const seekingCoverageShifts = allSeekingCoverageShifts.filter(shift => {
          // If user provided specific date range, filter by it
          if (fromDateStr && toDateStr) {
            const shiftDate = new Date(shift.date);
            return shiftDate >= fromDate && shiftDate <= toDate;
          }
          
          // If no user date range (showing all), include all future shifts
          return true;
        });
        
        // NEW LOGIC: Only show available off days if clinician has seeking coverage shifts in the selected date range
        // AND only show off days from today onwards
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Start of today
        
        let restDays: any[] = [];
        
        // Only process rest days if this clinician has seeking coverage shifts in the selected date range
        if (seekingCoverageShifts.length > 0) {
          console.log(`User ${user.firstName} has ${seekingCoverageShifts.length} seeking coverage shifts in selected date range - showing available off days from today onwards`);
          
          // Filter to only rest days (shiftType = 'rest_day') with shift interest from today onwards
          restDays = allUserShifts.filter(shift => {
            // Must be a rest day with shift interest
            if (!(shift.shiftType === "rest_day" && shift.restDayShiftInterest === true)) {
              return false;
            }
            
            // Only show rest days from today onwards
            const shiftDate = new Date(shift.date);
            shiftDate.setHours(0, 0, 0, 0); // Start of shift date
            
            if (shiftDate < today) {
              console.log(`Excluding past rest day: ${shift.date} (before today)`);
              return false;
            }
            
            console.log(`Including future rest day: ${shift.date} (from today onwards)`);
            return true;
          });
        } else {
          console.log(`User ${user.firstName} has no seeking coverage shifts in selected date range - not showing available off days`);
          restDays = [] as any[];
        }
        
        console.log(`User ${user.firstName} ${user.lastName} (ID: ${user.id}) has ${restDays.length} available off days and ${seekingCoverageShifts.length} seeking coverage shifts in selected date range`);
        
        if (seekingCoverageShifts.length > 0) {
          console.log(`  -> User has ${seekingCoverageShifts.length} seeking coverage shifts in date range - showing ${restDays.length} available off days from today onwards`);
        } else {
          console.log(`  -> User has no seeking coverage shifts in selected date range - not showing available off days`);
        }
        
        // IMPORTANT: Include all users for testing, regardless of rest days
        // Remove this condition when production-ready
        // if (restDays.length > 0) {
          usersWithRestDays.push({
            // Ensure response matches client expectations by using 'clinician' property
            clinician: {
              id: user.id,
              firstName: user.firstName || "",
              lastName: user.lastName || "",
              email: user.email || "",
              username: user.username || "",

              clinicalGrade: user.clinicalGrade || "paramedic",
              hub: user.hub || "",
              swapUrgency: user.swapUrgency || "none",
              activelySeekingSwaps: user.activelySeekingSwaps || false,
              createdAt: user.createdAt || new Date()
            },
            restDays: restDays,
            seekingCoverageShifts: seekingCoverageShifts,
            isLookingForSwaps: user.activelySeekingSwaps || (user.swapUrgency !== "none"),
            restDayCount: restDays.length
          });
        // }
      }
      
      console.log(`Returning ${usersWithRestDays.length} real users for swap matching`);
      
      return res.json(usersWithRestDays);
    } catch (error) {
      console.error("Error fetching clinicians by hub:", error);
      res.status(500).json({ message: "Error fetching clinicians" });
    }
  });
  
  // API endpoint for fetching users with "not available" status for visibility in Browse Hub
  app.get("/api/users/not-available/:hub", requireAuth, async (req, res) => {
    try {
      const hub = decodeURIComponent(req.params.hub);
      const currentUserId = req.session.userId!;
      
      console.log(`Finding users with 'not available' status for hub: ${hub}`);
      
      // Determine which hub(s) to search based on the dropdown selection
      const searchHub = hub === "All Hubs" ? null : hub;
      
      // Get users from the selected hub(s)
      const hubUsers = await storage.getUsersByHub(searchHub, currentUserId);
      
      // Filter for users with "not_available" or "none" swap status (anyone not actively seeking swaps)
      let notAvailableUsers;
      if (hub !== "All Hubs") {
        notAvailableUsers = hubUsers.filter(user => {
          const userHub = user.hub?.trim();
          const selectedHub = hub.trim();
          return userHub === selectedHub && 
                 userHub && 
                 userHub.length > 0 &&
                 (user.swapUrgency === "not_available" || user.swapUrgency === "none");
        });
      } else {
        notAvailableUsers = hubUsers.filter(user => {
          const userHub = user.hub?.trim();
          return userHub && 
                 userHub.length > 0 &&
                 (user.swapUrgency === "not_available" || user.swapUrgency === "none");
        });
      }
      
      console.log(`Found ${notAvailableUsers.length} users with 'not available' status`);
      
      // Return basic user info for display
      const usersForDisplay = notAvailableUsers.map(user => ({
        id: user.id,
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        clinicalGrade: user.clinicalGrade || "paramedic",
        hub: user.hub || "",
        swapUrgency: user.swapUrgency
      }));
      
      return res.json(usersForDisplay);
    } catch (error) {
      console.error("Error fetching not available users:", error);
      res.status(500).json({ message: "Error fetching users" });
    }
  });

  // API endpoint for finding potential swap matches based on REST DAYS
  app.get("/api/find-matches/:shiftId", requireAuth, async (req, res) => {
    try {
      const shiftId = parseInt(req.params.shiftId);
      const requesterId = req.session.userId!;
      
      // Get the shift details
      const shift = await storage.getShift(shiftId);
      if (!shift) {
        return res.status(404).json({ message: "Shift not found" });
      }
      
      // Check if the shift belongs to the requester
      if (shift.userId !== requesterId) {
        return res.status(403).json({ message: "You can only request swaps for your own shifts" });
      }
      
      // Get the requester details
      const requester = await storage.getUser(requesterId);
      if (!requester) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Find potential matches from real users in the database
      const potentialMatches = await storage.findPotentialSwaps(requesterId, shiftId);
      
      // Return all matches (removed clinical grade filtering)
      res.json(potentialMatches);
    } catch (error) {
      console.error("Error finding potential swap matches:", error);
      res.status(500).json({ message: "Error finding potential swap matches" });
    }
  });

  // The responder's shifts the requester offered to work, leaving out any deleted since
  const getOfferedShifts = async (swapRequest: SwapRequest): Promise<Shift[]> => {
    const offered = await Promise.all((swapRequest.selectedResponderShiftIds || []).map(id => storage.getShift(id)));
    return offered
      .filter((shift): shift is Shift => !!shift && shift.userId === swapRequest.responderId)
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  };

  // Swap request routes
  app.get("/api/swap-requests", requireAuth, async (req, res) => {
    try {
      const swapRequests = await storage.getSwapRequestsByUserId(req.session.userId!);
      
      // Enhance swap requests with user and shift details
      const enhancedSwapRequests = await Promise.all(
        swapRequests.map(async (swapRequest) => {
          const requester = await storage.getUser(swapRequest.requesterId);
          const responder = swapRequest.responderId ? await storage.getUser(swapRequest.responderId) : null;
          const requesterShift = await storage.getShift(swapRequest.requesterShiftId);
          const responderShifts = await getOfferedShifts(swapRequest);
          
          // Get unread message count for this conversation
          const messages = await storage.getMessagesBySwapRequestId(swapRequest.id);
          const unreadCount = messages.filter(m => 
            m.senderId !== req.session.userId && !m.isRead
          ).length;
          
          return {
            ...swapRequest,
            unreadCount,
            requesterUser: requester ? {
              id: requester.id,
              firstName: requester.firstName,
              lastName: requester.lastName,
              clinicalGrade: requester.clinicalGrade,
              paramedicBase: requester.paramedicBase,
              hub: requester.hub
            } : null,
            responderUser: responder ? {
              id: responder.id,
              firstName: responder.firstName,
              lastName: responder.lastName,
              clinicalGrade: responder.clinicalGrade,
              paramedicBase: responder.paramedicBase,
              hub: responder.hub
            } : null,
            requesterShift: requesterShift ? {
              id: requesterShift.id,
              date: requesterShift.date,
              startTime: requesterShift.startTime,
              endTime: requesterShift.endTime,
              location: requesterShift.location,
              shiftType: requesterShift.shiftType
            } : null,
            responderShifts: responderShifts.map(({ id, date, startTime, endTime, location, shiftType }) => ({
              id, date, startTime, endTime, location, shiftType
            }))
          };
        })
      );
      
      res.status(200).json(enhancedSwapRequests);
    } catch (error) {
      res.status(500).json({ message: "Failed to get swap requests" });
    }
  });

  // Get all agreed swaps (where both parties have agreed or status is completed)
  // This endpoint is used to identify shifts that are no longer available for swapping
  app.get("/api/swap-requests/agreed", requireAuth, async (req, res) => {
    try {
      // Query all agreed swaps directly from the database
      // Join to requester's shift (seeking_coverage) and find the responder's rest_day on the same date
      // Also get selected responder shift IDs for filtering
      const result = await pool.query(`
        SELECT sr.*, 
               rs.date as requester_shift_date,
               rs.user_id as requester_shift_user_id,
               resp_rest_day.id as responder_rest_day_id,
               resp_rest_day.date as responder_rest_day_date,
               sr.selected_responder_shift_ids
        FROM swap_requests sr
        LEFT JOIN shifts rs ON sr.requester_shift_id = rs.id
        LEFT JOIN shifts resp_rest_day ON (
          resp_rest_day.user_id = sr.responder_id 
          AND DATE(resp_rest_day.date) = DATE(rs.date)
          AND resp_rest_day.shift_type = 'rest_day'
        )
        WHERE (sr.requester_agreed = true AND sr.responder_agreed = true)
           OR sr.status = 'completed'
      `);
      
      // For each swap, get the dates of selected responder shifts
      const agreedSwapsWithDates = await Promise.all(result.rows.map(async (row) => {
        // Only the shift the responder picked is covered. Swaps agreed before picking existed count every offered shift
        const coveredShiftIds: number[] = row.agreed_responder_shift_id
          ? [row.agreed_responder_shift_id]
          : row.selected_responder_shift_ids || [];
        let selectedResponderShiftDates: string[] = [];
        if (coveredShiftIds.length > 0) {
          const shiftResult = await pool.query(
            `SELECT id, date FROM shifts WHERE id = ANY($1)`,
            [coveredShiftIds]
          );
          selectedResponderShiftDates = shiftResult.rows.map(s => s.date);
        }
        
        return {
          id: row.id,
          requesterId: row.requester_id,
          responderId: row.responder_id,
          requesterShiftId: row.requester_shift_id,
          responderRestDayId: row.responder_rest_day_id,
          status: row.status,
          requesterAgreed: row.requester_agreed,
          responderAgreed: row.responder_agreed,
          requesterShiftDate: row.requester_shift_date,
          requesterShiftUserId: row.requester_shift_user_id,
          responderRestDayDate: row.responder_rest_day_date,
          selectedResponderShiftIds: coveredShiftIds,
          selectedResponderShiftDates: selectedResponderShiftDates
        };
      }));
      
      res.status(200).json(agreedSwapsWithDates);
    } catch (error) {
      console.error("Error fetching agreed swaps:", error);
      res.status(500).json({ message: "Failed to get agreed swaps" });
    }
  });

  app.post("/api/swap-requests", requireAuth, async (req, res) => {
    try {
      const swapRequestData = insertSwapRequestSchema.parse({
        ...req.body,
        requesterId: req.session.userId
      });
      
      // Verify the shift belongs to the user
      const shift = await storage.getShift(swapRequestData.requesterShiftId);
      if (!shift || shift.userId !== req.session.userId) {
        return res.status(403).json({ message: "You can only request swaps for your own shifts" });
      }
      
      const swapRequest = await storage.createSwapRequest(swapRequestData);
      res.status(201).json(swapRequest);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      res.status(500).json({ message: "Failed to create swap request" });
    }
  });

  app.patch("/api/swap-requests/:id", requireAuth, async (req, res) => {
    try {
      const swapRequestId = parseInt(req.params.id);
      
      // Check if swap request exists
      const existingSwapRequest = await storage.getSwapRequest(swapRequestId);
      if (!existingSwapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      // Check if user is part of this swap request
      if (existingSwapRequest.requesterId !== req.session.userId && 
          existingSwapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to update this swap request" });
      }
      
      const updatedSwapRequest = await storage.updateSwapRequest(swapRequestId, req.body);
      res.status(200).json(updatedSwapRequest);
    } catch (error) {
      res.status(500).json({ message: "Failed to update swap request" });
    }
  });

  // Special route to find potential swap matches
  app.get("/api/find-swaps/:shiftId", requireAuth, async (req, res) => {
    try {
      const shiftId = parseInt(req.params.shiftId);
      
      // Check if shift exists and belongs to user
      const existingShift = await storage.getShift(shiftId);
      if (!existingShift) {
        return res.status(404).json({ message: "Shift not found" });
      }
      
      if (existingShift.userId !== req.session.userId) {
        return res.status(403).json({ message: "You can only find swaps for your own shifts" });
      }
      
      const potentialSwaps = await storage.findPotentialSwaps(req.session.userId!, shiftId);
      res.status(200).json(potentialSwaps);
    } catch (error) {
      res.status(500).json({ message: "Failed to find potential swaps" });
    }
  });

  // Mark deal as agreed
  app.post("/api/swap-requests/:id/agree", requireAuth, async (req, res) => {
    try {
      const swapRequestId = parseInt(req.params.id);
      
      // Check if swap request exists and user is part of it
      const swapRequest = await storage.getSwapRequest(swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      if (swapRequest.requesterId !== req.session.userId && 
          swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "You are not part of this swap request" });
      }
      
      // The responder says which of the offered shifts they want covered in return
      let agreedShiftId: number | null = null;
      if (swapRequest.responderId === req.session.userId) {
        const offeredShifts = await getOfferedShifts(swapRequest);
        if (offeredShifts.length > 0) {
          const chosen = offeredShifts.find(shift => shift.id === req.body.agreedResponderShiftId);
          if (!chosen) {
            return res.status(400).json({ message: "Choose which of your shifts you want covered in return" });
          }
          const alreadyCovered = await pool.query(
            `SELECT 1 FROM swap_requests
             WHERE id <> $1 AND agreed_responder_shift_id = $2
               AND (status = 'completed' OR (requester_agreed AND responder_agreed))`,
            [swapRequestId, chosen.id]
          );
          if (alreadyCovered.rows.length > 0) {
            return res.status(409).json({ message: "That shift is already covered in another swap" });
          }
          agreedShiftId = chosen.id;
        }
      }
      
      const updatedSwapRequest = await storage.markSwapAgreed(swapRequestId, req.session.userId!, agreedShiftId);
      if (!updatedSwapRequest) {
        return res.status(400).json({ message: "Failed to mark swap as agreed" });
      }
      
      res.status(200).json(updatedSwapRequest);
    } catch (error) {
      res.status(500).json({ message: "Failed to mark swap as agreed" });
    }
  });

  // Mark deal as un-agreed (unselect agree)
  app.post("/api/swap-requests/:id/unagree", requireAuth, async (req, res) => {
    try {
      const swapRequestId = parseInt(req.params.id);
      
      // Check if swap request exists and user is part of it
      const swapRequest = await storage.getSwapRequest(swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      if (swapRequest.requesterId !== req.session.userId && 
          swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "You are not part of this swap request" });
      }
      
      const updatedSwapRequest = await storage.markSwapUnAgreed(swapRequestId, req.session.userId!);
      if (!updatedSwapRequest) {
        return res.status(400).json({ message: "Failed to unmark swap agreement" });
      }
      
      res.status(200).json(updatedSwapRequest);
    } catch (error) {
      res.status(500).json({ message: "Failed to unmark swap agreement" });
    }
  });

  // Reject swap request (for responders)
  app.post("/api/swap-requests/:id/reject", requireAuth, async (req, res) => {
    try {
      const swapRequestId = parseInt(req.params.id);
      
      // Check if swap request exists
      const swapRequest = await storage.getSwapRequest(swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      // Only allow the responder to reject the request
      if (swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "Only the responder can reject a swap request" });
      }
      
      // Can only reject pending requests
      if (swapRequest.status !== "pending") {
        return res.status(400).json({ message: "Can only reject pending swap requests" });
      }
      
      const updatedSwapRequest = await storage.updateSwapRequest(swapRequestId, { 
        status: "declined" as any
      });
      
      if (!updatedSwapRequest) {
        return res.status(400).json({ message: "Failed to reject swap request" });
      }
      
      res.status(200).json(updatedSwapRequest);
    } catch (error) {
      console.error("Error rejecting swap request:", error);
      res.status(500).json({ message: "Failed to reject swap request" });
    }
  });

  // Undo decline of swap request (for responders)
  app.post("/api/swap-requests/:id/undo-decline", requireAuth, async (req, res) => {
    try {
      const swapRequestId = parseInt(req.params.id);
      
      // Check if swap request exists
      const swapRequest = await storage.getSwapRequest(swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      // Only allow the responder to undo their decline
      if (swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "Only the responder can undo a decline" });
      }
      
      // Can only undo decline on declined requests
      if (swapRequest.status !== "declined") {
        return res.status(400).json({ message: "Can only undo decline on declined swap requests" });
      }
      
      const updatedSwapRequest = await storage.updateSwapRequest(swapRequestId, { 
        status: "pending" as any
      });
      
      if (!updatedSwapRequest) {
        return res.status(400).json({ message: "Failed to undo decline" });
      }
      
      res.status(200).json(updatedSwapRequest);
    } catch (error) {
      console.error("Error undoing decline:", error);
      res.status(500).json({ message: "Failed to undo decline" });
    }
  });

  // Delete swap request
  app.delete("/api/swap-requests/:id", requireAuth, async (req, res) => {
    try {
      const swapRequestId = parseInt(req.params.id);
      
      // Check if swap request exists and user is part of it
      const swapRequest = await storage.getSwapRequest(swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      // Allow both requester and responder to delete the conversation
      if (swapRequest.requesterId !== req.session.userId && 
          swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to delete this swap request" });
      }
      
      // Prevent deletion of completed deals
      if (swapRequest.requesterAgreed && swapRequest.responderAgreed) {
        return res.status(400).json({ message: "Cannot delete completed swap deals" });
      }
      
      const deleted = await storage.deleteSwapRequest(swapRequestId);
      if (!deleted) {
        return res.status(400).json({ message: "Failed to delete swap request" });
      }
      
      res.status(200).json({ message: "Swap request and conversation deleted successfully" });
    } catch (error) {
      console.error("Error deleting swap request:", error);
      res.status(500).json({ message: "Failed to delete swap request" });
    }
  });

  // Message routes
  
  // IMPORTANT: This route must be BEFORE the parameterized :swapRequestId route
  // to prevent Express from matching "unread-count" as a swapRequestId
  app.get("/api/messages/unread-count", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const unreadCount = await storage.getUnreadMessageCount(userId);
      res.status(200).json(unreadCount);
    } catch (error) {
      console.error('Error getting unread count:', error);
      res.status(200).json(0);
    }
  });
  
  app.get("/api/messages/:swapRequestId", requireAuth, async (req, res) => {
    try {
      const swapRequestId = parseInt(req.params.swapRequestId);
      
      // Check if swap request exists and user is part of it
      const swapRequest = await storage.getSwapRequest(swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      if (swapRequest.requesterId !== req.session.userId && 
          swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to view these messages" });
      }
      
      const messages = await storage.getMessagesBySwapRequestId(swapRequestId);
      res.status(200).json(messages);
    } catch (error) {
      res.status(500).json({ message: "Failed to get messages" });
    }
  });



  app.post("/api/messages", requireAuth, async (req, res) => {
    try {
      const messageData = insertMessageSchema.parse({
        ...req.body,
        senderId: req.session.userId
      });
      
      // Check if swap request exists and user is part of it
      const swapRequest = await storage.getSwapRequest(messageData.swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      if (swapRequest.requesterId !== req.session.userId && 
          swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to send messages in this swap" });
      }
      
      const message = await storage.createMessage(messageData);
      
      // Broadcast message via WebSocket
      const messageWithUser = {
        ...message,
        senderName: (await storage.getUser(message.senderId))?.firstName || "Unknown"
      };
      
      wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'NEW_MESSAGE',
            payload: messageWithUser
          }));
        }
      });
      
      res.status(201).json(message);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      res.status(500).json({ message: "Failed to create message" });
    }
  });

  // User management routes

  
  // Profile management
  app.patch("/api/profile", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Only allow specific fields to be updated
      const allowedFields = [
        'firstName', 
        'lastName', 

        'paramedicBase', 
        'phoneNumber', 
        'clinicalGrade', 
        'experience', 
        'activelySeekingSwaps',
        'swapUrgency'
      ];
      
      const updateData: any = {};
      
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updateData[field] = req.body[field];
        }
      }
      
      // Update the user in the database
      const updatedUser = await storage.updateUser(req.session.userId!, updateData);
      
      if (!updatedUser) {
        return res.status(500).json({ message: "Failed to update profile" });
      }
      
      // Return user data without password
      const { password, ...userWithoutPassword } = updatedUser;
      res.status(200).json(userWithoutPassword);
    } catch (error) {
      console.error("Profile update error:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // Delete user account
  app.delete("/api/profile", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      
      // Delete the user and all associated data
      const deleted = await storage.deleteUser(userId);
      
      if (!deleted) {
        return res.status(500).json({ message: "Failed to delete account" });
      }
      
      // Destroy the session after successful deletion
      req.session.destroy((err) => {
        if (err) {
          console.error("Session destroy error after account deletion:", err);
        }
        res.status(200).json({ message: "Account deleted successfully" });
      });
    } catch (error) {
      console.error("Account deletion error:", error);
      res.status(500).json({ message: "Failed to delete account" });
    }
  });

  app.patch("/api/messages/:id/read", requireAuth, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      
      // Check if message exists
      const message = await storage.getMessage(messageId);
      if (!message) {
        return res.status(404).json({ message: "Message not found" });
      }
      
      // Check if swap request exists and user is part of it
      const swapRequest = await storage.getSwapRequest(message.swapRequestId);
      if (!swapRequest) {
        return res.status(404).json({ message: "Swap request not found" });
      }
      
      if (swapRequest.requesterId !== req.session.userId && 
          swapRequest.responderId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to mark this message as read" });
      }
      
      const updatedMessage = await storage.markMessageAsRead(messageId);
      res.status(200).json(updatedMessage);
    } catch (error) {
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  // Favorite clinicians routes
  app.get("/api/favorites", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const favorites = await storage.getFavoritesByUserId(userId);
      res.status(200).json(favorites);
    } catch (error) {
      res.status(500).json({ message: "Failed to get favorites" });
    }
  });

  app.post("/api/favorites/:clinicianId", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const clinicianId = parseInt(req.params.clinicianId);
      
      // Check if already a favorite
      const isAlreadyFavorite = await storage.isFavorite(userId, clinicianId);
      if (isAlreadyFavorite) {
        return res.status(400).json({ message: "Already a favorite" });
      }
      
      const favorite = await storage.addFavorite(userId, clinicianId);
      res.status(201).json(favorite);
    } catch (error) {
      res.status(500).json({ message: "Failed to add favorite" });
    }
  });

  app.delete("/api/favorites/:clinicianId", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const clinicianId = parseInt(req.params.clinicianId);
      
      const removed = await storage.removeFavorite(userId, clinicianId);
      if (!removed) {
        return res.status(404).json({ message: "Favorite not found" });
      }
      
      res.status(200).json({ message: "Favorite removed" });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove favorite" });
    }
  });

  // WebSocket connection handling
  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString()) as WSMessage;
        
        // Handle different message types if needed
        if (message.type === 'PING') {
          ws.send(JSON.stringify({ type: 'PONG' }));
        }
      } catch (err) {
        console.error('Error parsing websocket message:', err);
      }
    });

    // Send welcome message
    ws.send(JSON.stringify({ 
      type: 'CONNECTED', 
      payload: { message: 'Connected to ShiftSync WebSocket server' } 
    }));
  });

  return httpServer;
}
