import { useAuth } from '../../contexts/AuthContext'
import { Navbar } from './Navbar'

/** Authenticated-area shell using the shared role-aware Navbar. */
export function AppLayout({ children }: { children: React.ReactNode }) {
  const { demoMode } = useAuth()

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      {demoMode && (
        <div className="border-b border-amber-soft/40 bg-amber-soft/15 px-4 py-1.5 text-center text-xs font-semibold text-amber-warm">
          Demo mode — Supabase not connected
        </div>
      )}
      <main className="container-page flex-1 py-8">{children}</main>
    </div>
  )
}
