import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Alert } from '../../components/ui/Alert'
import { PageLoader } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import {
  api,
  fetchCustomerReceipts,
  reservationApi,
  type Receipt,
} from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { ReservationDetail } from '../../lib/types'

/**
 * "Your Profile" — fully role-aware account page. Shared identity block plus
 * role-specific sections (orders/receipts for customers, business/listings/
 * reservations/revenue for vendors, admin info for admins). All data comes
 * from real Supabase records; empty states shown when nothing exists yet.
 */
export function YourProfilePage() {
  const { profile } = useAuth()

  if (!profile) return <PageLoader />

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl">
        {/* Shared identity block */}
        <Card className="p-6">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-forest-700 text-2xl font-extrabold text-cream">
              {(profile.full_name || profile.role).charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-extrabold text-forest-950">
                {profile.full_name || 'BERKAT user'}
              </h1>
              <p className="text-sm text-forest-600">{profile.email ?? ''}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge tone="green">{profile.role}</Badge>
                <span className="text-xs text-forest-400">
                  Member since {new Date(profile.created_at).toLocaleDateString('en-MY')}
                </span>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              🖨️ Print
            </Button>
          </div>
          {profile.role !== 'admin' && !profile.role_selected && (
            <div className="mt-4">
              <Alert tone="info">
                You haven't chosen how to use BERKAT yet — pick Buyer or Seller
                below.
              </Alert>
            </div>
          )}
        </Card>

        {/* Role selection cards (until the user has chosen) */}
        {profile.role !== 'admin' && !profile.role_selected && (
          <RoleSelectionCards />
        )}

        {profile.role === 'customer' && <CustomerProfileSection />}
        {profile.role === 'vendor' && <VendorProfileSection />}
        {profile.role === 'admin' && <AdminProfileSection />}
      </div>
    </AppLayout>
  )
}

