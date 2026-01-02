# Mount View Hotel Skardu

## Overview

This is a full-stack hotel management system for Mount View Hotel Skardu, featuring both a public-facing website for guests and an internal employee portal for hotel operations. The application handles room bookings, restaurant POS, guest management, and administrative functions.

The public website includes pages for rooms, restaurant menu, local attractions, and online booking. The employee portal manages front desk operations, room assignments, booking approvals, restaurant orders, and settings like floor-wise Wi-Fi passwords.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **Routing**: Wouter for client-side routing (lightweight alternative to React Router)
- **Styling**: Tailwind CSS with shadcn/ui component library (New York style variant)
- **State Management**: TanStack React Query for server state, React useState for local state
- **Animations**: Framer Motion for page transitions and UI animations
- **Form Handling**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with tsx for development execution
- **API Pattern**: RESTful API endpoints prefixed with `/api`
- **Build System**: Custom build script using esbuild for server bundling and Vite for client

### Data Layer
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: `shared/schema.ts` - shared between client and server
- **Validation**: Drizzle-Zod for automatic schema-to-validation conversion
- **Current Storage**: In-memory storage (`MemStorage` class) with interface ready for database migration

### Project Structure
```
├── client/           # React frontend application
│   ├── src/
│   │   ├── components/   # UI components and layouts
│   │   ├── pages/        # Route page components
│   │   ├── hooks/        # Custom React hooks
│   │   └── lib/          # Utilities and mock data
├── server/           # Express backend
│   ├── routes.ts     # API route definitions
│   ├── storage.ts    # Data access layer
│   └── static.ts     # Static file serving
├── shared/           # Shared code between client/server
│   └── schema.ts     # Database schema and types
└── attached_assets/  # Hotel images and reference documents
```

### Authentication Pattern
- Session-based authentication using localStorage on client
- Master account (`shehzad`) has elevated permissions for admin features
- Employee accounts require approval workflow

### Room Management Logic
- Rooms organized by floor: 1st Floor (MV 101-114), 2nd Floor (MV 201-211), Top Floor (King 401)
- Room statuses: Available, Booked, Occupied
- Booking flow: Guest submits → Pending → Employee assigns room → Confirmed

## External Dependencies

### Database
- **PostgreSQL**: Primary database (configured via `DATABASE_URL` environment variable)
- **Drizzle Kit**: Database migrations stored in `/migrations`

### UI Component Libraries
- **Radix UI**: Headless UI primitives (dialogs, dropdowns, forms, etc.)
- **shadcn/ui**: Pre-built component styling on top of Radix
- **Lucide React**: Icon library

### Build & Development Tools
- **Vite**: Frontend dev server and bundler
- **esbuild**: Server-side bundling for production
- **PostCSS/Autoprefixer**: CSS processing

### Replit-Specific Integrations
- **@replit/vite-plugin-runtime-error-modal**: Error overlay in development
- **@replit/vite-plugin-cartographer**: Development tooling
- **@replit/vite-plugin-dev-banner**: Development environment indicator
- **connect-pg-simple**: PostgreSQL session store (available for session management)

### Form & Validation
- **Zod**: Schema validation
- **React Hook Form**: Form state management
- **@hookform/resolvers**: Zod integration with React Hook Form

### Date Handling
- **date-fns**: Date manipulation and formatting