'use client'

import Link from 'next/link'

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold mb-2 text-amber-500">Elden Ring</h1>
      <p className="text-xl mb-12 text-gray-400">D&D Campaign</p>

      <div className="flex gap-6">
        <Link
          href="/player"
          className="px-8 py-4 bg-blue-600 hover:bg-blue-700 rounded-lg text-xl transition"
        >
          Player Portal
        </Link>
        <Link
          href="/dm"
          className="px-8 py-4 bg-red-600 hover:bg-red-700 rounded-lg text-xl transition"
        >
          Dungeon Master
        </Link>
      </div>
    </div>
  )
}
