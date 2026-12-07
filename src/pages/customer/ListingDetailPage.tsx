import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Navbar, Footer } from '../../components/layout/Navbar'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { Alert } from '../../components/ui/Alert'
import { PageLoader, Spinner } from '../../components/ui/Spinner'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { api, reservationApi, discountPercent, type VendorWithListing } from '../../lib/dataLayer'
import { formatRM, formatPickupWindow } from '../../lib/utils'

export function ListingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [pair, setPair] = useState<VendorWithListing | null>(null)
  const [loading, setLoading] = useState(true)
  const { session } = useAuth()

  useEffect(() => {
    api
      .fetchListing(id ?? '')
      .then(setPair)
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <PageLoader />
  if (!pair) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="container-page py-16 text-center">
          <h1 className="text-2xl font-extrabold">Listing not available</h1>
          <p className="mt-2 text-forest-600">
            It may have sold out, expired, or the link is incorrect.
          </p>
          <Link
            to="/marketplace"
            className="mt-6 inline-block rounded-xl bg-forest-700 px-6 py-3 font-semibold text-cream hover:bg-forest-800"
          >
            Back to marketplace
          </Link>
        </main>
        <Footer />
      </div>
    )
  }

  const { listing, vendor } = pair
  const pct = discountPercent(listing)
  const soldOut = listing.quantity_available === 0

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="container-page py-8">
        <Link to="/marketplace" className="text-sm font-semibold text-forest-600 hover:underline">
          ← Back to marketplace
        </Link>

        <div className="mt-4 grid gap-6 lg:grid-cols-3">
          {/* Main column */}
          <div className="lg:col-span-2">
            <Card className="overflow-hidden">
              <div className="relative h-64 bg-forest-100 sm:h-80">
                {listing.photo_urls[0] ? (
                  <img src={listing.photo_urls[0]} alt={listing.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-6xl">🥘</div>
                )}
                <span className="absolute left-4 top-4 rounded-full bg-amber-soft px-3 py-1.5 text-sm font-bold text-forest-950">
                  Save {pct}%
                </span>
                {listing.isDemo && (
                  <span className="absolute right-4 top-4 rounded-full bg-forest-950/70 px-3 py-1.5 text-xs font-semibold text-cream">
                    Demo data
                  </span>
                )}
              </div>
              <div className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-extrabold text-forest-950">{listing.title}</h1>
                    <p className="mt-1 text-sm capitalize text-forest-500">
                      {listing.food_category.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-extrabold text-forest-700">
                      {formatRM(listing.discounted_price)}
                    </div>
                    <div className="text-sm text-forest-400 line-through">
                      {formatRM(listing.original_price)}
                    </div>
                  </div>
                </div>

                {listing.description && (
                  <p className="mt-4 leading-relaxed text-forest-800">{listing.description}</p>
                )}

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <InfoBlock icon="⏰" title="Collection window" body={formatPickupWindow(listing.pickup_start, listing.pickup_end)} />
                  <InfoBlock
                    icon="📦"
                    title="Availability"
                    body={soldOut ? 'Sold out' : `${listing.quantity_available} of ${listing.quantity_total} portions left`}
                  />
                  {listing.allergens && (
                    <InfoBlock icon="⚠️" title="Allergens" body={listing.allergens} />
                  )}
                  {listing.preparation_details && (
                    <InfoBlock icon="👨‍🍳" title="Preparation" body={listing.preparation_details} />
                  )}
                  {listing.storage_instructions && (
                    <InfoBlock icon="🧊" title="Storage" body={listing.storage_instructions} />
                  )}
                </div>

                <div className="mt-6">
                  {soldOut ? (
                    <Alert tone="warning">This listing is fully reserved.</Alert>
                  ) : session ? (
                    <ReservePanel pair={pair} />
                  ) : (
                    <Alert tone="info">
                      <Link to="/login" className="font-semibold underline">
                        Log in
                      </Link>{' '}
                      or{' '}
                      <Link to="/register" className="font-semibold underline">
                        create an account
                      </Link>{' '}
                      to reserve this food. You'll get a pickup code and pay by cash
                      or DuitNow on collection.
                    </Alert>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Vendor sidebar */}
          <div>
            <Card className="p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-forest-500">
                Sold by
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-700 text-xl text-cream">
                  {vendor.business_name.charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-forest-950">{vendor.business_name}</p>
                  <Badge tone={vendor.status === 'approved' ? 'green' : 'orange'}>
                    {vendor.status === 'approved' ? 'Verified business' : 'Pending review'}
                  </Badge>
                </div>
              </div>
              {vendor.description && (
                <p className="mt-3 text-sm text-forest-700">{vendor.description}</p>
              )}
              <div className="mt-4 border-t border-forest-100 pt-4 text-sm text-forest-700">
                <p className="font-semibold">Address</p>
                <p className="mt-1">
                  {vendor.address_line1}
                  {vendor.address_line2 ? `, ${vendor.address_line2}` : ''}
                </p>
                <p>
                  {vendor.postcode} {vendor.city}, {vendor.state}
                </p>
              </div>
              <p className="mt-4 rounded-xl bg-fresh-50 p-3 text-xs text-fresh-700">
                🌱 Reserving this item saves good food from going to waste. Only food
                actually collected is counted in BERKAT's verified impact.
              </p>
            </Card>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}

function InfoBlock({ icon, title, body }: { icon: string; title: string; body: string }) {
  return (
    <div className="rounded-xl bg-cream p-4">
      <p className="text-sm font-bold text-forest-950">
        {icon} {title}
      </p>
      <p className="mt-1 text-sm text-forest-700">{body}</p>
    </div>
  )
}

/** Quantity picker + total preview + confirm. Calls the reservation RPC. */
function ReservePanel({ pair }: { pair: VendorWithListing }) {
  const { listing } = pair
  const { profile, demoMode } = useAuth()
  const navigate = useNavigate()
  const [qty, setQty] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const max = listing.quantity_available
  const total = listing.discounted_price * qty
  const savings = (listing.original_price - listing.discounted_price) * qty

  async function handleReserve(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await reservationApi.create(listing.id, qty, profile!.id)
      navigate('/reservations/' + res.id, { state: { justCreated: true } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reservation failed')
      setBusy(false)
    }
  }

  return (
    <Card className="border-l-4 border-forest-700 p-5">
      <h2 className="font-bold text-forest-950">Reserve this food</h2>
      <p className="mt-1 text-sm text-forest-600">
        Pay {demoMode && '(demo) '}by cash or DuitNow when you collect. You'll
        receive a pickup code after confirming.
      </p>
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <form onSubmit={handleReserve} className="mt-4 space-y-4">
        <div>
          <p className="mb-1.5 text-sm font-semibold text-forest-800">Quantity</p>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
            >
              −
            </Button>
            <span className="w-10 text-center text-lg font-extrabold">{qty}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQty((q) => Math.min(max, q + 1))}
              disabled={qty >= max}
            >
              +
            </Button>
            <span className="text-xs text-forest-500">{max} available</span>
          </div>
        </div>
        <div className="rounded-xl bg-cream p-4 text-sm">
          <div className="flex justify-between text-forest-600">
            <span>
              {formatRM(listing.discounted_price)} × {qty}
            </span>
            <span>{formatRM(total)}</span>
          </div>
          <div className="mt-1 flex justify-between font-bold text-forest-950">
            <span>Total to pay at pickup</span>
            <span>{formatRM(total)}</span>
          </div>
          <div className="mt-1 flex justify-between text-xs font-semibold text-fresh-700">
            <span>You save</span>
            <span>{formatRM(savings)}</span>
          </div>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? (
            <span className="flex items-center gap-2">
              <Spinner className="border-cream/40 border-t-cream" /> Reserving…
            </span>
          ) : (
            'Confirm reservation'
          )}
        </Button>
        <p className="text-xs text-forest-500">
          Collection window: {formatPickupWindow(listing.pickup_start, listing.pickup_end)}
        </p>
      </form>
    </Card>
  )
}
