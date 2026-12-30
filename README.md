# ShiftSyncPro - Compressed Documentation

## Overview
ShiftSyncPro is a shift management and swap application designed for paramedics. Its primary purpose is to streamline schedule management, facilitate shift exchanges, and enable seamless communication among colleagues. The project aims to provide a robust, intuitive platform that enhances operational efficiency for emergency medical services personnel.

## User Preferences
*Document any user-specific preferences here as they are communicated*

## System Architecture

### UI/UX Decisions
The application features a professional design consistent with modern web applications, utilizing a Card-based styling approach for components. It employs a responsive design ensuring optimal display across mobile, tablet, and desktop devices. Specific design elements include a yellow color scheme for attention-grabbing notifications and a blue theme for distinguishing sections like tutorials. The interface prioritizes clarity, with elements like system request numbers being hidden to focus on relevant shift information, and progressive disclosure of detailed availability in the Browse Hub to reduce initial clutter.

### Technical Implementations
ShiftSyncPro is built with a clear separation between its backend and frontend. The backend is developed using Express.js with TypeScript, leveraging Drizzle ORM for database interactions with Neon PostgreSQL. Authentication is session-based, and file uploads are handled via Multer. Real-time communication is enabled through WebSockets. The frontend is a React application written in TypeScript, utilizing Wouter for routing, TanStack Query for server state management, and Shadcn/ui components styled with Tailwind CSS for the user interface. Authentication on the frontend is context-based, supporting persistent sessions.

### Feature Specifications
Key functionalities include comprehensive shift management (creation, editing, seeking coverage, rest days), a robust shift swap request system, and an integrated messaging system. The system enforces strict registration validation, requiring NHS emails and specific paramedic ID formats. It includes features like a welcome popup for first-time users, immediate dashboard access post-signup, and embedded YouTube tutorials. The "Browse Hub" allows users to view and filter clinician availability based on hub, date ranges, clinical grade, and urgent status, with enhanced real-time updates and chronological sorting for availability.

### System Design Choices
The architecture emphasizes data integrity through both frontend and backend validation. It prioritizes a smooth user experience, evidenced by features like simplified account setup, auto-matching of shift times for seeking coverage, and clear, concise messaging throughout the application. Environment detection logic is carefully managed to ensure consistent behavior across development and deployment environments. The system is designed to be highly reactive, with real-time cache invalidation and refetching mechanisms for up-to-date data display.

## External Dependencies
- **PostgreSQL**: Primary database for all application data, managed via Neon.
- **Drizzle ORM**: Used for interacting with the PostgreSQL database from the backend.
- **Firebase**: Formerly used for email verification, now removed from core signup flow.
- **Multer**: Used for handling file uploads, specifically Excel/XLS for shift imports.
- **YouTube**: Embedded for tutorials within the profile page.

## Running the App
Requires Node 20 or later.

1. `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `SESSION_SECRET` and `PORT`.
3. `npm run db:push` creates or updates the database tables.
4. Optional: `npm run db:seed` adds 10 sample users with shifts and swap requests. It needs `NEON_BRANCH` set to a development branch and refuses to run against production. Rerunning it replaces the sample data.
5. `npm run dev` starts the app. Sign-up and password reset codes are printed to the terminal unless email is set up. Check email settings with `npm run email:test -- you@example.com`.

## Deployment
Works on any Node host that runs a long-lived server (WebSockets are used).

- Build: `npm ci && npm run build` (keep dev dependencies installed; the built server imports `vite`)
- Start: `npm run start`
- Set `DATABASE_URL` and a unique `SESSION_SECRET`. `PORT` defaults to 5000.
- Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `EMAIL_FROM`, which send sign-up and password reset codes. Without them, nobody can sign up.
- Serve over HTTPS behind one proxy that sends `X-Forwarded-Proto`. Session cookies are HTTPS-only in production, so login won't work over plain HTTP.