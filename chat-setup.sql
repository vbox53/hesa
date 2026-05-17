-- ═══════════════════════════════════════════════════════
-- NEXORA Chat — messages table
-- Run this in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  room       TEXT        NOT NULL DEFAULT 'general',
  user_id    UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  username   TEXT        NOT NULL,
  avatar     TEXT        DEFAULT '🌙',
  message    TEXT,
  img_url    TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast room queries
CREATE INDEX IF NOT EXISTS messages_room_idx ON messages(room, created_at DESC);

-- Row Level Security
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Anyone can read messages
CREATE POLICY "Anyone can read messages"
  ON messages FOR SELECT USING (true);

-- Authenticated users can send messages
CREATE POLICY "Auth users can insert messages"
  ON messages FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Enable Realtime for the messages table
ALTER PUBLICATION supabase_realtime ADD TABLE messages;