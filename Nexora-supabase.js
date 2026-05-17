/* ═══════════════════════════════════════════════════════
   nexora-supabase.js — Supabase client config
═══════════════════════════════════════════════════════ */

var SUPABASE_URL      = "https://vejjffplyayrayhxjben.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZlampmZnBseWF5cmF5aHhqYmVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkwMjMwOTYsImV4cCI6MjA5NDU5OTA5Nn0.wJ-OwMSHDnPL37fzG8NPlwakgixW4pDZKstbH6Ajt1A";

/* Wait for supabase CDN to load */
(function initSupabase() {
  if (!window.supabase || !window.supabase.createClient) {
    console.error('[NEXORA] Supabase CDN not loaded!');
    return;
  }
  window.NXSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  console.log('[NEXORA] Supabase client ready ✦');
})();

/* ═══════════════════════════════════════════════════════
   DATABASE SCHEMA (run these in Supabase SQL editor):

   -- profiles table linked to auth.users
   CREATE TABLE IF NOT EXISTS profiles (
     id         UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
     username   TEXT UNIQUE NOT NULL,
     avatar     TEXT DEFAULT '🌙',
     bio        TEXT DEFAULT '',
     role       TEXT DEFAULT 'dreamer',
     points     INT  DEFAULT 0,
     created_at TIMESTAMPTZ DEFAULT NOW()
   );

   -- Row Level Security
   ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

   CREATE POLICY "Users can read all profiles"
     ON profiles FOR SELECT USING (true);

   CREATE POLICY "Users can update own profile"
     ON profiles FOR UPDATE USING (auth.uid() = id);

   CREATE POLICY "Users can insert own profile"
     ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

   -- posts table
   CREATE TABLE IF NOT EXISTS posts (
     id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
     username    TEXT NOT NULL,
     category    TEXT DEFAULT 'General',
     title       TEXT NOT NULL,
     body        TEXT,
     img_url     TEXT,
     likes       TEXT[] DEFAULT '{}',
     created_at  TIMESTAMPTZ DEFAULT NOW()
   );

   ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
   CREATE POLICY "Anyone can read posts"  ON posts FOR SELECT USING (true);
   CREATE POLICY "Owner can insert posts" ON posts FOR INSERT WITH CHECK (auth.uid() = user_id);
   CREATE POLICY "Owner can delete posts" ON posts FOR DELETE USING (auth.uid() = user_id);

   -- messages table (for future realtime chat)
   CREATE TABLE IF NOT EXISTS messages (
     id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     room       TEXT NOT NULL DEFAULT 'general',
     user_id    UUID REFERENCES auth.users(id),
     username   TEXT NOT NULL,
     body       TEXT,
     img_url    TEXT,
     created_at TIMESTAMPTZ DEFAULT NOW()
   );

   ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
   CREATE POLICY "Anyone can read messages"    ON messages FOR SELECT USING (true);
   CREATE POLICY "Auth users can send messages" ON messages FOR INSERT WITH CHECK (auth.uid() = user_id);

═══════════════════════════════════════════════════════ */

console.log('[NEXORA] Supabase client ready ✦');