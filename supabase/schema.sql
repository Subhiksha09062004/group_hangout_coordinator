-- =============================================================================
-- Group Hangout Coordinator - Complete Database Setup
-- Run this ONE file in Supabase SQL Editor (safe to re-run).
-- All tables, functions, RLS, and migrations live here — no other SQL files needed.
-- Copy the entire file. If paste is cut off, run from disk: supabase/schema.sql
--
-- Join flow (invite code):
--   request_join_by_invite  -> creates pending row in join_requests
--   list_pending_join_requests -> admin sees requests (creator + role=admin)
--   approve_join_request / reject_join_request
-- Fixes included: auto-create profile if missing, creator counts as admin,
--   LEFT JOIN profiles so requests always show for admins.
-- Scoring: option_ratings (cost/distance/fun 1-5), group score weights, weighted ranks.
-- Smart meetup: member_locations (private), venue lat/lng, travel-time RPCs (no coords leaked).
-- Outdoor options: is_outdoor flag + weather badge (Open-Meteo forecast on proposed date).
-- Group chat: group_messages table (all members, separate from option opinions).
-- =============================================================================

-- Drop old/conflicting functions first
DROP FUNCTION IF EXISTS public.join_group_by_invite(text) CASCADE;
DROP FUNCTION IF EXISTS join_group_by_invite(text) CASCADE;
DROP FUNCTION IF EXISTS public.request_join_by_invite(text) CASCADE;
DROP FUNCTION IF EXISTS public.approve_join_request(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.reject_join_request(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.get_pending_join_requests(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.list_pending_join_requests(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.get_option_travel_times(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.get_group_fairness_summary(uuid) CASCADE;

-- =============================================================================
-- TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  invite_code TEXT UNIQUE NOT NULL,
  created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  voting_deadline TIMESTAMPTZ,
  budget NUMERIC(10, 2),
  score_weight_cost INTEGER NOT NULL DEFAULT 34 CHECK (score_weight_cost >= 0 AND score_weight_cost <= 100),
  score_weight_distance INTEGER NOT NULL DEFAULT 33 CHECK (score_weight_distance >= 0 AND score_weight_distance <= 100),
  score_weight_fun INTEGER NOT NULL DEFAULT 33 CHECK (score_weight_fun >= 0 AND score_weight_fun <= 100),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS join_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS hangout_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  venue TEXT,
  venue_latitude DOUBLE PRECISION,
  venue_longitude DOUBLE PRECISION,
  is_outdoor BOOLEAN NOT NULL DEFAULT false,
  proposed_date DATE,
  proposed_time TIME,
  budget NUMERIC(10, 2),
  notes TEXT,
  created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Per-group home/start point; only the owner can read their row (travel times via RPC)
CREATE TABLE IF NOT EXISTS member_locations (
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'My location',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  place_name TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  option_id UUID NOT NULL REFERENCES hangout_options(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (option_id, user_id)
);

-- Multi-criteria scores (1-5 per axis); weighted rank replaces simple vote in the app
CREATE TABLE IF NOT EXISTS option_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  option_id UUID NOT NULL REFERENCES hangout_options(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  cost_score INTEGER NOT NULL CHECK (cost_score BETWEEN 1 AND 5),
  distance_score INTEGER NOT NULL CHECK (distance_score BETWEEN 1 AND 5),
  fun_score INTEGER NOT NULL CHECK (fun_score BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (option_id, user_id)
);

CREATE TABLE IF NOT EXISTS opinions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  option_id UUID NOT NULL REFERENCES hangout_options(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  reaction TEXT CHECK (reaction IN ('yes', 'maybe', 'no')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS group_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  unsent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL UNIQUE REFERENCES groups(id) ON DELETE CASCADE,
  winning_option_id UUID NOT NULL REFERENCES hangout_options(id) ON DELETE CASCADE,
  finalised_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  finalised_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- In-app reminders (voting deadline, hangout countdown); synced when user opens the app
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_path TEXT,
  dedupe_key TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (user_id, dedupe_key)
);

CREATE TABLE IF NOT EXISTS reminder_preferences (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  email_reminders BOOLEAN NOT NULL DEFAULT false,
  browser_reminders BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- =============================================================================
-- INDEXES
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_group_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_join_requests_group ON join_requests(group_id);
CREATE INDEX IF NOT EXISTS idx_join_requests_user ON join_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_hangout_options_group ON hangout_options(group_id);
CREATE INDEX IF NOT EXISTS idx_member_locations_group ON member_locations(group_id);
CREATE INDEX IF NOT EXISTS idx_votes_option ON votes(option_id);
CREATE INDEX IF NOT EXISTS idx_votes_group ON votes(group_id);
CREATE INDEX IF NOT EXISTS idx_option_ratings_option ON option_ratings(option_id);
CREATE INDEX IF NOT EXISTS idx_option_ratings_group ON option_ratings(group_id);
CREATE INDEX IF NOT EXISTS idx_option_ratings_user ON option_ratings(user_id);
CREATE INDEX IF NOT EXISTS idx_opinions_option ON opinions(option_id);
CREATE INDEX IF NOT EXISTS idx_opinions_group ON opinions(group_id);
CREATE INDEX IF NOT EXISTS idx_group_messages_group ON group_messages(group_id);
CREATE INDEX IF NOT EXISTS idx_group_messages_created ON group_messages(group_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id) WHERE read_at IS NULL;

-- =============================================================================
-- FUNCTIONS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = p_group_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = p_group_id AND user_id = auth.uid() AND role = 'admin'
  )
  OR EXISTS (
    SELECT 1 FROM groups
    WHERE id = p_group_id AND created_by = auth.uid()
  );
$$;

-- Great-circle distance in km (WGS84)
CREATE OR REPLACE FUNCTION public.haversine_km(
  lat1 DOUBLE PRECISION,
  lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lon2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 6371.0 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) *
    power(sin(radians(lon2 - lon1) / 2), 2)
  ));
$$;

-- Rough drive time from distance (~35 km/h average)
CREATE OR REPLACE FUNCTION public.estimate_travel_minutes(p_km DOUBLE PRECISION)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT GREATEST(1, round((p_km / 35.0) * 60.0))::INTEGER;
$$;

-- Travel times to an option venue; never exposes member coordinates
CREATE OR REPLACE FUNCTION public.get_option_travel_times(p_option_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id UUID;
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
  v_members JSONB := '[]'::JSONB;
  v_max INTEGER := 0;
  v_sum INTEGER := 0;
  v_count INTEGER := 0;
  v_missing INTEGER := 0;
  r RECORD;
  v_km DOUBLE PRECISION;
  v_mins INTEGER;
BEGIN
  SELECT group_id, venue_latitude, venue_longitude
  INTO v_group_id, v_lat, v_lng
  FROM hangout_options
  WHERE id = p_option_id;

  IF v_group_id IS NULL THEN
    RAISE EXCEPTION 'Option not found';
  END IF;

  IF NOT public.is_group_member(v_group_id) THEN
    RAISE EXCEPTION 'Not a group member';
  END IF;

  IF v_lat IS NULL OR v_lng IS NULL THEN
    RETURN jsonb_build_object(
      'option_id', p_option_id,
      'has_venue_coords', false,
      'members', '[]'::JSONB,
      'max_travel_minutes', null,
      'avg_travel_minutes', null,
      'members_with_location', 0,
      'members_missing_location', (
        SELECT count(*)::INTEGER FROM group_members WHERE group_id = v_group_id
      )
    );
  END IF;

  SELECT count(*)::INTEGER INTO v_missing
  FROM group_members gm
  WHERE gm.group_id = v_group_id
    AND NOT EXISTS (
      SELECT 1 FROM member_locations ml
      WHERE ml.group_id = v_group_id AND ml.user_id = gm.user_id
    );

  FOR r IN
    SELECT ml.user_id, p.username, ml.latitude, ml.longitude
    FROM member_locations ml
    INNER JOIN profiles p ON p.id = ml.user_id
    WHERE ml.group_id = v_group_id
  LOOP
    v_km := public.haversine_km(r.latitude, r.longitude, v_lat, v_lng);
    v_mins := public.estimate_travel_minutes(v_km);
    v_members := v_members || jsonb_build_array(jsonb_build_object(
      'user_id', r.user_id,
      'username', r.username,
      'travel_minutes', v_mins,
      'distance_km', round(v_km::numeric, 1)
    ));
    v_max := GREATEST(v_max, v_mins);
    v_sum := v_sum + v_mins;
    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'option_id', p_option_id,
    'has_venue_coords', true,
    'members', v_members,
    'max_travel_minutes', CASE WHEN v_count > 0 THEN v_max ELSE null END,
    'avg_travel_minutes', CASE WHEN v_count > 0 THEN round(v_sum::numeric / v_count)::INTEGER ELSE null END,
    'members_with_location', v_count,
    'members_missing_location', v_missing
  );
END;
$$;

-- Centroid + fairest options (lowest max travel time = fairest)
CREATE OR REPLACE FUNCTION public.get_group_fairness_summary(p_group_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_centroid_lat DOUBLE PRECISION;
  v_centroid_lng DOUBLE PRECISION;
  v_centroid_count INTEGER;
  v_options JSONB := '[]'::JSONB;
  v_fairest UUID;
  v_best_max INTEGER := 999999;
  r RECORD;
  v_travel JSONB;
  v_max INTEGER;
BEGIN
  IF NOT public.is_group_member(p_group_id) THEN
    RAISE EXCEPTION 'Not a group member';
  END IF;

  SELECT avg(latitude), avg(longitude), count(*)::INTEGER
  INTO v_centroid_lat, v_centroid_lng, v_centroid_count
  FROM member_locations
  WHERE group_id = p_group_id;

  FOR r IN
    SELECT id, title, venue_latitude, venue_longitude
    FROM hangout_options
    WHERE group_id = p_group_id
    ORDER BY created_at ASC
  LOOP
    IF r.venue_latitude IS NULL OR r.venue_longitude IS NULL THEN
      v_options := v_options || jsonb_build_array(jsonb_build_object(
        'option_id', r.id,
        'title', r.title,
        'has_venue_coords', false,
        'max_travel_minutes', null,
        'avg_travel_minutes', null
      ));
      CONTINUE;
    END IF;

    v_travel := public.get_option_travel_times(r.id);
    v_max := (v_travel->>'max_travel_minutes')::INTEGER;

    v_options := v_options || jsonb_build_array(jsonb_build_object(
      'option_id', r.id,
      'title', r.title,
      'has_venue_coords', true,
      'max_travel_minutes', v_max,
      'avg_travel_minutes', (v_travel->>'avg_travel_minutes')::INTEGER,
      'members_with_location', (v_travel->>'members_with_location')::INTEGER,
      'members_missing_location', (v_travel->>'members_missing_location')::INTEGER
    ));

    IF v_max IS NOT NULL AND v_max < v_best_max THEN
      v_best_max := v_max;
      v_fairest := r.id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'centroid', CASE
      WHEN v_centroid_count > 0 THEN jsonb_build_object(
        'latitude', v_centroid_lat,
        'longitude', v_centroid_lng,
        'member_count', v_centroid_count
      )
      ELSE null
    END,
    'options', v_options,
    'fairest_option_id', v_fairest
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
BEGIN
  base_username := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'username'), ''),
    split_part(NEW.email, '@', 1)
  );
  final_username := base_username;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username AND id <> NEW.id) THEN
    final_username := base_username || '_' || substr(replace(NEW.id::text, '-', ''), 1, 8);
  END IF;

  INSERT INTO public.profiles (id, username, avatar_url)
  VALUES (NEW.id, final_username, NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_join_by_invite(p_invite_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id UUID;
  v_existing_status TEXT;
  v_uid UUID;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_uid) THEN
    INSERT INTO profiles (id, username)
    VALUES (
      v_uid,
      'user_' || substr(replace(v_uid::text, '-', ''), 1, 8)
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  SELECT id INTO v_group_id FROM groups WHERE invite_code = upper(trim(p_invite_code));
  IF v_group_id IS NULL THEN
    RAISE EXCEPTION 'Invalid invite code';
  END IF;

  IF EXISTS (
    SELECT 1 FROM group_members
    WHERE group_id = v_group_id AND user_id = v_uid
  ) THEN
    RETURN jsonb_build_object('group_id', v_group_id, 'status', 'member');
  END IF;

  SELECT status INTO v_existing_status
  FROM join_requests
  WHERE group_id = v_group_id AND user_id = v_uid;

  IF v_existing_status = 'pending' THEN
    RETURN jsonb_build_object('group_id', v_group_id, 'status', 'pending');
  END IF;

  INSERT INTO join_requests (group_id, user_id, status)
  VALUES (v_group_id, v_uid, 'pending')
  ON CONFLICT (group_id, user_id) DO UPDATE
    SET status = 'pending',
        created_at = NOW(),
        reviewed_at = NULL,
        reviewed_by = NULL;

  RETURN jsonb_build_object('group_id', v_group_id, 'status', 'pending');
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_join_request(p_request_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id UUID;
  v_user_id UUID;
BEGIN
  SELECT group_id, user_id INTO v_group_id, v_user_id
  FROM join_requests
  WHERE id = p_request_id AND status = 'pending';

  IF v_group_id IS NULL THEN
    RAISE EXCEPTION 'Join request not found or already processed';
  END IF;

  IF NOT public.is_group_admin(v_group_id) THEN
    RAISE EXCEPTION 'Only group admins can approve join requests';
  END IF;

  INSERT INTO group_members (group_id, user_id, role)
  VALUES (v_group_id, v_user_id, 'member')
  ON CONFLICT (group_id, user_id) DO NOTHING;

  UPDATE join_requests
  SET status = 'approved',
      reviewed_at = NOW(),
      reviewed_by = auth.uid()
  WHERE id = p_request_id;

  RETURN v_group_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_join_request(p_request_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id UUID;
BEGIN
  SELECT group_id INTO v_group_id
  FROM join_requests
  WHERE id = p_request_id AND status = 'pending';

  IF v_group_id IS NULL THEN
    RAISE EXCEPTION 'Join request not found or already processed';
  END IF;

  IF NOT public.is_group_admin(v_group_id) THEN
    RAISE EXCEPTION 'Only group admins can reject join requests';
  END IF;

  UPDATE join_requests
  SET status = 'rejected',
      reviewed_at = NOW(),
      reviewed_by = auth.uid()
  WHERE id = p_request_id;

  RETURN v_group_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_pending_join_requests(p_group_id UUID)
RETURNS TABLE (
  id UUID,
  group_id UUID,
  user_id UUID,
  status TEXT,
  created_at TIMESTAMPTZ,
  username TEXT,
  avatar_url TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_group_admin(p_group_id) THEN
    RAISE EXCEPTION 'Only group admins can view join requests';
  END IF;

  RETURN QUERY
  SELECT
    jr.id,
    jr.group_id,
    jr.user_id,
    jr.status,
    jr.created_at,
    COALESCE(p.username, 'User ' || substr(jr.user_id::text, 1, 8)),
    p.avatar_url
  FROM join_requests jr
  LEFT JOIN profiles p ON p.id = jr.user_id
  WHERE jr.group_id = p_group_id
    AND jr.status = 'pending'
  ORDER BY jr.created_at ASC;
END;
$$;

-- =============================================================================
-- TRIGGERS AND GRANTS
-- =============================================================================

GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT INSERT, SELECT ON TABLE public.profiles TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.request_join_by_invite(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_join_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_join_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_pending_join_requests(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_option_travel_times(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_group_fairness_summary(uuid) TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.join_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.member_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.join_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.option_ratings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.group_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.reminder_preferences TO authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE hangout_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE option_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE opinions ENABLE ROW LEVEL SECURITY;
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE member_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON profiles;
CREATE POLICY "Profiles are viewable by everyone"
  ON profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Group members and creators can read groups" ON groups;
CREATE POLICY "Group members and creators can read groups"
  ON groups FOR SELECT USING (
    public.is_group_member(id) OR created_by = auth.uid()
  );

DROP POLICY IF EXISTS "Pending joiners can read group" ON groups;
CREATE POLICY "Pending joiners can read group"
  ON groups FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM join_requests jr
      WHERE jr.group_id = groups.id
        AND jr.user_id = auth.uid()
        AND jr.status = 'pending'
    )
  );

DROP POLICY IF EXISTS "Authenticated users can create groups" ON groups;
CREATE POLICY "Authenticated users can create groups"
  ON groups FOR INSERT WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Group creator can update groups" ON groups;
DROP POLICY IF EXISTS "Admins can update groups" ON groups;
CREATE POLICY "Admins can update groups"
  ON groups FOR UPDATE USING (
    created_by = auth.uid() OR public.is_group_admin(id)
  );

DROP POLICY IF EXISTS "Group creator can delete groups" ON groups;
CREATE POLICY "Group creator can delete groups"
  ON groups FOR DELETE USING (created_by = auth.uid());

DROP POLICY IF EXISTS "Members can read group members" ON group_members;
CREATE POLICY "Members can read group members"
  ON group_members FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Creator can add self as admin" ON group_members;
CREATE POLICY "Creator can add self as admin"
  ON group_members FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND role = 'admin'
    AND EXISTS (
      SELECT 1 FROM groups g
      WHERE g.id = group_id AND g.created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can add other members" ON group_members;
CREATE POLICY "Admins can add other members"
  ON group_members FOR INSERT WITH CHECK (
    public.is_group_admin(group_id) AND role = 'member'
  );

DROP POLICY IF EXISTS "Admins can remove members" ON group_members;
CREATE POLICY "Admins can remove members"
  ON group_members FOR DELETE USING (
    public.is_group_admin(group_id) OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS "Users can view own join requests" ON join_requests;
CREATE POLICY "Users can view own join requests"
  ON join_requests FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins can view pending join requests" ON join_requests;
CREATE POLICY "Admins can view pending join requests"
  ON join_requests FOR SELECT USING (
    status = 'pending' AND public.is_group_admin(group_id)
  );

DROP POLICY IF EXISTS "Users can view own member location" ON member_locations;
CREATE POLICY "Users can view own member location"
  ON member_locations FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own member location" ON member_locations;
CREATE POLICY "Users can insert own member location"
  ON member_locations FOR INSERT WITH CHECK (
    auth.uid() = user_id AND public.is_group_member(group_id)
  );

DROP POLICY IF EXISTS "Users can update own member location" ON member_locations;
CREATE POLICY "Users can update own member location"
  ON member_locations FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own member location" ON member_locations;
CREATE POLICY "Users can delete own member location"
  ON member_locations FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members can read options" ON hangout_options;
CREATE POLICY "Members can read options"
  ON hangout_options FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Members can add options" ON hangout_options;
CREATE POLICY "Members can add options"
  ON hangout_options FOR INSERT WITH CHECK (
    public.is_group_member(group_id) AND auth.uid() = created_by
  );

DROP POLICY IF EXISTS "Creator or admin can delete options" ON hangout_options;
CREATE POLICY "Creator or admin can delete options"
  ON hangout_options FOR DELETE USING (
    created_by = auth.uid() OR public.is_group_admin(group_id)
  );

DROP POLICY IF EXISTS "Members can read votes" ON votes;
CREATE POLICY "Members can read votes"
  ON votes FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Members can insert own vote" ON votes;
CREATE POLICY "Members can insert own vote"
  ON votes FOR INSERT WITH CHECK (
    public.is_group_member(group_id) AND auth.uid() = user_id
  );

DROP POLICY IF EXISTS "Users can delete own vote" ON votes;
CREATE POLICY "Users can delete own vote"
  ON votes FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members can read option ratings" ON option_ratings;
CREATE POLICY "Members can read option ratings"
  ON option_ratings FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Members can insert own option ratings" ON option_ratings;
CREATE POLICY "Members can insert own option ratings"
  ON option_ratings FOR INSERT WITH CHECK (
    public.is_group_member(group_id) AND auth.uid() = user_id
  );

DROP POLICY IF EXISTS "Members can update own option ratings" ON option_ratings;
CREATE POLICY "Members can update own option ratings"
  ON option_ratings FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own option ratings" ON option_ratings;
CREATE POLICY "Users can delete own option ratings"
  ON option_ratings FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members can read opinions" ON opinions;
CREATE POLICY "Members can read opinions"
  ON opinions FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Members can insert own opinions" ON opinions;
CREATE POLICY "Members can insert own opinions"
  ON opinions FOR INSERT WITH CHECK (
    public.is_group_member(group_id) AND auth.uid() = user_id
  );

DROP POLICY IF EXISTS "Users can delete own opinions" ON opinions;
CREATE POLICY "Users can delete own opinions"
  ON opinions FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members can read group messages" ON group_messages;
CREATE POLICY "Members can read group messages"
  ON group_messages FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Members can send group messages" ON group_messages;
CREATE POLICY "Members can send group messages"
  ON group_messages FOR INSERT WITH CHECK (
    public.is_group_member(group_id) AND auth.uid() = user_id
    AND char_length(trim(content)) > 0
  );

DROP POLICY IF EXISTS "Users can unsend own group messages" ON group_messages;
CREATE POLICY "Users can unsend own group messages"
  ON group_messages FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own group messages" ON group_messages;
CREATE POLICY "Users can delete own group messages"
  ON group_messages FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete group messages" ON group_messages;
CREATE POLICY "Admins can delete group messages"
  ON group_messages FOR DELETE USING (public.is_group_admin(group_id));

DROP POLICY IF EXISTS "Members can read decisions" ON decisions;
CREATE POLICY "Members can read decisions"
  ON decisions FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Admins can insert decisions" ON decisions;
CREATE POLICY "Admins can insert decisions"
  ON decisions FOR INSERT WITH CHECK (
    public.is_group_admin(group_id) AND auth.uid() = finalised_by
  );

DROP POLICY IF EXISTS "Admins can delete decisions" ON decisions;
CREATE POLICY "Admins can delete decisions"
  ON decisions FOR DELETE USING (public.is_group_admin(group_id));

DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
CREATE POLICY "Users can read own notifications"
  ON notifications FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own notifications" ON notifications;
CREATE POLICY "Users can insert own notifications"
  ON notifications FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;
CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own notifications" ON notifications;
CREATE POLICY "Users can delete own notifications"
  ON notifications FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can read own reminder preferences" ON reminder_preferences;
CREATE POLICY "Users can read own reminder preferences"
  ON reminder_preferences FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own reminder preferences" ON reminder_preferences;
CREATE POLICY "Users can insert own reminder preferences"
  ON reminder_preferences FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own reminder preferences" ON reminder_preferences;
CREATE POLICY "Users can update own reminder preferences"
  ON reminder_preferences FOR UPDATE USING (auth.uid() = user_id);

-- =============================================================================
-- REALTIME
-- =============================================================================

DO $realtime$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE votes;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE opinions;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE decisions;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE join_requests;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE option_ratings;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE member_locations;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE group_messages;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END;
$realtime$;

-- =============================================================================
-- MIGRATIONS (safe to re-run on existing projects)
-- =============================================================================

ALTER TABLE groups ADD COLUMN IF NOT EXISTS voting_deadline TIMESTAMPTZ;
ALTER TABLE groups ADD COLUMN IF NOT EXISTS budget NUMERIC(10, 2);
ALTER TABLE groups ADD COLUMN IF NOT EXISTS score_weight_cost INTEGER NOT NULL DEFAULT 34;
ALTER TABLE groups ADD COLUMN IF NOT EXISTS score_weight_distance INTEGER NOT NULL DEFAULT 33;
ALTER TABLE groups ADD COLUMN IF NOT EXISTS score_weight_fun INTEGER NOT NULL DEFAULT 33;

CREATE TABLE IF NOT EXISTS option_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  option_id UUID NOT NULL REFERENCES hangout_options(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  cost_score INTEGER NOT NULL CHECK (cost_score BETWEEN 1 AND 5),
  distance_score INTEGER NOT NULL CHECK (distance_score BETWEEN 1 AND 5),
  fun_score INTEGER NOT NULL CHECK (fun_score BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (option_id, user_id)
);

ALTER TABLE hangout_options ADD COLUMN IF NOT EXISTS venue_latitude DOUBLE PRECISION;
ALTER TABLE hangout_options ADD COLUMN IF NOT EXISTS venue_longitude DOUBLE PRECISION;
ALTER TABLE hangout_options ADD COLUMN IF NOT EXISTS is_outdoor BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE hangout_options ADD COLUMN IF NOT EXISTS budget NUMERIC(10, 2);

CREATE TABLE IF NOT EXISTS member_locations (
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'My location',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  place_name TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_member_locations_group ON member_locations(group_id);

ALTER TABLE member_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own member location" ON member_locations;
CREATE POLICY "Users can view own member location"
  ON member_locations FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own member location" ON member_locations;
CREATE POLICY "Users can insert own member location"
  ON member_locations FOR INSERT WITH CHECK (
    auth.uid() = user_id AND public.is_group_member(group_id)
  );

DROP POLICY IF EXISTS "Users can update own member location" ON member_locations;
CREATE POLICY "Users can update own member location"
  ON member_locations FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own member location" ON member_locations;
CREATE POLICY "Users can delete own member location"
  ON member_locations FOR DELETE USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.member_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.join_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.option_ratings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.group_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.reminder_preferences TO authenticated;

ALTER TABLE group_messages ADD COLUMN IF NOT EXISTS unsent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS group_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  unsent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_group_messages_group ON group_messages(group_id);
CREATE INDEX IF NOT EXISTS idx_group_messages_created ON group_messages(group_id, created_at);

ALTER TABLE group_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can read group messages" ON group_messages;
CREATE POLICY "Members can read group messages"
  ON group_messages FOR SELECT USING (public.is_group_member(group_id));

DROP POLICY IF EXISTS "Members can send group messages" ON group_messages;
CREATE POLICY "Members can send group messages"
  ON group_messages FOR INSERT WITH CHECK (
    public.is_group_member(group_id) AND auth.uid() = user_id
    AND char_length(trim(content)) > 0
  );

DROP POLICY IF EXISTS "Users can unsend own group messages" ON group_messages;
CREATE POLICY "Users can unsend own group messages"
  ON group_messages FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own group messages" ON group_messages;
CREATE POLICY "Users can delete own group messages"
  ON group_messages FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete group messages" ON group_messages;
CREATE POLICY "Admins can delete group messages"
  ON group_messages FOR DELETE USING (public.is_group_admin(group_id));

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_path TEXT,
  dedupe_key TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (user_id, dedupe_key)
);

CREATE TABLE IF NOT EXISTS reminder_preferences (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  email_reminders BOOLEAN NOT NULL DEFAULT false,
  browser_reminders BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
CREATE POLICY "Users can read own notifications"
  ON notifications FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own notifications" ON notifications;
CREATE POLICY "Users can insert own notifications"
  ON notifications FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;
CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own notifications" ON notifications;
CREATE POLICY "Users can delete own notifications"
  ON notifications FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can read own reminder preferences" ON reminder_preferences;
CREATE POLICY "Users can read own reminder preferences"
  ON reminder_preferences FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own reminder preferences" ON reminder_preferences;
CREATE POLICY "Users can insert own reminder preferences"
  ON reminder_preferences FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own reminder preferences" ON reminder_preferences;
CREATE POLICY "Users can update own reminder preferences"
  ON reminder_preferences FOR UPDATE USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.reminder_preferences TO authenticated;

-- Refresh API so new tables/columns are visible to the app
NOTIFY pgrst, 'reload schema';
