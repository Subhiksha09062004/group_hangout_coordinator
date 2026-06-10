# Database (Supabase)

All SQL for this app is in **one file**:

## `schema.sql`

Run the **entire** file in Supabase → **SQL Editor** → **New query** → **Run**.

Safe to re-run (uses `IF NOT EXISTS`, `DROP POLICY IF EXISTS`, function drops at the top).

### Before running

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. **Authentication → Providers → Email** → turn **OFF** “Confirm email” (for local testing)

### After running

1. Copy `.env.example` to `.env` and add your Supabase URL + anon key
2. `npm install` then `npm run dev`

### If paste fails in the browser

Open `supabase/schema.sql` from disk in VS Code/Cursor, copy all (Ctrl+A), paste into SQL Editor.  
If the editor truncates long text, copy in two halves: lines 1–330, then 331–end.

### Join request stuck on “Sending request…” or admin sees nothing

Re-run the full **`schema.sql`** in SQL Editor (safe to re-run). Then restart `npm run dev`.

### “Location table missing” when saving your address

Re-run the **entire** **`schema.sql`** in SQL Editor (the migrations section at the end adds `member_locations`).  
Wait ~10 seconds, refresh the app, then try again. Check **Table Editor → `member_locations`** exists.

### What is included

- Tables: profiles, groups, group_members, join_requests, hangout_options, option_ratings, member_locations, votes, opinions, decisions
- Signup trigger (`handle_new_user`)
- Join flow: `request_join_by_invite`, `approve_join_request`, `reject_join_request`, `list_pending_join_requests`
- Voting deadline: `groups.voting_deadline` (admins set “score by” date/time; dashboard shows who has not finished scoring)
- Option scoring: `option_ratings` — Cost / Distance / Fun (1–5 each), weighted rank via `score_weight_*` on groups
- Smart meetup: `member_locations` (private per user), venue geocoding, `get_option_travel_times` / `get_group_fairness_summary` RPCs
- Outdoor weather: `hangout_options.is_outdoor` + Open-Meteo forecast → ☀️ / 🌧️ badge on proposed date
- Group chat: `group_messages` — **Group chat** tab; **Unsend** within 15 minutes (shows “Message unsent” for everyone)
- RLS policies and Realtime

See `AUTH-SETUP.md` for auth settings.
