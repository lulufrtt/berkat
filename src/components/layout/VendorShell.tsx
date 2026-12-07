import { Link, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'

/** Vendor dashboard shell using the shared role-aware Navbar, with a
 * section-tab strip for quick vendor-page switching on all screen sizes. */
export function VendorShell({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const nav = [
    { to: '/vendor', label: 'Dashboard' },
    { to: '/vendor/profile', label: 'Business profile' },
    { to: '/vendor/listings', label: 'Listings' },
    { to: '/vendor/reservations', label: 'Reservations' },
  ]

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      {/* Vendor section tabs — horizontally scrollable on small screens */}
      <div className="sticky top-16 z-30 border-b border-forest-100 bg-cream/90 backdrop-blur">
        <nav className="container-page flex gap-1 overflow-x-auto py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
                location.pathname === item.to
                  ? 'bg-forest-700 text-cream'
                  : 'text-forest-700 hover:bg-forest-50'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <main className="container-page flex-1 py-6">{children}</main>
    </div>
  )
}
