# AI Entrepreneur Hub - Design Guidelines

## Design Approach

**System Selection: Linear-inspired Modern Dashboard**
- Rationale: Productivity-focused, information-dense application requiring clarity, efficiency, and professional aesthetics
- Key principles: Clean hierarchy, efficient data display, purposeful whitespace, subtle sophistication

## Core Design Elements

### Typography System
**Font Stack:**
- Primary: Inter (via Google Fonts CDN)
- Monospace: JetBrains Mono (for code, IDs, technical data)

**Hierarchy:**
- Dashboard Title: text-2xl font-semibold tracking-tight
- Section Headers: text-lg font-semibold
- Company Names: text-base font-semibold
- Agent Names/Roles: text-sm font-medium uppercase tracking-wide
- Body Text: text-sm font-normal
- Metadata/Timestamps: text-xs font-normal
- Code/Technical: text-xs font-mono

### Layout & Spacing System
**Tailwind Units:** Standardize on 2, 4, 6, 8, 12, 16, 24 units
- Component padding: p-4, p-6, p-8
- Section gaps: gap-4, gap-6, gap-8
- Page margins: 24 (desktop), 16 (mobile)
- Card spacing: p-6

**Grid Structure:**
- Main dashboard: Three-column layout (sidebar-main-panel)
- Sidebar: Fixed width 256px (w-64)
- Main content: Flexible, max-w-7xl centered
- Right panel: 320px (w-80) for contextual information

## Component Library

### Navigation
**Top Bar:**
- Fixed position, full-width, h-16
- Contains: Logo, global search, notification bell, user profile
- Backdrop blur effect for depth

**Left Sidebar:**
- Company switcher at top (dropdown with company list)
- Navigation sections: Dashboard, Companies, Agents, Activity, Files, Settings
- Icon + Label pattern using Heroicons
- Active state: subtle background with border accent

### Dashboard Components

**Command Interface (Primary Feature):**
- Prominent centered input at top of main content
- Large textarea with placeholder "Create a new company or give instructions to your board..."
- Submit button: "Execute Command"
- Recent commands history below (collapsed list)

**Company Cards:**
- Grid layout: grid-cols-1 md:grid-cols-2 lg:grid-cols-3
- Each card shows: Company name, status badge, agent count, recent activity timestamp
- Hover state: subtle lift (shadow-md to shadow-lg transition)
- Quick actions: View, Configure, Archive icons

**Agent Status Display:**
- Horizontal list of agent avatars with role labels
- Status indicators: Green (active), Yellow (processing), Gray (idle)
- Click to view agent's current task and memory

**Activity Feed:**
- Timeline-style vertical list
- Each item: Agent avatar, action description, timestamp, company context
- Agent-to-agent communications highlighted with connecting lines
- Expandable details for each activity

**Memory Dashboard:**
- Tabbed interface: By Company, By Agent, Global Insights
- Search and filter capabilities
- Timeline view of decisions and learnings
- Tag system for categorization

### Forms & Inputs

**Standard Input:**
- Border-based design (border rounded-lg)
- Focus states with ring treatment
- Labels above inputs (text-sm font-medium mb-2)

**Agent Configuration:**
- Role selector (dropdown)
- Capability toggles (checkbox list)
- Memory scope settings (radio buttons)
- Integration permissions (toggle switches)

### Data Visualization

**Metrics Cards:**
- Small stat cards showing: Active companies, Total agents, Tasks completed, System health
- Large number (text-3xl font-bold) with label below
- Trend indicator (up/down arrow with percentage)

**Agent Communication Graph:**
- Node-based visualization showing agent interactions
- Lines between nodes for recent communications
- Thickness indicates communication frequency

**Company Health Dashboard:**
- Progress bars for different metrics (revenue, tasks, agent utilization)
- Status icons (checkmark, warning, error)
- Comparative view across all companies

### Overlays & Modals

**Company Creation Modal:**
- Large modal (max-w-2xl)
- Step indicator at top
- Multi-step form: Company details, Initial agents, Integrations
- Preview panel showing what will be created

**Agent Detail Sidebar:**
- Slide-in from right (w-96)
- Sections: Current task, Recent actions, Memory snippets, Performance metrics
- Quick actions at bottom

**Notification Center:**
- Dropdown from top-right bell icon
- Grouped by: Agent updates, System alerts, Company milestones
- Mark all as read / View all link

## Layout Patterns

**Dashboard Home:**
- Command interface at top (prominent, centered)
- Metrics row (4 cards across on desktop)
- Two-column: Active companies (left 2/3) + Recent activity (right 1/3)
- Quick actions footer

**Company View:**
- Header: Company name, status, quick stats
- Agent board (grid showing all C-suite agents)
- Tabs: Overview, Activity, Files, Settings
- Real-time updates indicator

**Agent Management:**
- Table view with sortable columns
- Filters: Role, Status, Company
- Bulk actions toolbar
- Individual agent cards on mobile

## Icons & Assets

**Icon Library:** Heroicons (outline for nav, solid for actions)
**Key Icons Needed:**
- Building/Office (companies)
- Users/Team (agents)  
- Activity/Pulse (status)
- Mail (communications)
- Folder (files)
- Settings/Cog (configuration)
- Plus (create new)
- Check/X (status indicators)

**Images:**
No hero images required. This is a pure application interface.
Consider: Agent avatars (generated or default icons), Company logos (user uploaded via Object Storage)

## Responsive Behavior

**Desktop (lg:):** Three-column layout, full feature set
**Tablet (md:):** Collapsible sidebar, two-column main content
**Mobile:** Single column, hamburger menu, bottom navigation for primary actions, swipe gestures for agent cards

## Interaction Patterns

**Animations:** Minimal and purposeful only
- Page transitions: Fade in (200ms)
- Loading states: Subtle pulse on skeleton screens
- Success feedback: Quick checkmark animation
- NO decorative animations

**Real-time Updates:**
- Toast notifications for agent actions (bottom-right)
- Subtle badge updates on navigation items
- Live activity feed with smooth scroll

**States:**
- Loading: Skeleton screens matching component structure
- Empty: Helpful illustrations with CTAs
- Error: Clear messaging with recovery actions

This system prioritizes clarity, efficiency, and scalability for managing complex multi-agent operations across multiple companies simultaneously.