import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../../components/ui/Button'
import { Input, Label } from '../../components/ui/Input'
import { PasswordInput } from '../../components/ui/PasswordInput'
import { Alert } from '../../components/ui/Alert'
import { Logo } from '../../components/ui/Logo'
import { redeemAdminInvitation } from '../../lib/adminInvitation'

export function LoginPage() {
  const { signIn, demoMode, simulateAdmin } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signIn(email, password)
      // Role-based routing is resolved by the home route.
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl bg-white p-8 shadow-card">
          <h1 className="text-2xl font-extrabold text-forest-950">Welcome back</h1>
          <p className="mt-1 text-sm text-forest-600">
            Log in to your BERKAT account.
          </p>
          {demoMode && (
            <Alert tone="warning" >
              Demo mode: Supabase is not connected yet. Login requires Supabase credentials in .env.
            </Alert>
          )}
          {error && (
            <div className="mt-4">
              <Alert>{error}</Alert>
            </div>
          )}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <PasswordInput
                id="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Logging in…' : 'Log in'}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-forest-600">
            New to BERKAT?{' '}
            <Link to="/register" className="font-semibold text-forest-700 hover:underline">
              Create an account
            </Link>
          </p>
          {demoMode && simulateAdmin && (
            <div className="mt-4 border-t border-forest-100 pt-4">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => {
                  simulateAdmin()
                  navigate('/')
                }}
              >
                🧪 Demo only: simulate admin session
              </Button>
              <p className="mt-2 text-center text-xs text-forest-500">
                Admin accounts can never self-register — this is a local
                simulation for reviewing the admin dashboard without Supabase.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

type RegisterRole = 'customer' | 'vendor' | 'admin'

const ROLE_CARDS: {
  value: RegisterRole
  title: string
  label: string
  description: string
  icon: string
  tone: 'green' | 'amber' | 'neutral'
}[] = [
  {
    value: 'customer',
    title: 'Customer',
    label: 'I want to buy surplus food',
    description:
      'Discover affordable surplus food from local businesses, reserve food, collect your orders, and save money while reducing food waste.',
    icon: '🛍️',
    tone: 'green',
  },
  {
    value: 'vendor',
    title: 'Vendor Owner',
    label: 'I want to sell surplus food',
    description:
      'Manage your food business, list surplus food, reach customers, manage reservations, and recover revenue from unsold food.',
    icon: '🏪',
    tone: 'amber',
  },
  {
    value: 'admin',
    title: 'Admin',
    label: 'I want to manage BERKAT',
    description:
      'Manage platform operations, vendors, customers, listings, and marketplace activity. Requires an authorized invitation code.',
    icon: '🛡️',
    tone: 'neutral',
  },
]

export function RegisterPage() {
  const { signUp, demoMode } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState<RegisterRole>('customer')
  const [invitationCode, setInvitationCode] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setBusy(true)
    try {
      if (role === 'admin') {
        // Admin provisioning: the code is verified SERVER-SIDE via the
        // redeem_admin_invitation RPC. The frontend only forwards it; a wrong
        // or expired code fails in the database and the account stays a
        // non-admin. There is no code in the frontend source.
        const ok = await redeemAdminInvitation(invitationCode)
        if (!ok) {
          setError('Invalid or expired invitation code.')
          setBusy(false)
          return
        }
        // Code accepted: the database upgraded the role; proceed with signup.
        const { needsEmailConfirmation } = await signUp(email, password, fullName, 'customer')
        if (needsEmailConfirmation) setAwaitingConfirmation(true)
        else navigate('/')
        return
      }
      const { needsEmailConfirmation } = await signUp(email, password, fullName, role)
      if (needsEmailConfirmation) {
        // Email confirmation is enabled: no session exists until the user
        // clicks the link in their inbox. Show the wait state, don't navigate.
        setAwaitingConfirmation(true)
      } else {
        // Logged in — the home route decides: profile page (no role yet)
        // or the user's dashboard.
        navigate('/')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setBusy(false)
    }
  }

  if (awaitingConfirmation) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center">
            <Logo />
          </div>
          <div className="rounded-2xl bg-white p-8 text-center shadow-card">
            <div className="text-4xl">📧</div>
            <h1 className="mt-4 text-2xl font-extrabold text-forest-950">
              Confirm your email
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-forest-700">
              We sent a confirmation link to <strong>{email}</strong>. Click it
              to activate your account, then log in.
            </p>
            <p className="mt-3 text-xs text-forest-500">
              Didn't receive it? Check your spam folder — the built-in Supabase
              email service is rate-limited on new projects, so it may take a
              few minutes.
            </p>
            <Link to="/login" className="mt-6 inline-block">
              <Button>Back to log in</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl bg-white p-8 shadow-card">
          <h1 className="text-2xl font-extrabold text-forest-950">Join BERKAT</h1>
          <p className="mt-1 text-sm text-forest-600">
            Save good food at better prices — or sell your surplus.
          </p>
          {demoMode && (
            <div className="mt-4">
              <Alert tone="warning">
                Demo mode: registration is stored locally until Supabase is connected.
              </Alert>
            </div>
          )}
          {error && (
            <div className="mt-4">
              <Alert>{error}</Alert>
            </div>
          )}

          {/* Role selection — three cards */}
          <div className="mt-6">
            <Label>Choose your account type</Label>
            <div className="grid gap-3">
              {ROLE_CARDS.map((card) => (
                <button
                  key={card.value}
                  type="button"
                  onClick={() => setRole(card.value)}
                  className={`rounded-xl border-2 p-4 text-left transition ${
                    role === card.value
                      ? 'border-forest-700 bg-forest-50 shadow-card'
                      : 'border-forest-100 hover:border-forest-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{card.icon}</span>
                    <div>
                      <div className="text-sm font-extrabold text-forest-950">
                        {card.title} — <span className="font-semibold text-forest-700">{card.label}</span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-forest-600">
                        {card.description}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {role === 'admin' && (
            <div className="mt-4">
              <Label htmlFor="invitation">Admin invitation code</Label>
              <Input
                id="invitation"
                value={invitationCode}
                onChange={(e) => setInvitationCode(e.target.value)}
                placeholder="Provided by the BERKAT operations team"
                autoComplete="off"
              />
              <p className="mt-1 text-xs text-forest-500">
                Verified server-side. Accounts created without a valid code
                remain customers.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aisyah Rahman"
                autoComplete="name"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <PasswordInput
                id="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            </div>
            <Alert tone="info">
              One account for everything — after signing up you choose whether
              to buy or sell. Sellers are reviewed before listings go live.
            </Alert>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Creating account…' : 'Create account'}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-forest-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-forest-700 hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
