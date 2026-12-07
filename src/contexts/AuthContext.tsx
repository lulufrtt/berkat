import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Profile, UserRole } from '../lib/types'

/**
 * Auth context. With Supabase credentials present it uses real Supabase auth.
 * Without credentials it falls back to a local demo session (role stored in
 * localStorage) so frontend development is never blocked.
 *
 * Post-login routing: users with a saved role go straight to their dashboard;
 * users without one land on "Your Profile" to choose buyer/seller. Roles are
 * persisted in the public.profiles table (customer/vendor selectable by the
 * user; admin only via database-side assignment).
 */

interface AuthState {
  session: boolean
  profile: Profile | null
  loading: boolean
  demoMode: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (
    email: string,
    password: string,
    fullName: string,
    role: Exclude<UserRole, 'admin'>,
  ) => Promise<{ needsEmailConfirmation: boolean }>
  /** Persist the chosen buyer/seller role to the user's profile row. */
  setRole: (role: Exclude<UserRole, 'admin'>) => Promise<void>
  signOut: () => Promise<void>
  /** Demo-only: simulate an admin session. Never exists in production. */
  simulateAdmin?: () => void
}

const AuthContext = createContext<AuthState | null>(null)

const DEMO_KEY = 'berkat_demo_session'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase) {
      // Demo mode: restore any local session.
      try {
        const raw = localStorage.getItem(DEMO_KEY)
        if (raw) setProfile(JSON.parse(raw) as Profile)
      } catch {
        localStorage.removeItem(DEMO_KEY)
      }
      setLoading(false)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(Boolean(data.session))
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(Boolean(s))
      // Clear stale profile immediately on sign-out / token loss so the
      // navbar reflects the logged-out state without waiting for a reload.
      if (!s || event === 'SIGNED_OUT') setProfile(null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Load the profile row whenever a session starts.
  useEffect(() => {
    if (!supabase || !session) return
    const client = supabase
    client.auth.getUser().then(async ({ data, error }) => {
      // A session that cannot be validated (expired/revoked token, key
      // rotation) must be signed out — otherwise the app is stuck showing
      // logged-out navigation while route guards believe a session exists.
      if (error || !data.user) {
        await client.auth.signOut()
        setSession(false)
        setProfile(null)
        return
      }
      const { data: row } = await client
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle()
      if (row) {
        // Attach the auth email for profile display (profiles has no email column).
        setProfile({ ...(row as Profile), email: data.user.email ?? undefined })
      } else {
        // Valid session but no profile row (can happen if the account was
        // created while the handle_new_user trigger was absent). Recover by
        // creating it from the signup metadata instead of stranding the user.
        const meta = data.user.user_metadata ?? {}
        const role = meta.role === 'vendor' || meta.role === 'customer' ? meta.role : null
        if (role) {
          const { data: created } = await client
            .from('profiles')
            .insert({ id: data.user.id, role, full_name: meta.full_name ?? '' })
            .select()
            .single()
          if (created) {
            setProfile(created as Profile)
            return
          }
        }
        // Metadata unusable: sign out cleanly; the user can register again.
        await client.auth.signOut()
        setSession(false)
        setProfile(null)
      }
    })
  }, [session])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured — demo mode only.')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      fullName: string,
      role: Exclude<UserRole, 'admin'>,
    ) => {
      // Admin is unreachable here by design (migration 0007 guard + this
      // type signature). Role travels as signup metadata; the 0001 trigger
      // whitelists it to customer/vendor and marks it user-selected only
      // when the user actively confirms on "Your Profile".
      if (!supabase) {
        // Demo session so role-guarded routes are testable without credentials.
        // Unique per registration so multiple demo vendors don't collide.
        const demo: Profile = {
          id: 'demo-' + role + '-' + crypto.randomUUID(),
          role,
          role_selected: false,
          full_name: fullName,
          phone: null,
          created_at: new Date().toISOString(),
        }
        localStorage.setItem(DEMO_KEY, JSON.stringify(demo))
        setProfile(demo)
        return { needsEmailConfirmation: false }
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { role, full_name: fullName },
        },
      })
      if (error) throw error
      // With email confirmation enabled, Supabase creates the account but
      // returns NO session until the user clicks the email link. The caller
      // must show a "check your email" state instead of assuming login.
      return { needsEmailConfirmation: !data.session }
    },
    [],
  )

  /** Persist the chosen role. customer/vendor only; admin is unreachable. */
  const setRole = useCallback(async (role: Exclude<UserRole, 'admin'>) => {
    if (!supabase) {
      try {
        const raw = localStorage.getItem(DEMO_KEY)
        if (raw) {
          const demo = JSON.parse(raw) as Profile
          demo.role = role
          demo.role_selected = true
          localStorage.setItem(DEMO_KEY, JSON.stringify(demo))
          setProfile(demo)
          return
        }
      } catch {
        localStorage.removeItem(DEMO_KEY)
      }
      throw new Error('No demo session — please register first.')
    }
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) throw new Error('Not signed in')
    const { data: updated, error } = await supabase
      .from('profiles')
      .update({ role, role_selected: true })
      .eq('id', userData.user.id)
      .select()
      .single()
    if (error) throw error
    if (!updated) throw new Error('Profile update returned no row — check RLS/grants')
    setProfile(updated as Profile)
  }, [])

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut()
    }
    localStorage.removeItem(DEMO_KEY)
    setProfile(null)
    setSession(false)
  }, [])

  // Demo-only admin simulation: lets reviewers exercise the admin UI without
  // Supabase. In production, admin rights come exclusively from the database.
  const simulateAdmin = useCallback(() => {
    if (supabase) return
    const admin: Profile = {
      id: 'demo-admin',
      role: 'admin',
      role_selected: true,
      full_name: 'BERKAT Admin (demo)',
      phone: null,
      created_at: new Date().toISOString(),
    }
    localStorage.setItem(DEMO_KEY, JSON.stringify(admin))
    setProfile(admin)
    setSession(true)
  }, [])

  const value: AuthState = {
    session: session || Boolean(profile),
    profile,
    loading,
    demoMode: !isSupabaseConfigured,
    signIn,
    signUp,
    setRole,
    signOut,
    simulateAdmin,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
