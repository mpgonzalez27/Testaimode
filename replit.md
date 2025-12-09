# AI Entrepreneur Hub

An all-in-one dashboard for streamlining startup management where the user acts as board chair and AI agents fill C-suite roles (CEO, CFO, Legal, HR, CTO, CMO, COO, DEVELOPER).

## Overview

This application provides:
- **Natural Language Company Creation**: Say "Build me a SaaS analytics company" and the system creates a company with AI-powered C-suite agents
- **AI Agent Board**: Each company has AI agents playing executive roles that communicate and make decisions
- **Real-time Activity Feed**: Track all agent actions, decisions, and communications
- **Persistent Memory**: Agents retain context, learnings, and preferences
- **Self-Improvement**: Agents suggest system enhancements

## Project Architecture

```
├── client/                    # React frontend
│   └── src/
│       ├── components/        # Reusable UI components
│       ├── pages/             # Page components (Dashboard, Companies, etc.)
│       ├── hooks/             # Custom hooks (use-websocket.ts)
│       └── lib/               # Utilities (queryClient, theme)
├── server/                    # Express backend
│   ├── routes.ts              # API endpoints + WebSocket server
│   ├── storage.ts             # Database storage layer
│   ├── aiAgents.ts            # AI agent orchestration system
│   └── db.ts                  # Drizzle ORM database connection
└── shared/
    └── schema.ts              # Database schema and types
```

## Key Features

### Command Interface
Natural language commands processed by AI:
- `"Build me a [industry] company"` - Creates company with recommended agents
- General directives are routed to the CEO agent for response

### Agent System
- **Role-based AI**: Each role (CEO, CFO, CTO, CMO, Legal, HR, COO, DEVELOPER) has specialized prompts
- **Agent Communication**: Agents can message each other for collaboration
- **Memory Persistence**: Key decisions and learnings are stored
- **Self-Improvement**: Agents suggest workflow/feature improvements
- **Developer Agent**: Sam Replit can build actual software with AI-powered code generation

### Real-time Updates
WebSocket connection broadcasts:
- Company created/updated
- Agent status changes
- New activities and communications
- Improvement suggestions

## Tech Stack

- **Frontend**: React, TypeScript, Tailwind CSS, Shadcn UI, TanStack Query
- **Backend**: Express.js, TypeScript, Drizzle ORM
- **Database**: PostgreSQL (Neon-backed via Replit)
- **AI**: OpenAI GPT-5 via Replit AI Integrations (no API key needed)
- **Real-time**: WebSockets
- **Storage**: Replit Object Storage (available for file uploads)

## Database Schema

- `companies` - Startup/business entities
- `agents` - AI agents assigned to companies
- `agent_messages` - Agent-to-agent communication
- `activities` - Log of all agent actions
- `memories` - Persistent knowledge storage
- `improvements` - System enhancement suggestions
- `board_commands` - Commands from board chair
- `financial_transactions` - Automated accounting records with Zod validation
- `calendar_events` - Event management with reminders and company/agent assignment
- `knowledge_entries` - Cross-company learning and best practices repository
- `dev_projects` - Software development projects built by Developer agent
- `dev_files` - Code files within development projects
- `dev_logs` - Build, test, and deployment logs for projects
- `board_room_messages` - Board room chat messages with user and agent participants

## Running the Application

```bash
npm run dev        # Start development server
npm run db:push    # Push schema to database
```

## Design System

Following Linear-inspired design with:
- Inter font family
- Dark/light mode support
- Consistent spacing and borders
- Role-based color coding for agents

## Recent Changes

- Initial implementation (December 2024)
- Full CRUD API for all entities
- AI agent orchestration with GPT-5
- Real-time WebSocket updates
- Company creation via natural language
- Automated Accounting Records with Zod schema validation, field whitelisting, status transitions
- Calendar Integration with events, reminders, company/agent assignment
- Knowledge Base for cross-company learning with categorization, tagging, success scoring
- **Background Worker System (December 2024)**: Continuous agent operation with 30-second interval processing
  - Agents work autonomously even when user is away
  - Task start/end activity logging for visibility
  - Real-time WebSocket broadcasts for agent status changes
  - Dashboard worker status indicator showing active/idle state and pending tasks
- **Company Kickoff Workflow (December 2024)**: Interactive company onboarding
  - CEO generates 3-5 clarifying questions after company creation
  - Questions appear as blocked_user tasks in Task Center "Waiting on You" tab
  - Users answer via textarea in expanded task view
  - Answers stored in agent memory for context
  - After all questions answered, CEO generates action plan with 3-4 initial tasks
  - Fallback questions and action plan items ensure workflow continues even if AI fails
- **Responsive UI Improvements (December 2024)**: Mobile-friendly dashboard
  - Task Center tab panels now have scrollable containers (300px height)
  - Mobile view toggle button in header (smartphone/monitor icons)
  - Mobile mode: single-column layout, condensed header, smaller buttons
  - Setting persists to localStorage
- **Development Feature (December 2024)**: AI-powered software development
  - Developer agent (Sam Replit) can build software for each company
  - Development page with project tracking and code viewer
  - **Autonomous building**: Just describe what you want - Sam decides tech stack, architecture, and file structure
  - AI code generation via GPT-5 for project files
  - Build/test/deployment logs tracking
  - Project progress monitoring (0-100%)
  - Real-time auto-refresh while building
  - "Add Feature" button for follow-up requests after initial build
- **Board Room Chat (December 2024)**: Real-time discussions with management team
  - Chat interface for board meeting-style discussions with all C-suite agents
  - Intelligent agent routing: messages analyzed for relevance to specific roles
  - Cost-lean design: max 3 agents respond per message based on content keywords
  - CEO responds to strategic topics or when no specific role matches
  - Real-time WebSocket updates for instant message delivery
  - Per-company message history with full conversation persistence
