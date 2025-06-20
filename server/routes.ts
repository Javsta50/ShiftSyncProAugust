import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { WebSocketServer, WebSocket } from "ws";
import bcrypt from "bcrypt";
import { pool } from "./db";
import { 
  loginSchema, 
  insertUserSchema, 
  insertShiftSchema,
  insertAvailabilitySchema,
  insertSwapRequestSchema,
  insertMessageSchema,
  emailVerificationSchema,
  resendVerificationSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  User
} from "@shared/schema";
import { emailService } from "./services/mailersend-service";
import { upload } from "./middlewares/upload";
import { importShifts } from "./controllers/import-controller";
import { ZodError } from "zod";
import { fromZodError } from "zod-validation-error";
import session from "express-session";
import { testSessionConfiguration, logAuthAttempt } from "./test-auth";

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
  // Detect production environment - only use REPLIT_DEPLOYMENT for true production
  const isProduction = !!(process.env.REPLIT_DEPLOYMENT || process.env.NODE_ENV === 'production');
  // Detect if we're in Replit environment (but not necessarily production)
  const isReplit = !!(process.env.REPL_ID || process.env.REPL_SLUG);
  console.log('Environment settings:', {
    nodeEnv: process.env.NODE_ENV,
    replitDeployment: process.env.REPLIT_DEPLOYMENT,
    replId: process.env.REPL_ID,
    replSlug: process.env.REPL_SLUG,
    isProduction,
    isReplit,
    secure: isReplit // Use HTTPS for all Replit environments
  });
  
  // Run authentication configuration test
  testSessionConfiguration();
  
  // Configure session with production-safe settings
  app.set('trust proxy', 1); // Trust first proxy (Replit)
  
  app.use(session({
    secret: process.env.SESSION_SECRET || "shiftsync-secret-key-2024",
    resave: false, // Don't force session save if unmodified 
    saveUninitialized: false, // Don't save uninitialized sessions
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      httpOnly: true, // Secure cookie access
      secure: isReplit, // Use secure cookies in all Replit environments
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

  // Email verification middleware for protected routes
  const requireEmailVerification = async (req: Request, res: Response, next: Function) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ 
          message: "Unauthorized",
          code: "NO_SESSION"
        });
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ 
          message: "User not found",
          code: "USER_NOT_FOUND"
        });
      }

      if (!user.emailVerified) {
        return res.status(403).json({ 
          message: "Email verification required",
          code: "EMAIL_NOT_VERIFIED",
          requiresVerification: true
        });
      }

      next();
    } catch (error) {
      console.error('Email verification check failed:', error);
      return res.status(500).json({ 
        message: "Internal server error",
        code: "SERVER_ERROR"
      });
    }
  };

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      console.log("Registration attempt:", req.body.email);
      const userData = insertUserSchema.parse(req.body);
      
      // Check if user with email already exists
      const existingUserEmail = await storage.getUserByEmail(userData.email);
      if (existingUserEmail) {
        console.log(`Registration failed: Email ${userData.email} already in use`);
        return res.status(400).json({ 
          message: "Email already in use",
          field: "email"
        });
      }
      
      // Check if paramedic ID already exists
      const existingParamedicId = await storage.getUserByParamedicId(userData.paramedicId);
      if (existingParamedicId) {
        console.log(`Registration failed: Paramedic ID ${userData.paramedicId} already registered`);
        return res.status(400).json({ 
          message: "Paramedic ID already registered",
          field: "paramedicId"
        });
      }
      
      // Hash password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(userData.password, salt);
      
      // Create user with hashed password and complete profile data
      const user = await storage.createUser({
        ...userData,
        password: hashedPassword,
        username: userData.email, // Using email as username
        // Ensure default values are set for profile completeness
        activelySeekingSwaps: userData.activelySeekingSwaps ?? false,
        swapUrgency: userData.swapUrgency ?? "none"
      });
      
      console.log(`User created with ID: ${user.id}`);
      
      // Generate email verification token
      const verificationToken = emailService.generateVerificationToken();
      const tokenExpiry = emailService.generateTokenExpiry();
      
      // Store verification token in database
      await storage.setEmailVerificationToken(user.id, verificationToken, tokenExpiry);
      
      // Send verification email
      try {
        await emailService.sendEmailVerification(user.email, user.firstName, verificationToken);
        console.log(`Verification email sent to ${user.email}`);
      } catch (emailError) {
        console.error("Failed to send verification email:", emailError);
        // Continue with registration but log the error
      }
      
      // Set user session directly without regeneration to avoid data loss
      req.session.userId = user.id;
      
      // Save session explicitly to ensure it's persisted
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error("Session save error:", saveErr);
          return res.status(500).json({ message: "Failed to create session" });
        }
        
        // Return user data without password and sensitive fields
        const { password, emailVerificationToken, passwordResetToken, ...userWithoutPassword } = user;
        console.log("User registered successfully with session ID:", req.session.id, "userId:", req.session.userId);
        res.status(201).json({
          ...userWithoutPassword,
          requiresEmailVerification: true,
          message: "Registration successful! Please check your email to verify your account."
        });
      });
    } catch (error: any) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        console.log("Validation error:", validationError.message);
        return res.status(400).json({ message: validationError.message });
      }
      
      // Handle database unique constraint violations
      if (error.code === '23505' || error.constraint) {
        console.log("Database constraint violation:", error.constraint);
        if (error.constraint?.includes('email') || error.detail?.includes('email')) {
          return res.status(400).json({ 
            message: "Email already in use",
            field: "email"
          });
        }
        if (error.constraint?.includes('paramedic_id') || error.detail?.includes('paramedic_id')) {
          return res.status(400).json({ 
            message: "Paramedic ID already registered",
            field: "paramedicId"
          });
        }
        if (error.constraint?.includes('username') || error.detail?.includes('username')) {
          return res.status(400).json({ 
            message: "Username already taken",
            field: "username"
          });
        }
        return res.status(400).json({ 
          message: "This information is already registered with another account"
        });
      }
      
      console.error("Registration error details:", error);
      res.status(500).json({ message: "Failed to register user" });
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

  // Email verification endpoints
  app.post("/api/auth/verify-email", async (req, res) => {
    try {
      const { token } = emailVerificationSchema.parse(req.body);
      
      const user = await storage.getUserByVerificationToken(token);
      if (!user) {
        return res.status(400).json({ 
          message: "Invalid or expired verification token",
          code: "INVALID_TOKEN"
        });
      }
      
      // Verify the user's email
      await storage.verifyUserEmail(user.id);
      console.log(`Email verified for user ID: ${user.id}`);
      
      res.status(200).json({ 
        message: "Email verified successfully",
        emailVerified: true
      });
    } catch (error: any) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      
      console.error("Email verification error:", error);
      res.status(500).json({ message: "Failed to verify email" });
    }
  });

  app.post("/api/auth/resend-verification", requireAuth, async (req, res) => {
    try {
      const { email } = resendVerificationSchema.parse(req.body);
      
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ 
          message: "User not found",
          code: "USER_NOT_FOUND"
        });
      }
      
      if (user.emailVerified) {
        return res.status(400).json({ 
          message: "Email is already verified",
          code: "ALREADY_VERIFIED"
        });
      }
      
      // Generate new verification token
      const verificationToken = emailService.generateVerificationToken();
      const tokenExpiry = emailService.generateTokenExpiry();
      
      // Update verification token in database
      await storage.setEmailVerificationToken(user.id, verificationToken, tokenExpiry);
      
      // Send verification email
      await emailService.sendEmailVerification(user.email, user.firstName, verificationToken);
      console.log(`Verification email resent to ${user.email}`);
      
      res.status(200).json({ 
        message: "Verification email sent successfully"
      });
    } catch (error: any) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      
      console.error("Resend verification error:", error);
      res.status(500).json({ message: "Failed to resend verification email" });
    }
  });

  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);
      
      const user = await storage.getUserByEmail(email);
      if (!user) {
        // Don't reveal if email exists or not for security
        return res.status(200).json({ 
          message: "If an account with that email exists, a password reset link has been sent."
        });
      }
      
      // Generate password reset token
      const resetToken = emailService.generateVerificationToken();
      const tokenExpiry = new Date();
      tokenExpiry.setHours(tokenExpiry.getHours() + 1); // 1 hour expiry
      
      // Store reset token in database
      await storage.setPasswordResetToken(user.id, resetToken, tokenExpiry);
      
      // Send password reset email
      await emailService.sendPasswordReset(user.email, user.firstName, resetToken);
      console.log(`Password reset email sent to ${user.email}`);
      
      res.status(200).json({ 
        message: "If an account with that email exists, a password reset link has been sent."
      });
    } catch (error: any) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "Failed to process password reset request" });
    }
  });

  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, password } = resetPasswordSchema.parse(req.body);
      
      const user = await storage.getUserByPasswordResetToken(token);
      if (!user) {
        return res.status(400).json({ 
          message: "Invalid or expired reset token",
          code: "INVALID_TOKEN"
        });
      }
      
      // Hash new password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      
      // Update user password and clear reset token
      await storage.resetUserPassword(user.id, hashedPassword);
      console.log(`Password reset for user ID: ${user.id}`);
      
      res.status(200).json({ 
        message: "Password reset successfully"
      });
    } catch (error: any) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      
      console.error("Password reset error:", error);
      res.status(500).json({ message: "Failed to reset password" });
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

  // Shifts routes (require email verification for swap-related features)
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

  app.post("/api/shifts", requireAuth, requireEmailVerification, async (req, res) => {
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
      
      const updatedAvailability = await storage.updateAvailability(availabilityId, req.body);
      res.status(200).json(updatedAvailability);
    } catch (error) {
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
              paramedicId: user.paramedicId,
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
        
        // Apply clinical grade matching rules and exclude current user
        if (currentUser.clinicalGrade === "paramedic") {
          // Paramedics can only see and match with other Paramedics (excluding themselves)
          console.log("Current user is Paramedic - filtering for other Paramedics with urgent status");
          usersToCheck = exactHubUsers.filter(user => 
            user.id !== currentUserId && // Exclude current user
            user.clinicalGrade === "paramedic" &&
            user.swapUrgency === "urgent" // Only include users with urgent swap status
          );
          console.log(`Found ${usersToCheck.length} other Paramedics available for swaps in ${hub}`);
        } else {
          // Technicians and Student Paramedics can see each other (excluding themselves)
          console.log("Current user is Technician/Student Paramedic - filtering for other Technicians and Student Paramedics with urgent status");
          usersToCheck = exactHubUsers.filter(user => 
            user.id !== currentUserId && // Exclude current user
            (user.clinicalGrade === "technician" || user.clinicalGrade === "student_paramedic") &&
            user.swapUrgency === "urgent" // Only include users with urgent swap status
          );
          console.log(`Found ${usersToCheck.length} other Technicians/Student Paramedics available for swaps in ${hub}`);
        }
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
        
        if (currentUser.clinicalGrade === "paramedic") {
          // Paramedics can only see and match with other Paramedics (excluding themselves)
          console.log("Current user is Paramedic - filtering for other Paramedics with urgent status across all hubs");
          usersToCheck = usersWithValidHubs.filter(user => 
            user.id !== currentUserId && // Exclude current user
            user.clinicalGrade === "paramedic" &&
            user.swapUrgency === "urgent" // Only include users with urgent swap status
          );
          console.log(`Found ${usersToCheck.length} other Paramedics available for swaps across all hubs`);
        } else {
          // Technicians and Student Paramedics can see each other (excluding themselves)
          console.log("Current user is Technician/Student Paramedic - filtering for other Technicians and Student Paramedics with urgent status across all hubs");
          usersToCheck = usersWithValidHubs.filter(user => 
            user.id !== currentUserId && // Exclude current user
            (user.clinicalGrade === "technician" || user.clinicalGrade === "student_paramedic") &&
            user.swapUrgency === "urgent" // Only include users with urgent swap status
          );
          console.log(`Found ${usersToCheck.length} other Technicians/Student Paramedics available for swaps across all hubs`);
        }
      }
      
      // For each user, get their rest days from the shifts table (shiftType = 'rest_day')
      const usersWithRestDays = [];
      
      for (const user of usersToCheck) {
        // Get shifts for this user in the date range
        const allShifts = await storage.getShiftsByUserIdAndDateRange(user.id, fromDate, toDate);
        
        console.log(`Getting shifts for user ${user.firstName} ${user.lastName} (ID: ${user.id})`);
        console.log(`Found ${allShifts.length} total shifts in date range`);
        
        // Filter to only rest days (shiftType = 'rest_day') with shift interest
        const restDays = allShifts.filter(shift => {
          if (shift.shiftType === "rest_day" && shift.restDayShiftInterest === true) {
            return true;
          }
          if (shift.shiftType === "rest_day" && !shift.restDayShiftInterest) {
            console.log(`Found rest day without shift interest: ${shift.date}`);
            return false;
          }
          console.log(`Found non-rest shift: ${shift.shiftType}`);
          return false;
        });
        
        // Filter to only seeking coverage shifts
        // If no date range provided by user (using defaults), show all future seeking coverage shifts
        // If date range provided by user, filter by that range
        const seekingCoverageShifts = allShifts.filter(shift => {
          if (shift.shiftType !== "seeking_coverage") {
            return false;
          }
          
          // Always exclude past shifts
          if (new Date(shift.date) <= new Date()) {
            return false;
          }
          
          // If user provided specific date range, filter by it
          if (fromDateStr && toDateStr) {
            const shiftDate = new Date(shift.date);
            return shiftDate >= fromDate && shiftDate <= toDate;
          }
          
          // If no user date range (showing all), include all future shifts
          return true;
        });
        
        console.log(`User ${user.firstName} ${user.lastName} (ID: ${user.id}) has ${restDays.length} rest days and ${seekingCoverageShifts.length} seeking coverage shifts in date range`);
        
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
              paramedicId: user.paramedicId || "",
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
      
      // Get the requester details for clinical grade matching
      const requester = await storage.getUser(requesterId);
      if (!requester) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Find potential matches from real users in the database
      const potentialMatches = await storage.findPotentialSwaps(requesterId, shiftId);
      
      // Filter matches based on clinical grade compatibility
      const filteredMatches = potentialMatches.filter(match => {
        // Clinical grade matching rules:
        // - Paramedics match only with Paramedics
        // - Technicians match with Technicians or Student Paramedics
        // - Student Paramedics match with Technicians or other Student Paramedics
        
        const requesterGrade = requester.clinicalGrade;
        const responderGrade = match.user.clinicalGrade;
        
        if (requesterGrade === "paramedic") {
          return responderGrade === "paramedic";
        } else if (requesterGrade === "technician") {
          return responderGrade === "technician" || responderGrade === "student_paramedic";
        } else if (requesterGrade === "student_paramedic") {
          return responderGrade === "technician" || responderGrade === "student_paramedic";
        }
        
        return false;
      });
      
      res.json(filteredMatches);
    } catch (error) {
      console.error("Error finding potential swap matches:", error);
      res.status(500).json({ message: "Error finding potential swap matches" });
    }
  });

  // Swap request routes
  app.get("/api/swap-requests", requireAuth, requireEmailVerification, async (req, res) => {
    try {
      const swapRequests = await storage.getSwapRequestsByUserId(req.session.userId!);
      
      // Enhance swap requests with user and shift details
      const enhancedSwapRequests = await Promise.all(
        swapRequests.map(async (swapRequest) => {
          const requester = await storage.getUser(swapRequest.requesterId);
          const responder = swapRequest.responderId ? await storage.getUser(swapRequest.responderId) : null;
          const requesterShift = await storage.getShift(swapRequest.requesterShiftId);
          
          return {
            ...swapRequest,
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
              shiftType: requesterShift.shiftType
            } : null
          };
        })
      );
      
      res.status(200).json(enhancedSwapRequests);
    } catch (error) {
      res.status(500).json({ message: "Failed to get swap requests" });
    }
  });

  app.post("/api/swap-requests", requireAuth, requireEmailVerification, async (req, res) => {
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
      
      const updatedSwapRequest = await storage.markSwapAgreed(swapRequestId, req.session.userId!);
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

  app.patch("/api/messages/:id/read", requireAuth, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      const message = await storage.markMessageAsRead(messageId);
      
      if (!message) {
        return res.status(404).json({ message: "Message not found" });
      }
      
      res.status(200).json(message);
    } catch (error) {
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  app.get("/api/messages/unread-count", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      console.log(`Getting unread count for user ${userId}`);
      
      // Get unread count from storage
      const unreadCount = await storage.getUnreadMessageCount(userId);
      console.log(`Found ${unreadCount} unread messages for user ${userId}`);
      
      res.status(200).json(unreadCount);
    } catch (error) {
      console.error('Detailed error getting unread count:', error);
      console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      // Return 0 on error to prevent UI issues
      res.status(200).json(0);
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
        'paramedicId',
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
