# ShiftSyncPro - Project Documentation

## Overview
ShiftSyncPro is a shift management and swap application for paramedics. The system allows users to manage their schedules, request shift swaps, and communicate with colleagues.

## Recent Changes (June 19, 2025)

### ✅ MAJOR AUTHENTICATION FIX COMPLETED
**Issue**: 401 Unauthorized errors preventing all core functionality
**Root Cause**: Session store table name mismatch and session persistence issues
**Solution**: 
- Fixed database session store configuration (session table vs sessions table)
- Simplified session handling to prevent data loss during login/registration
- Updated session security settings for production deployment

**Result**: All core functionality now working:
- ✅ User authentication and session persistence
- ✅ Shift creation and management APIs
- ✅ File upload functionality  
- ✅ Messaging system
- ✅ Protected API endpoints

### Technical Details
- Fixed `DatabaseStorage` session store table name: `'session'` (matches existing DB table)
- Removed session regeneration that was causing userId loss
- Updated session cookie settings for Replit deployment environment
- Simplified message count API to prevent 500 errors

## Project Architecture

### Backend (Express.js + TypeScript)
- **Authentication**: Session-based with PostgreSQL session store
- **Database**: Drizzle ORM with Neon PostgreSQL
- **API Structure**: RESTful endpoints with authentication middleware
- **File Upload**: Multer for Excel/XLS shift imports
- **Real-time**: WebSocket for messaging

### Frontend (React + TypeScript)
- **Routing**: Wouter for navigation
- **State**: TanStack Query for server state
- **UI**: Shadcn/ui components with Tailwind CSS
- **Authentication**: Context-based auth with persistent sessions

### Key Routes
- `/api/auth/*` - Authentication endpoints
- `/api/shifts/*` - Shift management
- `/api/messages/*` - Messaging system
- `/api/swap-requests/*` - Shift swap functionality

## Environment Variables
Access through Replit's Secrets tab:
- `DATABASE_URL` - PostgreSQL connection string (auto-configured)
- `SESSION_SECRET` - Session encryption key
- `NODE_ENV` - Environment setting

## Deployment Status
- **Current**: Deployed on Replit with working authentication
- **Database**: Neon PostgreSQL with persistent sessions
- **Domain**: Available via Replit deployment URL

## User Preferences
*Document any user-specific preferences here as they are communicated*

## Development Notes
- Sessions persist for 30 days
- File uploads support Excel (.xlsx, .xls) formats
- Real-time messaging via WebSocket on /ws endpoint
- Hub-based user filtering for swap requests

## Recent Fixes Applied
1. Session store table name correction
2. Authentication middleware improvements  
3. Cookie security configuration for production
4. Error handling for message count API
5. File upload authentication flow fixes