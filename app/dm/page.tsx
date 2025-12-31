'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Player, Session, getLevelFromXp } from '@/lib/types'
import { GameBackground, HealthBar, GameButton, GamePanel, GameInput } from '@/components/GameUI'

const DM_PASSWORD = process.env.NEXT_PUBLIC_DM_PASSWORD || 'eldenring'

export default function DMPage() {
  const [authenticated, setAuthenticated] = useState(false)
  const [password, setPassword] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([])
  const [sessionName, setSessionName] = useState('')
  const [enemyName, setEnemyName] = useState('')
  const [enemyHp, setEnemyHp] = useState(50)
  const [enemyXp, setEnemyXp] = useState(100)

  useEffect(() => {
    if (!authenticated) return

    loadPlayers()
    loadActiveSession()

    const playersChannel = supabase
      .channel('dm-players')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => {
        loadPlayers()
      })
      .subscribe()

    const sessionsChannel = supabase
      .channel('dm-sessions')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => {
        loadActiveSession()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(playersChannel)
      supabase.removeChannel(sessionsChannel)
    }
  }, [authenticated])

  async function loadPlayers() {
    const { data } = await supabase.from('players').select('*')
    if (data) setPlayers(data as Player[])
  }

  async function loadActiveSession() {
    const { data } = await supabase.from('sessions').select('*').eq('active', true).limit(1)
    if (data && data.length > 0) setSession(data[0] as Session)
    else setSession(null)
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (password === DM_PASSWORD) {
      setAuthenticated(true)
    } else {
      alert('Wrong password')
    }
  }

  async function startSession() {
    if (!sessionName || selectedPlayers.length === 0) return
    await supabase.from('sessions').update({ active: false }).eq('active', true)
    const { data: newSession } = await supabase.from('sessions').insert({
      name: sessionName,
      active: true,
      current_enemy: null,
      combat_active: false
    }).select().single()

    if (newSession) {
      await supabase
        .from('players')
        .update({ session_id: newSession.id })
        .in('id', selectedPlayers)
      setSelectedPlayers([])
      setSessionName('')
    }
  }

  async function endSession() {
    if (!session) return
    await supabase.from('players').update({ session_id: null }).eq('session_id', session.id)
    await supabase.from('sessions').update({ active: false }).eq('id', session.id)
  }

  async function startCombat() {
    if (!session || !enemyName) return
    await supabase.from('sessions').update({
      current_enemy: { name: enemyName, hp: enemyHp, xp: enemyXp },
      combat_active: true
    }).eq('id', session.id)
  }

  async function updateEnemyHp(hp: number) {
    if (!session?.current_enemy) return
    await supabase.from('sessions').update({
      current_enemy: { ...session.current_enemy, hp }
    }).eq('id', session.id)
  }

  async function endCombat(distributeXp: boolean = false) {
    if (!session) return

    if (distributeXp && session.current_enemy?.xp) {
      const xpPerPlayer = Math.floor(session.current_enemy.xp / sessionPlayers.length)
      for (const player of sessionPlayers) {
        const currentXp = player.xp || 0
        const currentLevel = player.level || getLevelFromXp(currentXp)
        const newXp = currentXp + xpPerPlayer
        const newLevel = getLevelFromXp(newXp)

        if (newLevel > currentLevel) {
          // Level up! Increase max HP by 15% per level gained and restore to full
          const levelsGained = newLevel - currentLevel
          const hpMultiplier = Math.pow(1.15, levelsGained)
          const newMaxHp = Math.floor(player.max_hp * hpMultiplier)
          await supabase.from('players').update({
            xp: newXp,
            level: newLevel,
            max_hp: newMaxHp,
            current_hp: newMaxHp
          }).eq('id', player.id)
        } else {
          await supabase.from('players').update({
            xp: newXp
          }).eq('id', player.id)
        }
      }
    }

    await supabase.from('sessions').update({
      current_enemy: null,
      combat_active: false
    }).eq('id', session.id)
    setEnemyName('')
    setEnemyHp(50)
    setEnemyXp(100)
  }

  async function restoreCheckpoint() {
    if (!session) return
    for (const player of sessionPlayers) {
      await supabase.from('players').update({
        current_hp: player.max_hp
      }).eq('id', player.id)
    }
  }

  async function updatePlayer(playerId: string, updates: Partial<Player>) {
    await supabase.from('players').update(updates).eq('id', playerId)
  }

  async function deletePlayer(playerId: string) {
    if (confirm('Delete this player?')) {
      await supabase.from('players').delete().eq('id', playerId)
    }
  }

  if (!authenticated) {
    return (
      <GameBackground>
        <div className="min-h-screen flex items-center justify-center p-4">
          <GamePanel title="Dungeon Master Login">
            <form onSubmit={handleLogin} className="space-y-4">
              <GameInput
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter the sacred password..."
              />
              <GameButton type="submit" variant="danger" className="w-full">
                Enter the Realm
              </GameButton>
            </form>
          </GamePanel>
        </div>
      </GameBackground>
    )
  }

  const sessionPlayers = players.filter(p => p.session_id === session?.id)
  const availablePlayers = players.filter(p => !p.session_id)

  return (
    <GameBackground>
      <div className="p-4 md:p-8 max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
          <h1 className="text-3xl md:text-4xl font-bold text-amber-500 drop-shadow-lg">Dungeon Master</h1>
          <GameButton onClick={() => setAuthenticated(false)} variant="secondary">
            Logout
          </GameButton>
        </div>

        {/* Session Management */}
        {!session ? (
          <div className="mb-6">
            <GamePanel title="Start New Session">
              <div className="space-y-4">
                <GameInput
                  type="text"
                  placeholder="Session Name"
                  value={sessionName}
                  onChange={e => setSessionName(e.target.value)}
                />
                <h3 className="text-amber-400 font-bold">Select Players:</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {availablePlayers.map(p => (
                    <label
                      key={p.id}
                      className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all border-2 ${
                        selectedPlayers.includes(p.id)
                          ? 'bg-green-900/50 border-green-500'
                          : 'bg-gray-800/50 border-gray-700 hover:border-amber-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedPlayers.includes(p.id)}
                        onChange={e => {
                          if (e.target.checked) {
                            setSelectedPlayers([...selectedPlayers, p.id])
                          } else {
                            setSelectedPlayers(selectedPlayers.filter(id => id !== p.id))
                          }
                        }}
                        className="w-5 h-5 accent-amber-500"
                      />
                      {p.image ? (
                        <img src={p.image} alt={p.character_name} className="w-12 h-12 rounded object-cover border border-amber-600/50" />
                      ) : (
                        <div className="w-12 h-12 bg-gray-700 rounded flex items-center justify-center text-gray-500">?</div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-amber-400 truncate">{p.character_name}</div>
                        <div className="text-xs text-gray-400">{p.player_name}</div>
                        <div className={`text-xs ${p.ready ? 'text-green-400' : 'text-red-400'}`}>
                          {p.ready ? 'Ready' : 'Not Ready'}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
                <GameButton
                  onClick={startSession}
                  disabled={!sessionName || selectedPlayers.length === 0}
                  variant="success"
                >
                  Start Session
                </GameButton>
              </div>
            </GamePanel>
          </div>
        ) : (
          <div className="mb-6">
            <GamePanel variant="success">
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div>
                  <h2 className="text-xl font-bold text-green-400">Active: {session.name}</h2>
                  <p className="text-gray-300">{sessionPlayers.length} players in session</p>
                </div>
                <div className="flex gap-2">
                  <GameButton onClick={restoreCheckpoint} variant="primary">
                    🔄 Restore Checkpoint
                  </GameButton>
                  <GameButton onClick={endSession} variant="danger">
                    End Session
                  </GameButton>
                </div>
              </div>
            </GamePanel>
          </div>
        )}

        {/* Enemy Management */}
        {session && (
          <div className="mb-6">
            <GamePanel title="Enemy Management" variant={session.combat_active ? 'danger' : 'default'}>
              {!session.combat_active ? (
                <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
                  <GameInput
                    type="text"
                    placeholder="Enemy Name"
                    value={enemyName}
                    onChange={e => setEnemyName(e.target.value)}
                    className="flex-1"
                  />
                  <GameInput
                    type="number"
                    placeholder="HP"
                    value={enemyHp}
                    onChange={e => setEnemyHp(Number(e.target.value))}
                    className="w-24"
                  />
                  <GameInput
                    type="number"
                    placeholder="XP"
                    value={enemyXp}
                    onChange={e => setEnemyXp(Number(e.target.value))}
                    className="w-24"
                  />
                  <GameButton onClick={startCombat} variant="danger">
                    ⚔️ Start Combat
                  </GameButton>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div>
                      <h3 className="text-2xl font-bold text-red-400">👹 {session.current_enemy?.name}</h3>
                      <p className="text-gray-300">❤️ HP: {session.current_enemy?.hp} | ⭐ XP: {session.current_enemy?.xp}</p>
                    </div>
                    <div className="flex gap-2">
                      <GameButton onClick={() => endCombat(true)} variant="success">
                        🏆 Victory
                      </GameButton>
                      <GameButton onClick={() => endCombat(false)} variant="secondary">
                        🏃 Flee
                      </GameButton>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <GameButton onClick={() => updateEnemyHp((session.current_enemy?.hp || 0) - 5)} variant="danger">-5 HP</GameButton>
                    <GameButton onClick={() => updateEnemyHp((session.current_enemy?.hp || 0) - 10)} variant="danger">-10 HP</GameButton>
                    <GameButton onClick={() => updateEnemyHp((session.current_enemy?.hp || 0) + 5)} variant="success">+5 HP</GameButton>
                    <GameButton onClick={() => updateEnemyHp((session.current_enemy?.hp || 0) + 10)} variant="success">+10 HP</GameButton>
                  </div>
                </div>
              )}
            </GamePanel>
          </div>
        )}

        {/* Player Management */}
        <GamePanel title={session ? 'Session Players' : 'All Players'}>
          <div className="grid gap-4">
            {(session ? sessionPlayers : players).map(player => (
              <div key={player.id} className="bg-gray-800/50 border border-amber-900/30 rounded-lg p-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  {/* Player Image */}
                  <div className="flex-shrink-0 mx-auto sm:mx-0">
                    {player.image ? (
                      <img
                        src={player.image}
                        alt={player.character_name}
                        className="w-24 h-24 md:w-32 md:h-32 object-cover rounded-lg border-2 border-amber-600 shadow-lg"
                      />
                    ) : (
                      <div className="w-24 h-24 md:w-32 md:h-32 bg-gray-700 rounded-lg border-2 border-gray-600 flex items-center justify-center">
                        <span className="text-4xl text-gray-500">?</span>
                      </div>
                    )}
                  </div>

                  {/* Player Info */}
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
                      <div className="text-center sm:text-left">
                        <h3 className="text-xl font-bold text-amber-400">{player.character_name}</h3>
                        <p className="text-gray-400">{player.player_name} - {player.race} {player.class}</p>
                        <p className="text-sm">🎖️ Lv.{player.level || 1} | ⭐ {player.xp || 0} XP | 💰 {player.money || 0} gold</p>
                      </div>
                      <GameButton onClick={() => deletePlayer(player.id)} variant="danger" className="!py-1 !px-3 text-sm">
                        Delete
                      </GameButton>
                    </div>

                    {/* Health Bar */}
                    <div>
                      <HealthBar current={player.current_hp} max={player.max_hp} />
                      <div className="flex flex-wrap gap-2 mt-2">
                        <GameButton onClick={() => updatePlayer(player.id, { current_hp: Math.max(0, player.current_hp - 1) })} variant="danger" className="!py-1 !px-3 text-sm">-1</GameButton>
                        <GameButton onClick={() => updatePlayer(player.id, { current_hp: Math.max(0, player.current_hp - 5) })} variant="danger" className="!py-1 !px-3 text-sm">-5</GameButton>
                        <GameButton onClick={() => updatePlayer(player.id, { current_hp: Math.min(player.max_hp, player.current_hp + 1) })} variant="success" className="!py-1 !px-3 text-sm">+1</GameButton>
                        <GameButton onClick={() => updatePlayer(player.id, { current_hp: Math.min(player.max_hp, player.current_hp + 5) })} variant="success" className="!py-1 !px-3 text-sm">+5</GameButton>
                      </div>
                    </div>

                    {/* Money & Potions */}
                    <div className="flex flex-wrap gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-400">💰 Gold:</span>
                        <button onClick={() => updatePlayer(player.id, { money: Math.max(0, (player.money || 0) - 10) })} className="px-2 py-0.5 bg-red-600 hover:bg-red-700 rounded text-xs">-10</button>
                        <button onClick={() => updatePlayer(player.id, { money: (player.money || 0) + 10 })} className="px-2 py-0.5 bg-green-600 hover:bg-green-700 rounded text-xs">+10</button>
                        <button onClick={() => updatePlayer(player.id, { money: (player.money || 0) + 50 })} className="px-2 py-0.5 bg-green-600 hover:bg-green-700 rounded text-xs">+50</button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-400">🧪 Potions: {player.healing_potions || 0}</span>
                        <button onClick={() => updatePlayer(player.id, { healing_potions: Math.max(0, (player.healing_potions || 0) - 1) })} className="px-2 py-0.5 bg-red-600 hover:bg-red-700 rounded text-xs">-1</button>
                        <button onClick={() => updatePlayer(player.id, { healing_potions: (player.healing_potions || 0) + 1 })} className="px-2 py-0.5 bg-green-600 hover:bg-green-700 rounded text-xs">+1</button>
                      </div>
                    </div>

                    {/* Inventory */}
                    <div>
                      <span className="text-sm text-gray-400">📦 Inventory: </span>
                      <span className="text-white">{player.inventory.length > 0 ? player.inventory.join(', ') : 'Empty'}</span>
                    </div>

                    {/* Throwables */}
                    {Object.keys(player.throwables).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        <span className="text-sm text-gray-400">🎯 Throwables:</span>
                        {Object.entries(player.throwables).map(([name, qty]) => (
                          <div key={name} className="flex items-center gap-1 bg-gray-700/50 px-2 py-1 rounded border border-amber-900/30">
                            <span className="text-amber-400 text-sm">{name}: {qty}</span>
                            <button
                              onClick={() => {
                                const newThrowables = { ...player.throwables }
                                newThrowables[name] = qty - 1
                                if (newThrowables[name] <= 0) delete newThrowables[name]
                                updatePlayer(player.id, { throwables: newThrowables })
                              }}
                              className="px-2 py-0.5 bg-red-600 hover:bg-red-700 rounded text-xs"
                            >-</button>
                            <button
                              onClick={() => {
                                const newThrowables = { ...player.throwables }
                                newThrowables[name] = qty + 1
                                updatePlayer(player.id, { throwables: newThrowables })
                              }}
                              className="px-2 py-0.5 bg-green-600 hover:bg-green-700 rounded text-xs"
                            >+</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </GamePanel>
      </div>
    </GameBackground>
  )
}
