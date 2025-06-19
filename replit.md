# ShiftSyncPro - Project Documentation

## Overview
ShiftSyncPro is a shift management and swap application for paramedics. The system allows users to manage their schedules, request shift swaps, and communicate with colleagues.

## Recent Changes (June 19, 2025)

### ✅ PRODUCTION AUTHENTICATION ISSUE RESOLVED
**Issue**: 401 Unauthorized errors in deployed app while local development worked fine
**Root Cause**: Environment detection logic incorrectly flagging development as production, causing session cookie mismatches
**Solution**: 
- Fixed production environment detection to distinguish between Replit development and actual deployment
- Corrected session cookie security settings for Replit environment
- Improved message count API error handling to prevent 500 errors
- Updated session configuration for consistent behavior across environments

**Result**: Authentication now works consistently between local and deployed versions:
- ✅ Fixed environment detection (`isProduction` vs `isReplit` flags)
- ✅ Corrected session cookie `secure` flag configuration
- ✅ Stable session persistence across page reloads
- ✅ All protected API endpoints working in production
- ✅ Shift creation and management fully functional

### Technical Details
- Environment Detection: Only `REPLIT_DEPLOYMENT` or `NODE_ENV=production` triggers production mode
- Session Cookies: `secure: isReplit` ensures HTTPS compatibility in all Replit environments
- Cookie Settings: `sameSite: "lax"` for better cross-origin compatibility
- Message Count API: Enhanced error handling prevents UI disruptions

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