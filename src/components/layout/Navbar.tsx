import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Logo } from '../ui/Logo'
import { Button } from '../ui/Button'

/**
 * Public marketing navbar. Auth-aware with a mobile hamburger menu carrying
 * the role-specific links (Marketplace, My Orders / My Listings /
 * Vendor Management, Your Profile). Session state comes from AuthContext.
 */
export function Navbar() {
  const { session, profile, loading, signOut } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const isLoggedIn = session && Boolean(profile)
  const role = profile?.role

  // Role-specific navigation entries for the mobile menu.
  const roleLinks: { to: string; label: string }[] = isLoggedIn
    ? [
        { to: '/marketplace', label: 'Marketplace' },
        ...(role === 'customer' ? [{ to: '/reservations', label: 'My Orders' }] : []),
        ...(role === 'vendor'
          ? [
              { to: '/vendor', label: 'Vendor Dashboard' },
              { to: '/vendor/listings', label: 'My Listings' },
              { to: '/vendor/reservations', label: 'Reservations' },
            ]
          : []),
        ...(role === 'admin' ? [{ to: '/admin', label: 'Vendor Management' }] : []),
        { to: '/profile', label: 'Your Profile' },
      ]
    : [{ to: '/marketplace', label: 'Marketplace' }, { to: '/impact', label: 'Impact' }]

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-forest-100 bg-cream/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-2">
        <Link to="/" className="flex shrink-0 items-center" onClick={closeMenu}>
          <Logo />
        </Link>

        {/* Desktop nav (md and up) */}
        <nav className="hidden items-center gap-6 text-sm font-semibold text-forest-800 md:flex">
          <Link to="/" className="hover:text-forest-950">Home</Link>
          <Link to="/marketplace" className="hover:text-forest-950">Marketplace</Link>
          {role === 'customer' && (
            <Link to="/reservations" className="hover:text-forest-950">My Orders</Link>
          )}
          {role === 'vendor' && (
            <>
              <Link to="/vendor/listings" className="hover:text-forest-950">My Listings</Link>
              <Link to="/vendor/reservations" className="hover:text-forest-950">Reservations</Link>
            </>
          )}
          {role === 'admin' && (
            <Link to="/admin" className="hover:text-forest-950">Vendor Management</Link>
          )}
          <Link to="/impact" className="hover:text-forest-950">Impact</Link>
        </nav>

        {loading ? (
          // Reserve space while the session restores to avoid layout jump.
          <div className="h-9 w-40" aria-hidden="true" />
        ) : isLoggedIn ? (
          <div className="flex min-w-0 items-center gap-2">
            {/* Your Profile — visible on desktop, in the menu on mobile */}
            <Link
              to="/profile"
              className="hidden whitespace-nowrap text-sm font-semibold text-forest-700 hover:text-forest-950 md:block"
            >
              Your Profile
            </Link>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 whitespace-nowrap"
              onClick={() => void signOut()}
            >
              Log Out
            </Button>
            {/* Hamburger — mobile only */}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-forest-800 transition hover:bg-forest-50 md:hidden"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {menuOpen ? (
                  <>
                    <line x1="5" y1="5" x2="19" y2="19" />
                    <line x1="19" y1="5" x2="5" y2="19" />
                  </>
                ) : (
                  <>
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </>
                )}
              </svg>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-sm font-semibold text-forest-700 hover:text-forest-950"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-xl bg-forest-700 px-4 py-2 text-sm font-semibold text-cream transition-colors hover:bg-forest-800"
            >
              Get started
            </Link>
          </div>
        )}
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <nav className="border-t border-forest-100 bg-cream px-4 pb-4 pt-2 shadow-card md:hidden animate-fade-in">
          <ul className="space-y-1">
            <li>
              <Link to="/" onClick={closeMenu} className={`block rounded-xl px-4 py-3 text-sm font-semibold ${location.pathname === '/' ? 'bg-forest-700 text-cream' : 'text-forest-800 hover:bg-forest-50'}`}>
                Home
              </Link>
            </li>
            {roleLinks.map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  onClick={closeMenu}
                  className={`block rounded-xl px-4 py-3 text-sm font-semibold ${
                    location.pathname === l.to
                      ? 'bg-forest-700 text-cream'
                      : 'text-forest-800 hover:bg-forest-50'
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/impact" onClick={closeMenu} className={`block rounded-xl px-4 py-3 text-sm font-semibold ${location.pathname === '/impact' ? 'bg-forest-700 text-cream' : 'text-forest-800 hover:bg-forest-50'}`}>
                Impact
              </Link>
            </li>
            {isLoggedIn && (
              <li className="pt-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    closeMenu()
                    void signOut()
                  }}
                >
                  Log Out
                </Button>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  )
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-forest-100 bg-white">
      <div className="container-page flex flex-col items-center justify-between gap-4 py-8 sm:flex-row">
        <div className="flex items-center gap-2">
          <Logo />
        </div>
        <p className="text-sm text-forest-600">
          Good food. Better prices. Less waste.
        </p>
        <p className="text-xs text-forest-400">
          © {new Date().getFullYear()} BERKAT · Malaysia
        </p>
      </div>
    </footer>
  )
}
