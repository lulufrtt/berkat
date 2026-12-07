import type { ReactNode } from 'react'

type Tone = 'green' | 'orange' | 'neutral' | 'red'

const tones: Record<Tone, string> = {
  green: 'bg-fresh-100 text-fresh-700',
  orange: 'bg-amber-soft/20 text-amber-warm',
  neutral: 'bg-forest-100 text-forest-700',
  red: 'bg-red-100 text-red-700',
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: Tone
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
