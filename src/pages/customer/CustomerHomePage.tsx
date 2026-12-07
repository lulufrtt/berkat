import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { ListingCard } from '../../components/food/ListingCard'
import { useMarketplace } from '../../hooks/useMarketplace'
import { PageLoader } from '../../components/ui/Spinner'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { reservationApi, fetchCustomerReceipts } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'

export function CustomerHomePage() {
  const { profile, demoMode } = useAuth()
  // "Nearby" for now = soonest deadlines; geolocation-based nearby arrives later.
  const { data, loading } = useMarketplace({ sort: 'deadline_asc' })
  const featured = data.slice(0, 6)
  const [stats, setStats] = useState({ active: 0, completed: 0, saved: 0, portions: 0 })

  useEffect(() => {
    if (!profile) return
    fetchCustomerReceipts(profile.id).then((receipts) => {
      setStats({
        active: 0,
        completed: receipts.length,
        saved: Math.round(receipts.reduce((s, r) => s + (r.originalPrice - r.totalPaid), 0) * 100) / 100,
        portions: receipts.reduce((s, r) => s + r.quantity, 0),
      })
    })
    reservationApi.fetchCustomerReservations(profile.id).then((orders) => {
      setStats((prev) => ({
        ...prev,
        active: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed').length,
        completed: orders.filter((o) => o.status === 'collected').length,
        portions: orders.filter((o) => o.status === 'collected').reduce((s, o) => s + o.quantity, 0),
      }))
    })
  }, [profile?.id])

  return (
    <AppLayout>
      <h1 className="text-2xl font-extrabold text-forest-950 sm:text-3xl">
        Discover Surplus Food
      </h1>
      <section className="animate-fade-in mt-3 rounded-2xl bg-forest-700 p-6 text-cream sm:p-8">
        <p className="text-lg font-bold">
          Welcome back{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}! 👋
        </p>
        <p className="mt-1 max-w-xl text-cream/85">
          Good food from local businesses across Malaysia at better prices — collected
          before it goes to waste.
        </p>
        <Link to="/marketplace" className="mt-4 inline-block">
          <Button variant="secondary" size="lg">
            Browse marketplace →
          </Button>
        </Link>
      </section>

      {/* Real stats */}
      <div className="mt-5 grid gap-4 sm:grid-cols-4">
        <Card className="p-5">
          <p className="text-sm font-semibold text-forest-600">Active reservations</p>
          <p className="mt-1 text-2xl font-extrabold text-forest-700">{stats.active}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-semibold text-forest-600">Completed orders</p>
          <p className="mt-1 text-2xl font-extrabold text-forest-700">{stats.completed}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-semibold text-forest-600">Money saved</p>
          <p className="mt-1 text-2xl font-extrabold text-forest-700">{formatRM(stats.saved)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-semibold text-forest-600">Food collected</p>
          <p className="mt-1 text-2xl font-extrabold text-forest-700">{stats.portions}</p>
        </Card>
      </div>

      {demoMode && (
        <Card className="mt-4 border-l-4 border-amber-soft p-4">
          <p className="text-sm text-forest-700">
            <strong>Demo mode.</strong> You're viewing clearly-marked fictional Malaysian
            sample data. Connect Supabase in <code>.env</code> to see real listings.
          </p>
        </Card>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-forest-950">Ending soon near you</h2>
          <Link to="/marketplace" className="text-sm font-semibold text-forest-700 hover:underline">
            View all
          </Link>
        </div>
        {loading ? (
          <PageLoader />
        ) : featured.length === 0 ? (
          <Card className="mt-4 p-8 text-center text-sm text-forest-600">
            No surplus food available right now — check back soon.
          </Card>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map(({ vendor, listing }) => (
              <ListingCard key={listing.id} vendor={vendor} listing={listing} />
            ))}
          </div>
        )}
      </section>
    </AppLayout>
  )
}
