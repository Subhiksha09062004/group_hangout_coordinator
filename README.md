# Group Hangout Coordinator

A self-contained social planning app where friend groups can create hangouts, add options, vote, share opinions, and finalise decisions together.

## Tech Stack

- **Frontend:** React (Vite), React Router v6, Tailwind CSS, shadcn/ui, Zustand, Lucide React, React Hot Toast
- **Backend:** Supabase (PostgreSQL, Auth, Realtime)

## Quick Start

### 1. Supabase setup

1. Create a project at [supabase.com](https://supabase.com)
2. Open **SQL Editor** and run the full database setup:
   ```
   supabase/schema.sql
   ```
   (All DB files are in the `supabase/` folder — see `supabase/README.md`.)
3. In **Authentication → Providers → Email**:
   - Enable **Email** provider
   - Turn **OFF** “Confirm email” (this app does not use confirmation emails)
4. In **Database → Replication**, confirm `votes`, `opinions`, and `decisions` are in the realtime publication (the migration adds them)

### 2. Environment variables

```bash
cp .env.example .env
```

Fill in your Supabase URL and anon key from **Project Settings → API**.

### 3. Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### Reminders (in-app)

After running `schema.sql`, reminders sync when you open the app (bell icon in the header):

- **Voting deadline** within 24h or 1h (if the group has not finalised yet)
- **Hangout** within 24h or 1h after a decision is confirmed (needs a proposed date on the winning option)
- **Vote needed** if you have not voted and voting is still open

Enable **browser notifications** in the bell menu → settings (gear). Email reminders save a preference only; automated email requires a Supabase Edge Function.

## Routes

| Route | Description |
|-------|-------------|
| `/auth` | Login & sign up |
| `/dashboard` | Your groups, create/join |
| `/groups/new` | Create a new group |
| `/groups/:id` | Main group page (vote, opinions, finalise) |
| `/groups/:id/options/new` | Add a hangout option |

## Features

- Email/password auth with profile creation
- Create groups with auto-generated 6-character invite codes
- Join groups via invite code
- Add hangout options with venue, date, time, notes
- One vote per user per group (toggle to remove)
- Live vote counts via Supabase Realtime
- Opinion threads with yes/maybe/no reactions
- Admin finalises decision; can reopen voting
- Member management (admin can remove members)
- In-app reminders for voting deadlines and confirmed hangouts (24h / 1h), with optional browser notifications

## Project Structure

```
src/
  components/   auth, groups, options, opinions, ui, layout
  pages/        AuthPage, DashboardPage, GroupPage, ...
  hooks/        useAuth, useGroup, useVotes, useOpinions
  lib/          supabaseClient, helpers, utils
  store/        authStore (Zustand)
```
