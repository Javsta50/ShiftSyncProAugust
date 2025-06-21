# ShiftSyncPro - Project Documentation

## Overview
ShiftSyncPro is a shift management and swap application for paramedics. The system allows users to manage their schedules, request shift swaps, and communicate with colleagues.

## Recent Changes (June 21, 2025)

### ✅ FIREBASE EMAIL VERIFICATION SYSTEM IMPLEMENTED
**User Request**: Complete Firebase authentication with email verification that blocks access until verified
**Implementation**: 
- Integrated Firebase Authentication with NHS email validation (@wmas.nhs.uk only)
- Automatic verification email sent upon registration
- Login and app access completely blocked until email verification is confirmed
- Persistent email verification screen that cannot be bypassed
- Resend verification email functionality with 60-second cooldown timer
- Auto-checking verification status every 5 seconds
- Enhanced error handling and user feedback
- Database registration only occurs after Firebase email verification

**Result**: Users must verify their NHS email before accessing any app features:
- ✅ Firebase account creation with automatic verification email
- ✅ Access blocked with red warning message until verification complete
- ✅ Persistent verification screen that won't disappear until confirmed
- ✅ Manual verification check with real-time status updates
- ✅ Resend email option with proper cooldown protection
- ✅ Only verified users can complete registration and login process

### ✅ DASHBOARD NOTIFICATION MESSAGE UPDATE
**User Request**: Updated notification text to provide clearer guidance for new users
**Implementation**: 
- Kept yellow color scheme as requested
- Updated message to emphasize ShiftSyncPro's mission and ease of use
- Added guidance about reading Guide section before first swap
- Included instructions about setting status to green for visibility
- Mentioned both manual and XLS upload options for shifts

**Result**: Dashboard notification now provides comprehensive onboarding guidance:
- ✅ Clear mission statement about helping with shift swaps
- ✅ Guidance to read Guide section before first use
- ✅ Instructions to set status to green for visibility
- ✅ Information about shift upload methods (manual/XLS)
- ✅ Maintained yellow attention-grabbing color scheme

### ✅ REGISTRATION SECURITY ENHANCEMENTS
**New Features**: Enhanced registration form with strict validation requirements
**Implementation**: 
- Email validation: Only accepts @wmas.nhs.uk addresses
- Paramedic ID validation: Limited to exactly 8 numeric digits
- Input filtering: Paramedic ID field automatically removes non-numeric characters
- Security: Email placeholder text removed to prevent unauthorized format disclosure
- Both frontend and backend validation ensures data integrity

**Result**: Registration now enforces NHS email requirements and proper ID formatting:
- ✅ Email validation with @wmas.nhs.uk requirement
- ✅ Paramedic ID restricted to 8 numbers only
- ✅ Real-time input validation and filtering
- ✅ Error messages guide users without revealing format to unauthorized users
- ✅ Server-side validation prevents bypass attempts

## Previous Changes (June 19, 2025)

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