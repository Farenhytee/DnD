-- Run this in Supabase SQL Editor

-- Sessions table
CREATE TABLE sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  active BOOLEAN DEFAULT false,
  current_enemy JSONB DEFAULT NULL,
  combat_active BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Players table
CREATE TABLE players (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  player_name TEXT NOT NULL,
  character_name TEXT NOT NULL,
  class TEXT,
  race TEXT,
  max_hp INTEGER DEFAULT 20,
  current_hp INTEGER DEFAULT 20,
  inventory JSONB DEFAULT '[]'::jsonb,
  throwables JSONB DEFAULT '{}'::jsonb,
  session_id UUID REFERENCES sessions(id) ON DELETE SET NULL,
  ready BOOLEAN DEFAULT false,
  character_image TEXT DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- If table already exists, run this instead:
-- ALTER TABLE players ADD COLUMN character_image TEXT DEFAULT NULL;

-- Enable realtime for both tables
ALTER PUBLICATION supabase_realtime ADD TABLE players;
ALTER PUBLICATION supabase_realtime ADD TABLE sessions;

-- Enable RLS but allow all operations (for simplicity)
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all for players" ON players FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for sessions" ON sessions FOR ALL USING (true) WITH CHECK (true);