/** Buyer/Seller choice cards — save the role persistently, then navigate. */
function RoleSelectionCards() {
  const { setRole } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState<'customer' | 'vendor' | null>(null)
  const [error, setError] = useState('')

  async function choose(role: 'customer' | 'vendor') {
    setError('')
    setSaving(role)
    try {
      await setRole(role)
      navigate(role === 'vendor' ? '/vendor' : '/app', { replace: true })
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not save your choice. Please try again.',
      )
      setSaving(null)
    }
  }

  return (
    <>
      {error && (
        <div className="mt-5">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Card className="flex flex-col p-6 text-left transition hover:shadow-card-hover">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-fresh-100 text-2xl">
            🛍️
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-forest-950">
            I want to buy food
          </h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-forest-700">
            Discover affordable surplus food from local businesses and help
            reduce food waste.
          </p>
          <Button
            className="mt-5 w-full"
            onClick={() => void choose('customer')}
            disabled={saving !== null}
          >
            {saving === 'customer' ? 'Saving…' : 'Continue as Buyer'}
          </Button>
        </Card>
        <Card className="flex flex-col p-6 text-left transition hover:shadow-card-hover">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-soft/20 text-2xl">
            🏪
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-forest-950">
            I want to sell surplus food
          </h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-forest-700">
            List your surplus food, reach customers, and reduce food waste
            while earning money.
          </p>
          <Button
            variant="secondary"
            className="mt-5 w-full"
            onClick={() => void choose('vendor')}
            disabled={saving !== null}
          >
            {saving === 'vendor' ? 'Saving…' : 'Continue as Seller'}
          </Button>
        </Card>
      </div>
    </>
  )
}

/* ================= Customer sections ================= */

function CustomerProfileSection() {
  const { profile } = useAuth()
  const [orders, setOrders] = useState<ReservationDetail[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'active' | 'completed' | 'cancelled'>('active')

  useEffect(() => {
    if (!profile) return
    Promise.all([
      reservationApi.fetchCustomerReservations(profile.id),
      fetchCustomerReceipts(profile.id),
    ])
      .then(([o, r]) => {
        setOrders(o)
        setReceipts(r)
      })
      .finally(() => setLoading(false))
  }, [profile?.id])

  const filtered = useMemo(() => {
    if (tab === 'active') return orders.filter((o) => o.status === 'pending' || o.status === 'confirmed')
    if (tab === 'completed') return orders.filter((o) => o.status === 'collected')
    return orders.filter((o) => o.status === 'cancelled' || o.status === 'no_show' || o.status === 'expired')
  }, [orders, tab])

  const impact = useMemo(() => {
    const collected = orders.filter((o) => o.status === 'collected')
    return {
      portions: collected.reduce((s, o) => s + o.quantity, 0),
      orders: collected.length,
      saved: collected.reduce((s) => s, 0),
    }
  }, [orders])

  // Customer savings need listing prices; derive from receipts where possible
  const totalSaved = useMemo(
    () => receipts.reduce((s, r) => s + (r.originalPrice - r.totalPaid), 0),
    [receipts],
  )

  return (
    <>
      {/* Impact summary (real records only) */}
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Food collected (portions)" value={String(impact.portions)} />
        <StatCard label="Completed orders" value={String(impact.orders)} />
        <StatCard label="Money saved" value={formatRM(totalSaved)} />
      </div>

      {/* Orders */}
      <Card className="mt-5 p-6">
        <h2 className="font-extrabold text-forest-950">My Orders</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              ['active', 'Active'],
              ['completed', 'Completed'],
              ['cancelled', 'Cancelled'],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              onClick={() => setTab(v)}
              className={`min-h-[40px] rounded-full px-4 text-sm font-semibold transition ${
                tab === v ? 'bg-forest-700 text-cream' : 'bg-cream text-forest-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {loading ? (
          <div className="py-8"><PageLoader /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="🧾"
            text="No orders in this view yet."
            action={<Link to="/marketplace"><Button variant="outline" size="sm">Browse marketplace</Button></Link>}
          />
        ) : (
          <div className="mt-4 space-y-3">
            {filtered.map((o) => (
              <Link key={o.id} to={`/reservations/${o.id}`} className="block">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-forest-100 p-4 transition hover:shadow-card">
                  <div className="min-w-0">
                    <p className="font-bold text-forest-950">{o.listing_title}</p>
                    <p className="text-xs text-forest-500">
                      {o.quantity} × · {formatRM(o.total_price)} ·{' '}
                      {new Date(o.created_at).toLocaleDateString('en-MY')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {(o.status === 'pending' || o.status === 'confirmed') && (
                      <span className="rounded-lg bg-forest-700 px-2.5 py-1 font-mono text-sm font-bold tracking-widest text-cream">
                        {o.pickup_code}
                      </span>
                    )}
                    <Badge tone={o.status === 'collected' ? 'green' : o.status === 'cancelled' ? 'red' : 'orange'}>
                      {o.status}
                    </Badge>
                    <Badge tone={o.payment_status === 'paid' ? 'green' : 'orange'}>
                      {o.payment_status}
                    </Badge>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Receipts */}
      <Card className="mt-5 p-6">
        <h2 className="font-extrabold text-forest-950">My Receipts</h2>
        <p className="mt-1 text-xs text-forest-500">
          Generated from real collected & paid orders only.
        </p>
        {loading ? (
          <div className="py-8"><PageLoader /></div>
        ) : receipts.length === 0 ? (
          <EmptyState icon="🧾" text="Receipts appear after your first collected and paid order." />
        ) : (
          <div className="mt-4 space-y-3">
            {receipts.map((r) => (
              <details key={r.reservationId} className="rounded-xl border border-forest-100 p-4">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-forest-950">{r.listingTitle}</p>
                    <p className="text-xs text-forest-500">
                      {r.receiptNumber} · {r.businessName} ·{' '}
                      {new Date(r.collectedAt).toLocaleDateString('en-MY')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-forest-700">{formatRM(r.totalPaid)}</span>
                    <Badge tone="green">View Receipt</Badge>
                  </div>
                </summary>
                <div className="mt-4 rounded-xl bg-forest-700 p-5 text-cream">
                  <p className="text-center font-display text-lg font-extrabold tracking-wide">
                    BERKAT
                  </p>
                  <p className="text-center text-xs text-cream/70">
                    Good food. Better prices. Less waste.
                  </p>
                  <div className="mt-4 space-y-1.5 text-sm">
                    <Row label="Receipt no." value={r.receiptNumber} />
                    <Row label="Customer" value={r.customerName} />
                    <Row label="Vendor" value={r.businessName} />
                    <Row label="Item" value={r.listingTitle} />
                    <Row label="Quantity" value={String(r.quantity)} />
                    <Row label="Original price" value={formatRM(r.originalPrice)} />
                    <Row label="Discount" value={formatRM(r.originalPrice - r.totalPaid)} />
                    <Row label="Total paid" value={formatRM(r.totalPaid)} />
                    <Row label="Payment method" value={r.paymentMethod === 'duitnow' ? 'DuitNow' : 'Cash'} />
                    <Row label="Payment status" value="Paid" />
                    <Row label="Date" value={new Date(r.collectedAt).toLocaleString('en-MY')} />
                  </div>
                  <p className="mt-4 text-center text-xs text-cream/60">
                    Print this page for a hard copy of your receipt.
                  </p>
                </div>
              </details>
            ))}
          </div>
        )}
      </Card>
    </>
  )
}

/* ================= Vendor sections ================= */

function VendorProfileSection() {
  const { profile } = useAuth()
  const [vendor, setVendor] = useState<import('../../lib/types').Vendor | null>(null)
  const [listings, setListings] = useState<import('../../lib/types').Listing[]>([])
  const [reservations, setReservations] = useState<ReservationDetail[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    api.fetchOwnVendor(profile.id).then((v) => {
      setVendor(v)
      if (v) {
        Promise.all([
          api.fetchVendorListings(v.id),
          reservationApi.fetchVendorReservations(v.id),
        ]).then(([ls, rs]) => {
          setListings(ls)
          setReservations(rs)
        }).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })
  }, [profile?.id])

  const revenue = useMemo(() => {
    const collected = reservations.filter((r) => r.status === 'collected' && r.payment_status === 'paid')
    return Math.round(collected.reduce((s, r) => s + Number(r.total_price), 0) * 100) / 100
  }, [reservations])

  if (loading) return <PageLoader />

  return (
    <>
      {/* Business profile */}
      <Card className="mt-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-extrabold text-forest-950">My Business Profile</h2>
          <Link to="/vendor/profile">
            <Button variant="outline" size="sm">Edit business profile</Button>
          </Link>
        </div>
        {!vendor ? (
          <EmptyState
            icon="🏪"
            text="No business profile yet."
            action={<Link to="/vendor/profile"><Button size="sm">Create business profile</Button></Link>}
          />
        ) : (
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <Info label="Business name" value={vendor.business_name} />
            <Info label="Category" value={vendor.category.replace('_', ' ')} />
            <Info label="Location" value={`${vendor.city}, ${vendor.state}`} />
            <Info label="Contact" value={profile?.email ?? '—'} />
            <Info label="Description" value={vendor.description ?? '—'} />
            <div>
              <p className="text-xs font-semibold text-forest-500">Approval status</p>
              <div className="mt-1">
                <Badge tone={vendor.status === 'approved' ? 'green' : vendor.status === 'pending' ? 'orange' : 'red'}>
                  {vendor.status}
                </Badge>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Sales summary (real records) */}
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Collected orders" value={String(reservations.filter((r) => r.status === 'collected').length)} />
        <StatCard label="Revenue (collected & paid)" value={formatRM(revenue)} />
        <StatCard
          label="Food rescued (portions)"
          value={String(reservations.filter((r) => r.status === 'collected').reduce((s, r) => s + r.quantity, 0))}
        />
      </div>

      {/* Listings */}
      <Card className="mt-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-extrabold text-forest-950">My Listings</h2>
          <Link to="/vendor/listings">
            <Button variant="outline" size="sm">Manage listings</Button>
          </Link>
        </div>
        {listings.length === 0 ? (
          <EmptyState icon="📦" text="No listings yet." />
        ) : (
          <div className="mt-4 space-y-2">
            {listings.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-forest-100 p-3">
                <div className="min-w-0">
                  <p className="font-bold text-forest-950">{l.title}</p>
                  <p className="text-xs text-forest-500">
                    {formatRM(l.discounted_price)} · {l.quantity_available}/{l.quantity_total} left
                  </p>
                </div>
                <Badge tone={l.status === 'active' ? 'green' : l.status === 'paused' ? 'orange' : 'neutral'}>
                  {l.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Reservations */}
      <Card className="mt-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-extrabold text-forest-950">My Reservations</h2>
          <Link to="/vendor/reservations">
            <Button variant="outline" size="sm">Manage reservations</Button>
          </Link>
        </div>
        {reservations.length === 0 ? (
          <EmptyState icon="🎟️" text="No reservations yet." />
        ) : (
          <div className="mt-4 space-y-2">
            {reservations.slice(0, 5).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-forest-100 p-3">
                <div className="min-w-0">
                  <p className="font-bold text-forest-950">{r.listing_title}</p>
                  <p className="text-xs text-forest-500">
                    {r.customer_name} · {r.quantity} × · {formatRM(r.total_price)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-forest-700 px-2 py-0.5 font-mono text-xs font-bold tracking-widest text-cream">
                    {r.pickup_code}
                  </span>
                  <Badge tone={r.status === 'collected' ? 'green' : r.status === 'cancelled' ? 'red' : 'orange'}>
                    {r.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  )
}

/* ================= Admin section ================= */

function AdminProfileSection() {
  const { profile } = useAuth()
  return (
    <Card className="mt-5 p-6">
      <h2 className="font-extrabold text-forest-950">Admin Account</h2>
      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <Info label="Admin name" value={profile?.full_name ?? '—'} />
        <Info label="Email" value={profile?.email ?? '—'} />
        <Info label="Role" value="Admin (database-assigned)" />
        <Info label="Member since" value={profile ? new Date(profile.created_at).toLocaleDateString('en-MY') : '—'} />
      </div>
      <div className="mt-4">
        <Link to="/admin">
          <Button>Open Admin Dashboard</Button>
        </Link>
      </div>
    </Card>
  )
}

/* ================= Shared bits ================= */

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-forest-600">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-forest-700">{value}</p>
    </Card>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-forest-500">{label}</p>
      <p className="mt-0.5 font-semibold capitalize text-forest-950">{value}</p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-cream/70">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  )
}

function EmptyState({
  icon,
  text,
  action,
}: {
  icon: string
  text: string
  action?: React.ReactNode
}) {
  return (
    <div className="py-8 text-center">
      <div className="text-3xl">{icon}</div>
      <p className="mt-2 text-sm text-forest-600">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
