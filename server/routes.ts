import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { WebSocketServer, WebSocket } from "ws";
import bcrypt from "bcrypt";
import multer from "multer";
import { 
  loginSchema, 
  insertUserSchema, 
  insertShiftSchema,
  insertAvailabilitySchema,
  insertSwapRequestSchema,
  insertMessageSchema
} from "@shared/schema";
import { ZodError } from "zod";
import { fromZodError } from "zod-validation-error";
import session from "express-session";
import MemoryStore from "memorystore";
import { parseExcelFile, parsePdfFile, convertToPreviewFormat } from "./calendar-utils";

// Message types for WebSocket
interface WSMessage {
  type: string;
  payload: any;
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Configure multer for file uploads
  const multerStorage = multer.memoryStorage();
  const upload = multer({ 
    storage: multerStorage,
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB max
    },
    fileFilter: (_req, file, cb) => {
      const allowedTypes = [
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/pdf'
      ];
      
      if (allowedTypes.includes(file.mimetype) || 
          file.originalname.endsWith('.xls') || 
          file.originalname.endsWith('.xlsx') || 
          file.originalname.endsWith('.pdf')) {
        cb(null, true);
      } else {
        cb(new Error('Invalid file type. Only Excel and PDF files are allowed.') as any, false);
      }
    }
  });
  
  // Setup WebSocket server for real-time chat
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws' 
  });
  
  // Setup session store
  const SessionStore = MemoryStore(session);
  
  // Configure sessions
  app.use(session({
    secret: process.env.SESSION_SECRET || "shiftsync-secret",
    resave: true,
    saveUninitialized: true,
    cookie: { 
      secure: false, // Set to false for development
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days for longer persistence
      httpOnly: true,
      sameSite: "lax"
    },
    store: new SessionStore({
      checkPeriod: 86400000 // prune expired entries every 24h
    })
  }));
  
  // Middleware to check if user is authenticated
  const requireAuth = (req: Request, res: Response, next: Function) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    next();
  };

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      
      // Check if user with email already exists
      const existingUserEmail = await storage.getUserByEmail(userData.email);
      if (existingUserEmail) {
        return res.status(400).json({ message: "Email already in use" });
      }
      
      // Check if paramedic ID already exists
      const existingParamedicId = await storage.getUserByParamedicId(userData.paramedicId);
      if (existingParamedicId) {
        return res.status(400).json({ message: "Paramedic ID already registered" });
      }
      
      // Hash password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(userData.password, salt);
      
      // Create user with hashed password
      const user = await storage.createUser({
        ...userData,
        password: hashedPassword,
        username: userData.email // Using email as username
      });
      
      // Set user session
      req.session.userId = user.id;
      
      // Return user data without password
      const { password, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      console.error("Registration error details:", error);
      res.status(500).json({ message: "Failed to register user" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const loginData = loginSchema.parse(req.body);
      
      const user = await storage.getUserByEmail(loginData.email);
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      const isPasswordValid = await bcrypt.compare(loginData.password, user.password);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      // Set user session
      req.session.userId = user.id;
      
      // Return user data without password
      const { password, ...userWithoutPassword } = user;
      res.status(200).json(userWithoutPassword);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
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
      // If not authenticated, return 401
      if (!req.session.userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Get the user data
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      // Return user data without password
      const { password, ...userWithoutPassword } = user;
      res.status(200).json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ message: "Failed to get user data" });
    }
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
      
      const shifts = await storage.getShiftsByUserId(req.session.userId!);
      res.status(200).json(shifts);
    } catch (error) {
      res.status(500).json({ message: "Failed to get shifts" });
    }
  });

  app.post("/api/shifts", requireAuth, async (req, res) => {
    try {
      const shiftData = insertShiftSchema.parse({
        ...req.body,
        userId: req.session.userId
      });
      
      const shift = await storage.createShift(shiftData);
      res.status(201).json(shift);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        return res.status(400).json({ message: validationError.message });
      }
      res.status(500).json({ message: "Failed to create shift" });
    }
  });

  app.patch("/api/shifts/:id", requireAuth, async (req, res) => {
    try {
      const shiftId = parseInt(req.params.id);
      
      // Check if shift exists and belongs to user
      const existingShift = await storage.getShift(shiftId);
      if (!existingShift) {
        return res.status(404).json({ message: "Shift not found" });
      }
      
      if (existingShift.userId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to update this shift" });
      }
      
      const updatedShift = await storage.updateShift(shiftId, req.body);
      res.status(200).json(updatedShift);
    } catch (error) {
      res.status(500).json({ message: "Failed to update shift" });
    }
  });

  app.delete("/api/shifts/:id", requireAuth, async (req, res) => {
    try {
      const shiftId = parseInt(req.params.id);
      
      // Check if shift exists and belongs to user
      const existingShift = await storage.getShift(shiftId);
      if (!existingShift) {
        return res.status(404).json({ message: "Shift not found" });
      }
      
      if (existingShift.userId !== req.session.userId) {
        return res.status(403).json({ message: "You don't have permission to delete this shift" });
      }
      
      await storage.deleteShift(shiftId);
      res.status(200).json({ message: "Shift deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete shift" });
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
      
      const availabilities = await storage.getAvailabilityByUserId(req.session.userId!);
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
  
  // File upload route for calendar view (doesn't modify database)
  // Temporarily removed auth requirement for testing
  app.post("/api/calendar/upload", upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      
      const { mimetype, buffer, originalname } = req.file;
      let parsedData = [];
      
      console.log(`Processing file upload: ${originalname}, type: ${mimetype}`);
      
      // Process the file based on its type
      if (mimetype.includes('excel') || 
          mimetype.includes('spreadsheet') || 
          originalname.endsWith('.xlsx') || 
          originalname.endsWith('.xls')) {
        // Parse Excel file
        parsedData = parseExcelFile(buffer);
        console.log(`Parsed ${parsedData.length} shifts from Excel file`);
      } else if (mimetype.includes('pdf') || originalname.endsWith('.pdf')) {
        // Parse PDF file to extract representative shift data
        console.log('Processing PDF file for calendar preview');
        parsedData = parsePdfFile(buffer);
        console.log(`Generated ${parsedData.length} sample shifts from PDF for preview`);
      } else {
        return res.status(400).json({ 
          message: "Unsupported file type. Please upload Excel (.xlsx, .xls) or PDF files." 
        });
      }
      
      // Convert to preview format - important: we don't save to database
      const previewData = convertToPreviewFormat(parsedData);
      
      // Determine response message based on file type
      const responseMessage = originalname.endsWith('.pdf') || mimetype.includes('pdf')
        ? "PDF file processed - generated sample shifts for preview only"
        : "Excel file processed - extracted shifts for preview only";
        
      // Return the processed data for frontend display only
      res.status(200).json({
        message: responseMessage,
        fileName: originalname,
        fileType: mimetype,
        shifts: previewData,
        isPreviewOnly: true, // Flag to indicate this is just for display
        importedAt: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error processing file:", error);
      res.status(500).json({ message: "Error processing uploaded file" });
    }
  });

  // Swap request routes
  app.get("/api/swap-requests", requireAuth, async (req, res) => {
    try {
      const swapRequests = await storage.getSwapRequestsByUserId(req.session.userId!);
      res.status(200).json(swapRequests);
    } catch (error) {
      res.status(500).json({ message: "Failed to get swap requests" });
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
        'activelySeekingSwaps'
      ];
      
      const updateData: any = {};
      
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updateData[field] = req.body[field];
        }
      }
      
      // For now, we don't have a dedicated updateUser method in storage
      // In a real app, you would implement this method
      // This is a placeholder until you implement the actual method
      
      // Return user data without password
      const { password, ...userWithoutPassword } = user;
      res.status(200).json({
        ...userWithoutPassword,
        ...updateData
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to update profile" });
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
