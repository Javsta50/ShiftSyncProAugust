# ShiftSyncpro - Paramedic Shift Management System

## Overview

ShiftSyncpro is a comprehensive paramedic shift management application designed to help paramedics organize their schedules, find shift swaps, and communicate with colleagues. The system allows users to import shifts from Excel files, manually manage their schedules, request shift swaps, and collaborate through real-time messaging.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Build Tool**: Vite with custom plugins for Replit integration
- **UI Framework**: Tailwind CSS with shadcn/ui components
- **State Management**: React Context API with custom hooks
- **Data Fetching**: TanStack Query (React Query) for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Forms**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **Session Management**: express-session with PostgreSQL session store
- **File Processing**: Multer for file upload handling
- **Real-time Communication**: WebSocket server for instant messaging
- **Authentication**: Session-based authentication with bcrypt password hashing

### Database Architecture
- **Primary Database**: PostgreSQL with Drizzle ORM
- **Connection Pool**: Neon serverless PostgreSQL connection
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Session Storage**: PostgreSQL-based session persistence

## Key Components

### Authentication System
- Session-based authentication with secure cookie configuration
- User registration with role-based access (student_paramedic, technician, paramedic)
- Hub-based user organization for targeted shift swap matching
- Password hashing using bcrypt for security

### Shift Management
- **Import System**: Excel file parser supporting .xlsx and .xls formats
- **Manual Entry**: Interactive calendar interface for direct shift creation
- **Shift Types**: Support for day, night, rest_day, annual_leave, and seeking_coverage shifts
- **Date Range Operations**: Bulk operations for clearing shifts by month or year

### Swap Request System
- **Intelligent Matching**: Algorithm to find potential swap partners based on availability
- **Status Tracking**: Complete workflow from pending to completed swap requests
- **Hub-based Filtering**: Users can find colleagues within their operational hub
- **Agreement System**: Two-way agreement requirement for swap completion

### Real-time Messaging
- **WebSocket Integration**: Instant messaging for swap negotiations
- **Message Persistence**: Database storage of all communications
- **Read Status Tracking**: Unread message count and status management
- **Context-aware Chat**: Messages linked to specific swap requests

### Calendar System
- **Multi-view Support**: Monthly calendar view with shift visualization
- **Availability Tracking**: Users can mark availability for potential swaps
- **Interactive Editing**: Direct calendar manipulation for shift management
- **Import Integration**: Seamless integration with Excel import functionality

## Data Flow

### User Authentication Flow
1. User submits login credentials
2. Server validates against database using bcrypt
3. Session created and stored in PostgreSQL
4. Session ID returned as secure HTTP-only cookie
5. Subsequent requests authenticated via session lookup

### Shift Import Flow
1. User uploads Excel file via secure form
2. Multer processes file upload to memory
3. Custom Excel parser extracts shift data
4. Data validation using Zod schemas
5. Bulk insertion into database via Drizzle ORM
6. Real-time UI update via React Query invalidation

### Swap Request Flow
1. User selects shift requiring coverage
2. System queries for potential matches in user's hub
3. Swap request created with pending status
4. Target user receives notification
5. WebSocket-based messaging enables negotiation
6. Both parties must agree for swap completion
7. Status updates tracked throughout process

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL connection management
- **drizzle-orm/neon-serverless**: Database ORM with Neon integration
- **express-session**: Session management middleware
- **connect-pg-simple**: PostgreSQL session store adapter
- **multer**: File upload handling
- **xlsx**: Excel file parsing
- **ws**: WebSocket server implementation
- **bcrypt**: Password hashing and verification

### UI Dependencies
- **@radix-ui/***: Accessible UI component primitives
- **@tailwindcss/vite**: Tailwind CSS integration
- **@tanstack/react-query**: Server state management
- **react-hook-form**: Form handling and validation
- **zod**: Runtime type validation
- **date-fns**: Date manipulation utilities

## Deployment Strategy

### Environment Configuration
- **Development**: Local development with tsx for TypeScript execution
- **Production**: Node.js with compiled JavaScript via esbuild
- **Platform**: Replit with autoscale deployment target
- **Port Configuration**: Internal port 5000 mapped to external port 80

### Build Process
1. Frontend assets built using Vite
2. Server code bundled using esbuild
3. Static assets served from dist/public
4. Database migrations applied via Drizzle Kit

### Session Security
- **Production Detection**: Multi-factor environment detection (REPLIT_DEPLOYMENT, NODE_ENV, REPL_ID)
- **Cookie Security**: Secure, HttpOnly, and SameSite configurations
- **Session Persistence**: PostgreSQL-backed session storage for scalability

### Authentication Configuration Fixes Applied
- **Environment Detection**: Fixed incorrect production detection logic that was causing session cookie mismatches
- **Session Configuration**: Updated to use proper development/production settings with secure: false for development
- **Message Count API**: Temporarily disabled complex database queries causing 500 errors
- **DOM Nesting**: Fixed React warnings from nested anchor tags in navigation
- **Database Connection**: Optimized pool settings to reduce startup latency

### Known Issues
- **Server Startup Timeout**: Workflow detection timing issue preventing restart (authentication fixes are correct)
- **Message Count**: Database query optimization needed for unread message counting
- **WebSocket**: Real-time messaging may need reconnection handling

## Recent Changes
- June 14, 2025: Fixed authentication environment detection and session configuration
- June 14, 2025: Resolved DOM nesting errors in header navigation
- June 14, 2025: Optimized database connection pool settings

## Changelog
- June 14, 2025. Initial setup
- June 14, 2025. Authentication configuration fixes applied

## User Preferences

Preferred communication style: Simple, everyday language.