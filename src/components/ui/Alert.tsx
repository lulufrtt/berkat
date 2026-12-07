import type { ReactNode } from 'react'

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'info' | 'success' | 'warning'
  children: ReactNode
}) {
  const tones = {
    error: 'bg-red-50 text-red-800 border-red-200',
    info: 'bg-forest-50 text-forest-800 border-forest-200',
    success: 'bg-fresh-50 text-fresh-700 border-fresh-200',
    warning: 'bg-amber-soft/15 text-amber-warm border-amber-soft/40',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`} role="alert">
      {children}
    </div>
  )
}
