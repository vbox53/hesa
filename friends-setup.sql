-- ═══════════════════════════════════════════════════════
-- NEXORA Friends & Private Messages — Database Setup
-- Run this in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════

-- ── 1. Friend Requests table ──
CREATE TABLE IF NOT EXISTS friend_requests (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  from_user   TEXT        NOT NULL,
  to_user     TEXT        NOT NULL,
  status      TEXT        NOT NULL DEFAULT 'pending', -- pending | accepted | rejected
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(from_id, to_id)
);

ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see own requests"
  ON friend_requests FOR SELECT
  USING (auth.uid() = from_id OR auth.uid() = to_id);

CREATE POLICY "Users can send requests"
  ON friend_requests FOR INSERT
  WITH CHECK (auth.uid() = from_id);

CREATE POLICY "Users can update own received requests"
  ON friend_requests FOR UPDATE
  USING (auth.uid() = to_id OR auth.uid() = from_id);

CREATE POLICY "Users can delete own requests"
  ON friend_requests FOR DELETE
  USING (auth.uid() = from_id OR auth.uid() = to_id);


-- ── 2. Friends table ──
CREATE TABLE IF NOT EXISTS friends (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  friend_id   UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username    TEXT        NOT NULL,
  friend_user TEXT        NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, friend_id)
);

ALTER TABLE friends ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see own friends"
  ON friends FOR SELECT
  USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can insert friends"
  ON friends FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own friends"
  ON friends FOR DELETE
  USING (auth.uid() = user_id OR auth.uid() = friend_id);


-- ── 3. Private Messages table ──
CREATE TABLE IF NOT EXISTS private_messages (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_id        UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  from_user    TEXT        NOT NULL,
  to_user      TEXT        NOT NULL,
  from_avatar  TEXT        DEFAULT '🌙',
  message      TEXT,
  img_url      TEXT,
  read         BOOLEAN     DEFAULT false,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE private_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see own messages"
  ON private_messages FOR SELECT
  USING (auth.uid() = from_id OR auth.uid() = to_id);

CREATE POLICY "Users can send messages"
  ON private_messages FOR INSERT
  WITH CHECK (auth.uid() = from_id);

CREATE POLICY "Users can mark messages read"
  ON private_messages FOR UPDATE
  USING (auth.uid() = to_id);


-- ── 4. Enable Realtime ──
ALTER PUBLICATION supabase_realtime ADD TABLE friend_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE private_messages;


-- ── 5. Index for performance ──
CREATE INDEX IF NOT EXISTS pm_conversation_idx
  ON private_messages(from_id, to_id, created_at DESC);

CREATE INDEX IF NOT EXISTS fr_to_id_idx
  ON friend_requests(to_id, status);