# DeskLite — Customer Support Ticket & SLA Tracker

A clean, lightweight, portfolio-grade customer support ticket and SLA tracking application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase** (Auth, PostgreSQL, Row-Level Security, and Realtime).

Designed to run completely on free tiers with zero paid APIs or external email servers.

---

## Features

- **Role-Based Auth (`customer` & `agent`):** Email/password login and sign-up backed by Supabase Auth and a `profiles` table.
- **One-Click Recruiter Demo:** "Try Demo" buttons on `/login` for instant **Demo Customer** and **Demo Agent** access.
- **Customer Portal:**
  - Create new tickets with Title, Category (`Billing`, `Technical`, `Account`, `General`), Priority (`Low`, `Medium`, `High`, `Urgent`), and Description.
  - Auto-generated human-readable ticket codes (`TKT-1001`, `TKT-1002`, ...) via a PostgreSQL sequence.
  - Live conversation thread with real-time replies (internal agent notes are strictly hidden via Supabase RLS).
- **Support Agent Dashboard:**
  - Summary metric cards: **Open Tickets**, **Overdue (SLA)**, **Resolved Today**, **Total Active**.
  - Search by ticket code or title, and filter by Status, Priority, and Category.
  - Toggle between **Table View** and **Kanban Board** grouped by status.
  - Automatic SLA countdown badges (`On Track`, `Due Soon`, `Overdue`) calculated from `created_at` + Priority (`Urgent`: 2h, `High`: 8h, `Medium`: 24h, `Low`: 48h).
  - Status & priority updates and an **Internal Note** toggle (styled in amber and hidden from customers by RLS).

---

## Project Structure

```text
supabase/
  schema.sql                     # Tables, sequence, triggers, RLS policies, Realtime & optional seed SQL
src/
  lib/
    supabase.ts                  # Supabase singleton client helper
    sla.ts                       # Pure SLA calculation & formatting utilities
  types/
    database.ts                  # TypeScript interfaces & enum constants
  components/
    AuthProvider.tsx             # Auth session & profile context
    ToastProvider.tsx            # Action toast notifications
    StatusBadges.tsx             # Status, Priority, Category & SLA badges
    Navbar.tsx                   # Top navigation bar
    MetricCards.tsx              # Agent dashboard summary cards
    TicketFormModal.tsx          # New ticket creation modal
    TicketTable.tsx              # Table & Kanban board views
    TicketDetailView.tsx         # Ticket details, Realtime thread & internal notes
  app/
    layout.tsx                   # Root layout with providers
    globals.css                  # Tailwind CSS styles
    page.tsx                     # Redirects to /dashboard or /login
    login/page.tsx               # Login, Sign Up & Try Demo screen
    dashboard/page.tsx           # Customer Portal / Agent Dashboard
    tickets/[id]/page.tsx        # Ticket detail & reply thread
```

---

## Setup Guide

### 1. Install Dependencies

```bash
npm install
```

### 2. Create a Supabase Project

1. Sign up at [supabase.com](https://supabase.com) and create a new free-tier project.
2. Go to **Project Settings → API** and copy your **Project URL** and **anon public key**.

### 3. Run the Database Schema

1. Open the **SQL Editor** in your Supabase dashboard.
2. Paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql) and click **Run**.

This sets up:
- `profiles`, `tickets`, and `ticket_messages` tables
- `ticket_code_seq` for auto-generating `TKT-1001`, `TKT-1002`, etc.
- Triggers for auto-creating profiles, updating `updated_at`, and tracking `resolved_at`
- Row-Level Security (RLS) policies enforcing customer isolation and hiding `is_internal = true` messages
- Supabase Realtime publication on `tickets` and `ticket_messages`

### 4. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in your Supabase credentials and demo account credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

NEXT_PUBLIC_DEMO_CUSTOMER_EMAIL=customer@desklite.demo
NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD=ChangeMe123!

NEXT_PUBLIC_DEMO_AGENT_EMAIL=agent@desklite.demo
NEXT_PUBLIC_DEMO_AGENT_PASSWORD=ChangeMe123!
```

### 5. Create the Two Demo Accounts in Supabase

1. In Supabase, go to **Authentication → Users → Add user → Create new user**.
2. Create the **Customer** account (e.g. `customer@desklite.demo` with your chosen password) and enable **Auto Confirm User**.
3. Create the **Agent** account (e.g. `agent@desklite.demo` with your chosen password) and enable **Auto Confirm User**.
4. Promote the agent account's role in the **SQL Editor**:

```sql
update public.profiles
set role = 'agent', full_name = 'Jordan Lee'
where id = (select id from auth.users where email = 'agent@desklite.demo');
```

5. *(Optional)* Uncomment and run **Section 6 (Optional Seed Data)** in `supabase/schema.sql` to populate realistic sample tickets and messages (including an internal agent note).

### 6. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Customer** or **Agent** on the login screen.
