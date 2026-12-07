import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Alert } from '../../components/ui/Alert'
import { PageLoader } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import { useOwnVendor } from '../../hooks/useOwnVendor'
import { api, discountPercent } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { Listing } from '../../lib/types'

export function VendorListingsPage() {
  const { profile } = useAuth()
  const { vendor, loading: vLoading } = useOwnVendor(profile?.id)
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!vendor) return
    setLoading(true)
    api
      .fetchVendorListings(vendor.id)
      .then(setListings)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [vendor])

  if (vLoading) return <PageLoader />

  if (!vendor) {
    return (
      <AppLayout>
        <h1 className="text-2xl font-extrabold">Your listings</h1>
        <Card className="mt-4 p-6">
          <p className="text-forest-700">
            You need a business profile before creating listings.
          </p>
          <Link to="/vendor/profile" className="mt-3 inline-block">
            <Button>Set up business profile</Button>
          </Link>
        </Card>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-forest-950">Your listings</h1>
          <p className="mt-1 text-sm text-forest-600">
            {vendor.status === 'approved'
              ? 'Create and manage your surplus food listings.'
              : 'Listings go live once your business is verified.'}
          </p>
        </div>
        {vendor.status === 'approved' && (
          <Link to="/vendor/listings/new">
            <Button>+ New listing</Button>
          </Link>
        )}
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : listings.length === 0 ? (
        <Card className="mt-6 p-10 text-center">
          <div className="text-4xl">📦</div>
          <h2 className="mt-3 font-bold">No listings yet</h2>
          <p className="mt-1 text-sm text-forest-600">
            Create your first surplus listing to start recovering revenue.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {listings.map((l) => (
            <Card key={l.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-forest-100 text-2xl">
                {l.photo_urls[0] ? (
                  <img src={l.photo_urls[0]} alt="" className="h-full w-full object-cover" />
                ) : (
                  '🥘'
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-forest-950">{l.title}</p>
                <p className="mt-0.5 text-xs text-forest-500">
                  {formatRM(l.discounted_price)}{' '}
                  <span className="line-through">{formatRM(l.original_price)}</span> ·{' '}
                  {discountPercent(l)}% off · {l.quantity_available}/{l.quantity_total} left
                </p>
                <p className="mt-0.5 text-xs text-forest-500">
                  Pickup until{' '}
                  {new Date(l.pickup_end).toLocaleString('en-MY', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge listing={l} />
                <Link to={`/vendor/listings/${l.id}/edit`}>
                  <Button variant="outline" size="sm">
                    Edit
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppLayout>
  )
}

export function StatusBadge({ listing }: { listing: Listing }) {
  const expired = new Date(listing.pickup_end) < new Date()
  const tone =
    listing.status === 'active' && !expired
      ? 'green'
      : listing.status === 'paused'
        ? 'orange'
        : expired
          ? 'neutral'
          : 'red'
  const label = expired ? 'Expired' : listing.status
  return <Badge tone={tone}>{label}</Badge>
}
