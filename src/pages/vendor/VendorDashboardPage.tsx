import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { VendorShell } from '../../components/layout/VendorShell'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { PageLoader } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import { useOwnVendor } from '../../hooks/useOwnVendor'
import { api, computeVendorInsights, reservationApi, type VendorInsights } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { Listing, ReservationDetail } from '../../lib/types'

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-cream p-4">
      <p className="text-xs font-semibold text-forest-600">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-forest-700">{value}</p>
    </div>
  )
}

export function VendorDashboardPage() {
  const { profile, demoMode } = useAuth()
  const { vendor, loading } = useOwnVendor(profile?.id)
  const [insights, setInsights] = useState<VendorInsights | null>(null)
  const [reservations, setReservations] = useState<ReservationDetail[]>([])
  const [myListings, setMyListings] = useState<Listing[]>([])

  useEffect(() => {
    if (!vendor) return
    Promise.all([
      reservationApi.fetchVendorReservations(vendor.id),
      api.fetchVendorListings(vendor.id),
    ])
      .then(([res, ls]) => {
        setInsights(computeVendorInsights(res, ls))
        setReservations(res)
        setMyListings(ls)
      })
      .catch(() => setInsights(null))
  }, [vendor?.id])

  if (loading) return <PageLoader />

  return (
    <VendorShell>
      <h1 className="text-2xl font-extrabold text-forest-950">Vendor Dashboard</h1>
      <p className="mt-1 text-sm text-forest-600">
        Welcome back{profile?.full_name ? `, ${profile.full_name}` : ''}! Overview of your
        business on BERKAT.
      </p>

      {!vendor ? (
        <Card className="mt-6 p-8 text-center">
          <div className="text-4xl">🏪</div>
          <h2 className="mt-3 text-lg font-bold">Welcome to BERKAT, vendor!</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-forest-600">
            Set up your business profile to start selling surplus food. The BERKAT
            team verifies new businesses before listings go live.
          </p>
          <Link to="/vendor/profile" className="mt-4 inline-block">
            <Button size="lg">Set up business profile</Button>
          </Link>
        </Card>
      ) : (
        <>
          <div className="mt-4">
            {vendor.status === 'pending' && (
              <Alert tone="warning">
                ⏳ Your business <strong>{vendor.business_name}</strong> is pending
                verification. An admin must approve it before your listings appear on
                the marketplace.
              </Alert>
            )}
            {vendor.status === 'rejected' && (
              <Alert>
                ❌ Your business application was not approved. Please contact the
                BERKAT team.
                {vendor.rejection_reason ? ` Reason: ${vendor.rejection_reason}` : ''}
              </Alert>
            )}
            {vendor.status === 'suspended' && (
              <Alert>
                ⏸ Your business is currently suspended by the BERKAT team. Your
                listings are hidden and new listings are paused. Contact support
                to resolve this.
              </Alert>
            )}
            {vendor.status === 'approved' && (
              <Alert tone="success">
                ✅ <strong>{vendor.business_name}</strong> is verified — your listings
                are live on the marketplace.
              </Alert>
            )}
          </div>

          {/* Vendor overview — all values from real records */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="p-5">
              <p className="text-sm font-semibold text-forest-600">Active listings</p>
              <p className="mt-1 text-3xl font-extrabold text-forest-700">
                {myListings.filter((l) => l.status === 'active').length}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-semibold text-forest-600">Total reservations</p>
              <p className="mt-1 text-3xl font-extrabold text-forest-700">{reservations.length}</p>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-semibold text-forest-600">Food collected</p>
              <p className="mt-1 text-3xl font-extrabold text-forest-700">
                {reservations.filter((r) => r.status === 'collected').reduce((s, r) => s + r.quantity, 0)}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-semibold text-forest-600">Revenue (collected & paid)</p>
              <p className="mt-1 text-3xl font-extrabold text-forest-700">
                {formatRM(
                  Math.round(
                    reservations
                      .filter((r) => r.status === 'collected' && r.payment_status === 'paid')
                      .reduce((s, r) => s + Number(r.total_price), 0) * 100,
                  ) / 100,
                )}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-semibold text-forest-600">Unsold surplus</p>
              <p className="mt-1 text-3xl font-extrabold text-forest-700">
                {myListings.reduce((s, l) => s + l.quantity_available, 0)}
              </p>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <p className="text-sm font-semibold text-forest-600">Location</p>
              <p className="mt-1 font-bold text-forest-950">
                {vendor.city}, {vendor.state}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-semibold text-forest-600">Category</p>
              <p className="mt-1 font-bold capitalize text-forest-950">
                {vendor.category.replace('_', ' ')}
              </p>
            </Card>
          </div>

          {/* Verified insights — only shown when real records exist */}
          {insights && insights.hasData ? (
            <Card className="mt-6 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-forest-950">Your verified insights</h2>
                {demoMode && <Badge tone="orange">Demo data</Badge>}
              </div>
              <p className="mt-1 text-xs text-forest-500">
                Based on collected reservations only — cancellations and no-shows
                are excluded from savings and portions.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <StatTile
                  label="Portions collected"
                  value={String(insights.portionsCollected)}
                />
                <StatTile
                  label="Customer savings generated"
                  value={formatRM(insights.totalCustomerSavings)}
                />
                <StatTile
                  label="Collection rate"
                  value={
                    insights.collectionRate === null
                      ? '—'
                      : `${insights.collectionRate}%`
                  }
                />
              </div>
              {insights.bestListings.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-forest-800">
                    Best-performing listings (by collected portions)
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {insights.bestListings.map((b) => (
                      <li key={b.title} className="flex justify-between gap-3">
                        <span className="text-forest-700">{b.title}</span>
                        <span className="shrink-0 font-semibold text-forest-950">
                          {b.collectedPortions} portions · {formatRM(b.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {insights.lowPerforming.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-sm font-bold text-forest-800">
                    Listings not collected yet
                  </h3>
                  <p className="mt-1 text-xs text-forest-500">
                    Reserved but never collected — consider clearer pickup windows
                    or a stronger discount next time.
                  </p>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {insights.lowPerforming.map((l) => (
                      <li key={l.title} className="flex justify-between gap-3">
                        <span className="text-forest-700">{l.title}</span>
                        <span className="shrink-0 font-semibold text-forest-950">
                          {l.reservedPortions} portions reserved
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          ) : (
            <Card className="mt-6 p-6 text-sm text-forest-600">
              <h2 className="font-bold text-forest-950">Your verified insights</h2>
              <p className="mt-2">
                Insights appear once you have collected (or missed) reservations.
                We only show metrics based on real records — no estimates.
              </p>
            </Card>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/vendor/listings">
              <Button>Manage listings</Button>
            </Link>
            <Link to="/vendor/profile">
              <Button variant="outline">
                Edit business profile
              </Button>
            </Link>
          </div>

          <div className="mt-6">
            <Link to="/vendor/reservations">
              <Button variant="outline">View reservations & verify pickups →</Button>
            </Link>
          </div>
        </>
      )}
    </VendorShell>
  )
}
