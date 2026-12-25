# AcadFlow

**Create once. Format once. Use everywhere.**

AcadFlow is an academic productivity platform for students — create structured project data once and generate reports, presentations, posters, and more.

## Tech Stack

- **Frontend:** React + TypeScript + Tailwind CSS + Vite
- **Backend:** Node.js + Express.js
- **Database:** MongoDB
- **Auth:** JWT

## Project Structure

```
AcadFlow/
├── client/          # React frontend
│   └── src/
│       ├── components/   # UI, layout, auth components
│       ├── pages/        # All page components
│       ├── context/      # Auth context
│       ├── hooks/        # Custom hooks (auto-save)
│       ├── services/     # API calls
│       └── types/        # TypeScript types
├── server/          # Express backend
│   └── src/
│       ├── models/       # MongoDB schemas
│       ├── routes/       # API routes
│       ├── controllers/  # Route handlers
│       ├── middleware/   # Auth middleware
│       └── utils/        # Document generation, citations, AI
└── package.json     # Root scripts
```

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB running locally (or MongoDB Atlas URI)

### Setup

```bash
# Install root dependencies
npm install

# Install client & server dependencies (if not already)
cd client && npm install && cd ..
cd server && npm install && cd ..

# Copy environment file
cp server/.env.example server/.env
# Edit server/.env with your MongoDB URI

# Seed templates and admin user
cd server && npm run seed && cd ..
```

### Run Development

```bash
# From root — runs both client and server
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

### Default Admin Account

After seeding:
- Email: `admin@acadflow.com`
- Password: `admin@123`

## Key Features

- **Single Source of Truth** — Project academic data drives all documents
- **Dynamic Sync** — Changes propagate to affected documents
- **Document Generation** — Report, Presentation, Poster from one dataset
- **Block-based Editor** — Drag-and-drop sections with academic formatting
- **Template Library** — Recommended templates based on education level
- **Citation Manager** — APA, IEEE, MLA, Chicago styles
- **AI Assistant** — Writing suggestions (mock — ready for real AI API)
- **Auto-save** — Changes saved automatically
- **Export** — DOCX, PDF, PPTX formats
- **Admin Panel** — User and template management

## Data Architecture

```
User → Project → Academic Data → Documents
                      ↓
              Report / Presentation / Poster
```

Project `academicData` is the primary source. Documents are generated views that sync when data changes (preserving user customizations).

## For Your Team

Code is organized simply:
- One file per page in `client/src/pages/`
- API calls centralized in `client/src/services/api.ts`
- Backend follows models → controllers → routes pattern
- Shared UI components in `client/src/components/ui/`
