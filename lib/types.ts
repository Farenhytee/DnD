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
  money: number
  healing_potions: number
  created_at: string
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
