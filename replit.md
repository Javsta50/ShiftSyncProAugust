# ShiftSyncPro - Project Documentation

## Overview
ShiftSyncPro is a shift management and swap application for paramedics. The system allows users to manage their schedules, request shift swaps, and communicate with colleagues.

## Recent Changes (June 19, 2025)

### ✅ EMAIL VERIFICATION SYSTEM IMPLEMENTED
**Feature**: Complete email verification system with NHS domain restrictions
**Implementation**: 
- Enhanced database schema with email verification fields (emailVerified, emailVerificationToken, emailVerificationExpires)
- Added NHS email domain validation (@wmas.nhs.uk only) in registration
- Created email service using nodemailer for verification emails
- Implemented protected routes requiring email verification for swap features
- Built frontend components: EmailVerificationBanner and verify-email page
- Added middleware to check verification status before accessing swap functionality

**Result**: Secure authentication system with required email verification:
- ✅ Only @wmas.nhs.uk email addresses permitted for registration
- ✅ Verification emails sent automatically upon signup
- ✅ Email verification banner shows for unverified users
- ✅ Swap features blocked until email verification (403 responses)
- ✅ User-friendly verification flow with resend capability
- ✅ Automatic redirect to dashboard after successful verification

### ✅ SHIFT TIME COPYING BUG RESOLVED
**Issue**: When converting shifts to "Seeking Coverage", times weren't consistently copying from the original shift
**Root Cause**: Frontend time preservation logic and server-side auto-matching had inconsistent priority handling
**Solution**: 
- Enhanced frontend logic to prioritize existing shift times when converting to seeking coverage
- Improved server-side auto-matching with clear priority system:
  - Priority 1: Preserve original shift times when converting existing shifts
  - Priority 2: Use times provided from frontend
  - Priority 3: Find matching shifts on same date
- Updated both POST and PATCH API endpoints for consistency
- Added informative auto-match messages for user feedback

**Result**: Time copying now works consistently for all shift conversions:
- ✅ Converting "18:30–06:30 Night Shift" to "Seeking Coverage" preserves exact times
- ✅ All shift types (Day/Night) maintain their original times when seeking coverage
- ✅ Auto-matching fallback works when no existing times available
- ✅ User sees confirmation message when times are preserved or auto-matched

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
- `/api/auth/*` - Authentication endpoints (including email verification)
- `/api/shifts/*` - Shift management (email verification required for creation)
- `/api/messages/*` - Messaging system
- `/api/swap-requests/*` - Shift swap functionality (email verification required)
- `/verify-email` - Email verification page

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