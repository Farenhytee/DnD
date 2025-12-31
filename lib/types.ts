export interface Player {
  id: string
  player_name: string
  character_name: string
  class: string
  race: string
  max_hp: number
  current_hp: number
  inventory: string[]
  throwables: Record<string, number>
  session_id: string | null
  ready: boolean
  image: string | null
  background: string | null
  xp: number
  level: number
  money: number
  healing_potions: number
  created_at: string
}

// XP thresholds: 0, 100, 300, 600, 1000, 1500, 2100, 2800, 3600, 4500...
// Formula: Level N requires N*(N-1)*50 total XP
export function getXpForLevel(level: number): number {
  return level * (level - 1) * 50
}

export function getLevelFromXp(xp: number): number {
  let level = 1
  while (getXpForLevel(level + 1) <= xp) {
    level++
  }
  return level
}

export function getXpToNextLevel(currentXp: number): { current: number; needed: number; progress: number } {
  const currentLevel = getLevelFromXp(currentXp)
  const currentLevelXp = getXpForLevel(currentLevel)
  const nextLevelXp = getXpForLevel(currentLevel + 1)
  const xpIntoLevel = currentXp - currentLevelXp
  const xpNeeded = nextLevelXp - currentLevelXp
  return {
    current: xpIntoLevel,
    needed: xpNeeded,
    progress: (xpIntoLevel / xpNeeded) * 100
  }
}

export interface Session {
  id: string
  name: string
  active: boolean
  current_enemy: {
    name: string
    hp: number
    xp: number
  } | null
  combat_active: boolean
  created_at: string
}

export interface Database {
  public: {
    Tables: {
      players: {
        Row: Player
        Insert: Partial<Player>
        Update: Partial<Player>
      }
      sessions: {
        Row: Session
        Insert: Partial<Session>
        Update: Partial<Session>
      }
    }
  }
}
