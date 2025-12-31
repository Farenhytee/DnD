'use client'

export function GameBackground({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed bg-no-repeat"
      style={{ backgroundImage: 'url(/background.png)', backgroundColor: '#0a0a0f' }}
    >
      <div className="min-h-screen bg-black/50">
        {children}
      </div>
    </div>
  )
}

export function CircularHealthBar({ current, max, size = 200, children }: { current: number; max: number; size?: number; children?: React.ReactNode }) {
  const percentage = Math.max(0, Math.min(100, (current / max) * 100))
  const strokeWidth = 8
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (percentage / 100) * circumference

  const getColor = () => {
    if (percentage > 60) return '#22c55e'
    if (percentage > 30) return '#eab308'
    return '#ef4444'
  }

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="absolute inset-0 -rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1f2937"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={getColor()}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
          style={{ filter: `drop-shadow(0 0 6px ${getColor()})` }}
        />
      </svg>
      <div className="absolute inset-2 rounded-full overflow-hidden">
        {children}
      </div>
      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-gray-900 px-3 py-1 rounded-full border border-gray-700">
        <span className="text-white font-bold text-sm">{current}/{max}</span>
      </div>
    </div>
  )
}

export function CharacterSelectCard({
  image,
  name,
  subtitle,
  selected,
  onClick
}: {
  image?: string | null
  name: string
  subtitle?: string
  selected?: boolean
  onClick?: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-shrink-0 w-48 md:w-56 transition-all duration-300 ${selected ? 'scale-105' : 'hover:scale-102'}`}
    >
      <div className={`relative rounded-xl overflow-hidden border-4 transition-all ${
        selected ? 'border-amber-400 shadow-lg shadow-amber-400/30' : 'border-gray-700 hover:border-amber-600'
      }`}>
        <div className="aspect-[3/4] bg-gradient-to-b from-gray-800 to-gray-900">
          {image ? (
            <img src={image} alt={name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-6xl text-gray-600">?</span>
            </div>
          )}
        </div>
        <div className={`absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black via-black/90 to-transparent`}>
          <h3 className="text-lg font-bold text-white truncate">{name}</h3>
          {subtitle && <p className="text-xs text-gray-400 truncate">{subtitle}</p>}
        </div>
        {selected && (
          <div className="absolute top-2 right-2 bg-amber-500 text-black px-2 py-1 rounded text-xs font-bold">
            SELECTED
          </div>
        )}
      </div>
    </button>
  )
}

export function ItemCard({
  name,
  quantity,
  onAdd,
  onRemove,
}: {
  name: string
  quantity?: number
  onAdd?: () => void
  onRemove?: () => void
}) {
  return (
    <div className="bg-gray-800 rounded border border-gray-600 px-2 py-1 flex items-center gap-2">
      <span className="text-white text-sm">{name}</span>
      {quantity !== undefined && (
        <span className="text-amber-400 text-sm font-bold">x{quantity}</span>
      )}
      {(onAdd || onRemove) && (
        <div className="flex gap-1 ml-1">
          {onRemove && (
            <button onClick={onRemove} className="w-5 h-5 bg-red-600 hover:bg-red-700 rounded text-xs font-bold">-</button>
          )}
          {onAdd && (
            <button onClick={onAdd} className="w-5 h-5 bg-green-600 hover:bg-green-700 rounded text-xs font-bold">+</button>
          )}
        </div>
      )}
    </div>
  )
}

export function HealthBar({ current, max, showText = true }: { current: number; max: number; showText?: boolean }) {
  const percentage = Math.max(0, Math.min(100, (current / max) * 100))
  const getColor = () => {
    if (percentage > 60) return 'bg-green-500'
    if (percentage > 30) return 'bg-yellow-500'
    return 'bg-red-500'
  }

  return (
    <div className="w-full">
      <div className="relative h-6 bg-gray-900 border-2 border-gray-700 rounded overflow-hidden">
        <div
          className={`absolute inset-y-0 left-0 ${getColor()} transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent" />
        </div>
        {showText && (
          <div className="absolute inset-0 flex items-center justify-center text-white text-sm font-bold drop-shadow-lg">
            {current} / {max}
          </div>
        )}
      </div>
    </div>
  )
}

export function GameButton({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  className = '',
  type = 'button'
}: {
  children: React.ReactNode
  onClick?: () => void
  variant?: 'primary' | 'danger' | 'secondary' | 'success'
  disabled?: boolean
  className?: string
  type?: 'button' | 'submit'
}) {
  const variants = {
    primary: 'bg-gradient-to-b from-amber-600 to-amber-800 hover:from-amber-500 hover:to-amber-700 border-amber-500',
    danger: 'bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border-red-500',
    secondary: 'bg-gradient-to-b from-gray-600 to-gray-800 hover:from-gray-500 hover:to-gray-700 border-gray-500',
    success: 'bg-gradient-to-b from-green-600 to-green-800 hover:from-green-500 hover:to-green-700 border-green-500'
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2 md:px-6 md:py-3 ${variants[variant]} border-2 rounded-lg font-bold text-white shadow-lg
        transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  )
}

export function GamePanel({ title, icon, children, variant = 'default' }: { title?: string; icon?: string; children: React.ReactNode; variant?: 'default' | 'danger' | 'success' }) {
  const variants = {
    default: 'border-gray-700 bg-gray-900/80',
    danger: 'border-red-900/50 bg-red-900/30',
    success: 'border-green-900/50 bg-green-900/30'
  }

  return (
    <div className={`${variants[variant]} border rounded-xl p-4 backdrop-blur-sm`}>
      {title && (
        <div className="flex items-center gap-2 mb-3">
          {icon && <img src={icon} alt="" className="w-6 h-6 object-contain" />}
          <h2 className="text-lg font-bold text-amber-400">{title}</h2>
        </div>
      )}
      {children}
    </div>
  )
}

export function GameInput({ ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full p-3 bg-gray-900/80 border-2 border-gray-700 rounded-lg text-white
        placeholder-gray-500 focus:border-amber-600 focus:outline-none transition-colors ${props.className || ''}`}
    />
  )
}

export function GameSelect({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full p-3 bg-gray-900/80 border-2 border-gray-700 rounded-lg text-white
        focus:border-amber-600 focus:outline-none transition-colors ${props.className || ''}`}
    >
      {children}
    </select>
  )
}
