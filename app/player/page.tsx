'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Player, Session, getXpToNextLevel } from '@/lib/types'
import { GameBackground, HealthBar, CharacterSelectCard, ItemCard, GameButton, GamePanel, GameInput, GameSelect } from '@/components/GameUI'

const CLASSES = [
  'Warrior', 'Fighter', 'Mage', 'Wizard', 'Sorcerer', 'Rogue', 'Thief',
  'Ranger', 'Paladin', 'Cleric', 'Barbarian', 'Druid', 'Monk', 'Bard',
  'Warlock', 'Necromancer'
]

const RACES = [
  'Human', 'Elf', 'Dwarf', 'Halfling', 'Orc', 'Half-Orc', 'Tiefling',
  'Dragonborn', 'Gnome', 'Half-Elf', 'Tarnished'
]

export default function PlayerPage() {
  const [players, setPlayers] = useState<Player[]>([])
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  const [playerName, setPlayerName] = useState('')
  const [characterName, setCharacterName] = useState('')
  const [charClass, setCharClass] = useState('')
  const [race, setRace] = useState('')
  const [maxHp, setMaxHp] = useState(20)
  const [photoBase64, setPhotoBase64] = useState<string | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [customPrompt, setCustomPrompt] = useState('')
  const [generatedImage, setGeneratedImage] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [generatedImageData, setGeneratedImageData] = useState<{ base64: string; mimeType: string } | null>(null)

  const [characterBackground, setCharacterBackground] = useState('')
  const [creating, setCreating] = useState(false)
  const [newItem, setNewItem] = useState('')
  const [newThrowableName, setNewThrowableName] = useState('')
  const [newThrowableQty, setNewThrowableQty] = useState(1)

  useEffect(() => {
    loadPlayers()
    loadActiveSession()

    const playersChannel = supabase
      .channel('players-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => {
        loadPlayers()
      })
      .subscribe()

    const sessionsChannel = supabase
      .channel('sessions-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => {
        loadActiveSession()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(playersChannel)
      supabase.removeChannel(sessionsChannel)
    }
  }, [])

  useEffect(() => {
    if (currentPlayer) {
      const updated = players.find(p => p.id === currentPlayer.id)
      if (updated) setCurrentPlayer(updated)
    }
  }, [players])

  async function loadPlayers() {
    const { data } = await supabase.from('players').select('*')
    if (data) setPlayers(data as Player[])
  }

  async function loadActiveSession() {
    const { data } = await supabase.from('sessions').select('*').eq('active', true).limit(1)
    if (data && data.length > 0) setSession(data[0] as Session)
    else setSession(null)
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    // Compress image for mobile compatibility
    const img = new Image()
    const reader = new FileReader()

    reader.onload = (event) => {
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxSize = 1024
        let width = img.width
        let height = img.height

        if (width > height && width > maxSize) {
          height = (height * maxSize) / width
          width = maxSize
        } else if (height > maxSize) {
          width = (width * maxSize) / height
          height = maxSize
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx?.drawImage(img, 0, 0, width, height)

        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8)
        setPhotoPreview(compressedDataUrl)
        const base64 = compressedDataUrl.split(',')[1]
        setPhotoBase64(base64)
      }
      img.src = event.target?.result as string
    }
    reader.readAsDataURL(file)
  }

  async function uploadToStorage(file: File | Blob, fileName: string): Promise<string | null> {
    const { data, error } = await supabase.storage
      .from('photos')
      .upload(fileName, file, { upsert: true })

    if (error) {
      console.log('Upload error:', error)
      return null
    }

    const { data: urlData } = supabase.storage.from('photos').getPublicUrl(data.path)
    return urlData.publicUrl
  }

  async function generateCharacter() {
    if (!photoBase64 || !charClass || !race) {
      alert('Please upload a photo and fill in class and race')
      return
    }

    setGenerating(true)
    try {
      const response = await fetch('/api/generate-character', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoBase64,
          customPrompt,
          characterClass: charClass,
          race,
        }),
      })

      const data = await response.json()
      if (data.image) {
        setGeneratedImageData({ base64: data.image, mimeType: data.mimeType })
        setGeneratedImage(`data:${data.mimeType};base64,${data.image}`)
      } else {
        alert('Failed to generate character: ' + (data.error || 'Unknown error'))
      }
    } catch (error) {
      alert('Error generating character')
    }
    setGenerating(false)
  }

  async function createPlayer() {
    setCreating(true)
    let characterImageUrl: string | null = null

    if (generatedImageData) {
      const binaryString = atob(generatedImageData.base64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      const ext = generatedImageData.mimeType.split('/')[1] || 'png'
      const blob = new Blob([bytes], { type: generatedImageData.mimeType })
      const fileName = `generated_${Date.now()}.${ext}`
      characterImageUrl = await uploadToStorage(blob, fileName)
    }

    const { data, error } = await supabase.from('players').insert({
      player_name: playerName,
      character_name: characterName,
      class: charClass,
      race: race,
      max_hp: maxHp,
      current_hp: maxHp,
      inventory: [],
      throwables: {},
      session_id: null,
      ready: false,
      image: characterImageUrl,
      background: characterBackground || null,
      xp: 0,
      level: 1,
      money: 0,
      healing_potions: 5,
    }).select().single()

    if (error) {
      console.log('Create player error:', error)
      alert('Failed to create character: ' + error.message)
      setCreating(false)
      return
    }

    if (data) {
      setCurrentPlayer(data as Player)
      setShowCreate(false)
      resetForm()
    }
    setCreating(false)
  }

  function resetForm() {
    setPlayerName('')
    setCharacterName('')
    setCharClass('')
    setRace('')
    setMaxHp(20)
    setPhotoBase64(null)
    setPhotoPreview(null)
    setCustomPrompt('')
    setGeneratedImage(null)
    setGeneratedImageData(null)
    setCharacterBackground('')
    setCreating(false)
  }

  async function updatePlayer(updates: Partial<Player>) {
    if (!currentPlayer) return
    await supabase.from('players').update(updates).eq('id', currentPlayer.id)
  }

  async function addInventoryItem() {
    if (!currentPlayer || !newItem.trim()) return
    const newInventory = [...currentPlayer.inventory, newItem.trim()]
    await updatePlayer({ inventory: newInventory })
    setNewItem('')
  }

  async function removeInventoryItem(item: string) {
    if (!currentPlayer) return
    const idx = currentPlayer.inventory.indexOf(item)
    if (idx > -1) {
      const newInventory = [...currentPlayer.inventory]
      newInventory.splice(idx, 1)
      await updatePlayer({ inventory: newInventory })
    }
  }

  async function updateThrowable(name: string, delta: number) {
    if (!currentPlayer) return
    const throwables = { ...currentPlayer.throwables }
    throwables[name] = (throwables[name] || 0) + delta
    if (throwables[name] <= 0) delete throwables[name]
    await updatePlayer({ throwables })
  }

  async function addThrowable() {
    if (!currentPlayer || !newThrowableName.trim()) return
    const throwables = { ...currentPlayer.throwables }
    throwables[newThrowableName.trim()] = (throwables[newThrowableName.trim()] || 0) + newThrowableQty
    await updatePlayer({ throwables })
    setNewThrowableName('')
    setNewThrowableQty(1)
  }

  async function useHealingPotion() {
    if (!currentPlayer || (currentPlayer.healing_potions || 0) <= 0) return
    await updatePlayer({
      current_hp: currentPlayer.max_hp,
      healing_potions: currentPlayer.healing_potions - 1
    })
  }

  // Character Select Screen
  if (!currentPlayer) {
    return (
      <GameBackground>
        <div className="min-h-screen flex flex-col">
          {/* Header */}
          <div className="text-center pt-8 pb-4">
            <h1 className="text-4xl md:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-cyan-400 to-blue-600 tracking-wider">
              CHARACTER SELECT
            </h1>
          </div>

          {!showCreate ? (
            <>
              {/* Horizontal Scrolling Character Cards */}
              <div className="flex-1 flex items-center">
                <div className="w-full overflow-x-auto pb-4">
                  <div className="flex gap-6 px-8 min-w-min">
                    {players.map(p => (
                      <CharacterSelectCard
                        key={p.id}
                        image={p.image}
                        name={p.character_name}
                        subtitle={`${p.race} ${p.class}`}
                        onClick={() => setCurrentPlayer(p)}
                      />
                    ))}
                    {/* Create New Card */}
                    <button
                      onClick={() => setShowCreate(true)}
                      className="flex-shrink-0 w-48 md:w-56"
                    >
                      <div className="relative rounded-xl overflow-hidden border-4 border-dashed border-gray-600 hover:border-green-500 transition-all">
                        <div className="aspect-[3/4] bg-gray-900/50 flex flex-col items-center justify-center">
                          <span className="text-6xl text-green-500 mb-2">+</span>
                          <span className="text-green-400 font-bold">NEW CHARACTER</span>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="text-center pb-8">
                <p className="text-gray-400">Tap a character to begin your adventure</p>
              </div>
            </>
          ) : (
            <div className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full">
              <GamePanel title="Forge Your Character">
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <GameInput
                      type="text"
                      placeholder="Your Name"
                      value={playerName}
                      onChange={e => setPlayerName(e.target.value)}
                    />
                    <GameInput
                      type="text"
                      placeholder="Character Name"
                      value={characterName}
                      onChange={e => setCharacterName(e.target.value)}
                    />
                    <GameSelect value={charClass} onChange={e => setCharClass(e.target.value)}>
                      <option value="">Select Class</option>
                      {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                    </GameSelect>
                    <GameSelect value={race} onChange={e => setRace(e.target.value)}>
                      <option value="">Select Race</option>
                      {RACES.map(r => <option key={r} value={r}>{r}</option>)}
                    </GameSelect>
                    <GameInput
                      type="number"
                      placeholder="Max HP"
                      value={maxHp}
                      onChange={e => setMaxHp(Number(e.target.value))}
                      min={1}
                    />
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm text-amber-400 mb-2">Upload Your Photo</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="w-full p-2 bg-gray-900 border border-gray-700 rounded text-white file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-amber-600 file:text-white"
                      />
                      {photoPreview && (
                        <img src={photoPreview} alt="Preview" className="mt-2 w-32 h-32 object-cover rounded border-2 border-amber-600" />
                      )}
                    </div>

                    <div>
                      <label className="block text-sm text-amber-400 mb-2">Custom Style (optional)</label>
                      <textarea
                        placeholder="e.g., dark armor, glowing eyes, fire effects..."
                        value={customPrompt}
                        onChange={e => setCustomPrompt(e.target.value)}
                        className="w-full p-3 bg-gray-900 border-2 border-gray-700 rounded-lg text-white placeholder-gray-500 h-20"
                      />
                    </div>

                    <div>
                      <label className="block text-sm text-amber-400 mb-2">Character Background (optional)</label>
                      <textarea
                        placeholder="Your character's backstory, motivations, history..."
                        value={characterBackground}
                        onChange={e => setCharacterBackground(e.target.value)}
                        className="w-full p-3 bg-gray-900 border-2 border-gray-700 rounded-lg text-white placeholder-gray-500 h-20"
                      />
                    </div>

                    <GameButton
                      onClick={generateCharacter}
                      disabled={generating || !photoBase64}
                      variant="primary"
                      className="w-full"
                    >
                      {generating ? 'Conjuring Portrait...' : 'Generate Portrait'}
                    </GameButton>

                    {generatedImage && (
                      <div className="text-center">
                        <div className="aspect-[4/5] w-full max-w-sm mx-auto rounded-xl overflow-hidden border-4 border-amber-600 shadow-lg shadow-amber-600/30">
                          <img src={generatedImage} alt="Character" className="w-full h-full object-cover" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 mt-6 justify-center">
                  <GameButton
                    onClick={createPlayer}
                    disabled={!playerName || !characterName || creating}
                    variant="success"
                  >
                    {creating ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Creating...
                      </span>
                    ) : 'Create Character'}
                  </GameButton>
                  <GameButton
                    onClick={() => { setShowCreate(false); resetForm() }}
                    variant="secondary"
                  >
                    Cancel
                  </GameButton>
                </div>
              </GamePanel>
            </div>
          )}
        </div>
      </GameBackground>
    )
  }

  // Character Profile Screen
  return (
    <GameBackground>
      <div className="min-h-screen p-4">
        {/* Header with back button */}
        <div className="flex justify-between items-center mb-4">
          <GameButton onClick={() => setCurrentPlayer(null)} variant="secondary" className="!py-2 !px-4">
            Back
          </GameButton>
          {!session && (
            <GameButton
              onClick={() => updatePlayer({ ready: !currentPlayer.ready })}
              variant={currentPlayer.ready ? 'primary' : 'success'}
            >
              {currentPlayer.ready ? 'Ready!' : 'Mark Ready'}
            </GameButton>
          )}
        </div>

        {/* Combat Alert */}
        {session?.combat_active && session.current_enemy && (
          <div className="mb-4">
            <GamePanel variant="danger">
              <div className="text-center">
                <p className="text-red-400 font-bold text-xl">⚔️ COMBAT: {session.current_enemy.name} 👹</p>
                <p className="text-gray-300">❤️ HP: {session.current_enemy.hp} | ⭐ XP: {session.current_enemy.xp}</p>
              </div>
            </GamePanel>
          </div>
        )}

        {/* Main Profile Area */}
        <div className="flex flex-col items-center mb-6">
          {/* Character Name */}
          <h1 className="text-3xl md:text-4xl font-bold text-amber-400 mb-1">{currentPlayer.character_name}</h1>
          <p className="text-gray-400">{currentPlayer.race} {currentPlayer.class}</p>
          <div className="flex items-center gap-3 mb-2">
            <span className="text-lg font-bold text-purple-400">🎖️ Lv.{currentPlayer.level || 1}</span>
            <span className="text-gray-400">|</span>
            <span className="text-sm">💰 {currentPlayer.money || 0} gold</span>
          </div>
          {/* XP Progress Bar */}
          <div className="w-full max-w-xs mb-4">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>⭐ {currentPlayer.xp || 0} XP</span>
              <span>{getXpToNextLevel(currentPlayer.xp || 0).current} / {getXpToNextLevel(currentPlayer.xp || 0).needed} to next level</span>
            </div>
            <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                style={{ width: `${getXpToNextLevel(currentPlayer.xp || 0).progress}%` }}
              />
            </div>
          </div>

          {/* Large Character Image */}
          <div className="w-full max-w-md mx-auto mb-4">
            <div className="aspect-[4/5] rounded-xl overflow-hidden border-4 border-amber-600 shadow-lg shadow-amber-600/30">
              {currentPlayer.image ? (
                <img src={currentPlayer.image} alt={currentPlayer.character_name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                  <span className="text-6xl text-gray-500">?</span>
                </div>
              )}
            </div>
          </div>

          {/* Health Bar */}
          <div className="w-full max-w-md">
            <HealthBar current={currentPlayer.current_hp} max={currentPlayer.max_hp} />
          </div>

          {/* HP Controls */}
          <div className="flex gap-2 mt-4">
            <GameButton onClick={() => updatePlayer({ current_hp: Math.max(0, currentPlayer.current_hp - 1) })} variant="danger" className="!py-2 !px-4">-1</GameButton>
            <GameButton onClick={() => updatePlayer({ current_hp: Math.max(0, currentPlayer.current_hp - 5) })} variant="danger" className="!py-2 !px-4">-5</GameButton>
            <GameButton onClick={() => updatePlayer({ current_hp: Math.min(currentPlayer.max_hp, currentPlayer.current_hp + 1) })} variant="success" className="!py-2 !px-4">+1</GameButton>
            <GameButton onClick={() => updatePlayer({ current_hp: Math.min(currentPlayer.max_hp, currentPlayer.current_hp + 5) })} variant="success" className="!py-2 !px-4">+5</GameButton>
          </div>

          {/* Healing Potions & Money */}
          <div className="w-full max-w-md mt-4">
            <div className="flex flex-wrap gap-4 justify-center">
              {/* Healing Potion */}
              <div className="flex items-center gap-2 bg-gray-800/50 px-4 py-2 rounded-lg border border-gray-700">
                <span className="text-pink-400">🧪 {currentPlayer.healing_potions || 0}</span>
                <GameButton
                  onClick={useHealingPotion}
                  disabled={(currentPlayer.healing_potions || 0) <= 0 || currentPlayer.current_hp === currentPlayer.max_hp}
                  variant="success"
                  className="!py-1 !px-3 text-sm"
                >
                  Use Potion
                </GameButton>
              </div>
              {/* Money Controls */}
              <div className="flex items-center gap-2 bg-gray-800/50 px-4 py-2 rounded-lg border border-gray-700">
                <span className="text-yellow-400">💰 {currentPlayer.money || 0}</span>
                <button onClick={() => updatePlayer({ money: Math.max(0, (currentPlayer.money || 0) - 10) })} className="px-2 py-1 bg-red-600 hover:bg-red-700 rounded text-xs">-10</button>
                <button onClick={() => updatePlayer({ money: (currentPlayer.money || 0) + 10 })} className="px-2 py-1 bg-green-600 hover:bg-green-700 rounded text-xs">+10</button>
              </div>
            </div>
          </div>

          {/* Character Background */}
          {currentPlayer.background && (
            <div className="w-full max-w-md mt-4">
              <GamePanel title="📜 Background">
                <p className="text-gray-300 text-sm whitespace-pre-wrap">{currentPlayer.background}</p>
              </GamePanel>
            </div>
          )}
        </div>

        {/* Inventory & Throwables */}
        <div className="grid md:grid-cols-2 gap-4">
          <GamePanel title="📦 Inventory" icon="/inventory.png">
            <div className="flex flex-wrap gap-2 mb-3">
              {currentPlayer.inventory.length === 0 ? (
                <p className="text-gray-500 italic text-sm">No items</p>
              ) : (
                currentPlayer.inventory.map((item, i) => (
                  <ItemCard
                    key={`${item}-${i}`}
                    name={item}
                    onRemove={() => removeInventoryItem(item)}
                  />
                ))
              )}
            </div>
            <div className="flex gap-2">
              <input
                placeholder="Add item..."
                value={newItem}
                onChange={e => setNewItem(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addInventoryItem()}
                className="flex-1 p-2 bg-gray-800 border border-gray-600 rounded text-white text-sm placeholder-gray-500"
              />
              <button onClick={addInventoryItem} className="px-3 py-2 bg-amber-600 hover:bg-amber-700 rounded text-sm font-bold">Add</button>
            </div>
          </GamePanel>

          <GamePanel title="🎯 Throwables" icon="/throwable.png">
            <div className="flex flex-wrap gap-2 mb-3">
              {Object.keys(currentPlayer.throwables).length === 0 ? (
                <p className="text-gray-500 italic text-sm">No throwables</p>
              ) : (
                Object.entries(currentPlayer.throwables).map(([name, qty]) => (
                  <ItemCard
                    key={name}
                    name={name}
                    quantity={qty}
                    onAdd={() => updateThrowable(name, 1)}
                    onRemove={() => updateThrowable(name, -1)}
                  />
                ))
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                value={newThrowableQty}
                onChange={e => setNewThrowableQty(Number(e.target.value))}
                min={1}
                className="w-14 p-2 bg-gray-800 border border-gray-600 rounded text-white text-sm text-center"
              />
              <input
                placeholder="Name..."
                value={newThrowableName}
                onChange={e => setNewThrowableName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addThrowable()}
                className="flex-1 p-2 bg-gray-800 border border-gray-600 rounded text-white text-sm placeholder-gray-500"
              />
              <button onClick={addThrowable} className="px-3 py-2 bg-amber-600 hover:bg-amber-700 rounded text-sm font-bold">Add</button>
            </div>
          </GamePanel>
        </div>

        {/* Party Members (if in session) */}
        {session && (
          <div className="mt-4">
            <GamePanel title="Party">
              <div className="flex gap-3 overflow-x-auto">
                {players
                  .filter(p => p.session_id === session.id && p.id !== currentPlayer.id)
                  .map(p => (
                    <div key={p.id} className="flex-shrink-0 text-center">
                      <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-amber-600 mx-auto mb-1">
                        {p.image ? (
                          <img src={p.image} alt={p.character_name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gray-700 flex items-center justify-center text-gray-500">?</div>
                        )}
                      </div>
                      <p className="text-xs text-white truncate w-16">{p.character_name}</p>
                      <p className="text-xs text-gray-400">{p.current_hp}/{p.max_hp}</p>
                    </div>
                  ))}
              </div>
            </GamePanel>
          </div>
        )}
      </div>
    </GameBackground>
  )
}
