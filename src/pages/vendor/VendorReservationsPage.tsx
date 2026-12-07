import { useEffect, useMemo, useState } from 'react'
import { VendorShell } from '../../components/layout/VendorShell'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { PageLoader } from '../../components/ui/Spinner'
import { VerifyCollectionPanel } from '../../components/vendor/VerifyCollectionPanel'
import { useAuth } from '../../contexts/AuthContext'
import { useOwnVendor } from '../../hooks/useOwnVendor'
import { reservationApi } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { ReservationDetail } from '../../lib/types'

type Filter = 'all' | 'awaiting' | 'collected' | 'cancelled' | 'closed'

const STATUS_TONES: Record<string, 'green' | 'orange' | 'neutral' | 'red'> = {
  pending: 'orange',
  confirmed: 'green',
  collected: 'green',
  cancelled: 'red',
  no_show: 'red',
  expired: 'neutral',
}

export function VendorReservationsPage() {
  const { profile } = useAuth()
  const { vendor, loading } = useOwnVendor(profile?.id)
  const [rows, setRows] = useState<ReservationDetail[]>([])
  const [loadingRows, setLoadingRows] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  async function load() {
    if (!vendor) return
    try {
      setRows(await reservationApi.fetchVendorReservations(vendor.id))
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load reservations')
    } finally {
      setLoadingRows(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendor?.id])

  const filtered = useMemo(() => {
    const isAwaiting = (r: ReservationDetail) =>
      r.status === 'pending' || r.status === 'confirmed'
    const isClosed = (r: ReservationDetail) =>
      r.status === 'no_show' || r.status === 'expired'
    if (filter === 'awaiting') return rows.filter(isAwaiting)
    if (filter === 'collected') return rows.filter((r) => r.status === 'collected')
    if (filter === 'cancelled') return rows.filter((r) => r.status === 'cancelled')
    if (filter === 'closed') return rows.filter(isClosed)
    return rows
  }, [rows, filter])

  if (loading) return <PageLoader />

  if (!vendor) {
    return (
      <VendorShell>
        <Alert tone="warning">Set up your business profile first.</Alert>
      </VendorShell>
    )
  }

  const awaitingCount = rows.filter(
    (r) => r.status === 'pending' || r.status === 'confirmed',
  ).length

  return (
    <VendorShell>
      <h1 className="text-2xl font-extrabold text-forest-950">Reservations</h1>
      <p className="mt-1 text-sm text-forest-600">
        {awaitingCount} awaiting collection
      </p>

      {/* Collection verification */}
      <VerifyCollectionPanel
        vendorId={vendor.id}
        onCollected={() => void load()}
      />

      {/* Filters */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ['all', 'All'],
            ['awaiting', 'Pending collection'],
            ['collected', 'Collected'],
            ['cancelled', 'Cancelled'],
            ['closed', 'No-show / expired'],
          ] as [Filter, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              filter === value
                ? 'bg-forest-700 text-cream'
                : 'bg-white text-forest-700 hover:bg-forest-50 shadow-card'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {loadingRows ? (
        <PageLoader />
      ) : filtered.length === 0 ? (
        <Card className="mt-6 p-10 text-center text-sm text-forest-600">
          No reservations in this view yet.
        </Card>
      ) : (
        <div className="mt-4 space-y-3">
          {filtered.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-forest-700 px-2.5 py-1 font-mono text-sm font-bold tracking-widest text-cream">
                      {r.pickup_code}
                    </span>
                    <Badge tone={STATUS_TONES[r.status] ?? 'neutral'}>{r.status}</Badge>
                    <Badge tone={r.payment_status === 'paid' ? 'green' : 'orange'}>
                      {r.payment_status === 'paid'
                        ? `Paid · ${r.payment_method === 'duitnow' ? 'DuitNow' : 'Cash'}`
                        : 'Unpaid'}
                    </Badge>
                    {r.isDemo && <Badge tone="orange">Demo</Badge>}
                  </div>
                  <p className="mt-2 font-bold text-forest-950">{r.listing_title}</p>
                  <p className="mt-0.5 text-xs text-forest-600">
                    Customer: {r.customer_name} · Qty {r.quantity} ·{' '}
                    {formatRM(r.total_price)}
                  </p>
                  <p className="mt-0.5 text-xs text-forest-500">
                    Reserved {new Date(r.created_at).toLocaleString('en-MY')}
                    {r.pickup_start &&
                      ` · Window ${new Date(r.pickup_start).toLocaleString('en-MY', { hour: 'numeric', minute: '2-digit' })} – ${new Date(r.pickup_end).toLocaleString('en-MY', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`}
                  </p>
                  {r.collected_at && (
                    <p className="mt-0.5 text-xs text-fresh-700">
                      Collected {new Date(r.collected_at).toLocaleString('en-MY')}
                    </p>
                  )}
                  {r.cancelled_at && (
                    <p className="mt-0.5 text-xs text-red-600">
                      Cancelled {new Date(r.cancelled_at).toLocaleString('en-MY')}
                    </p>
                  )}
                </div>
                {(r.status === 'pending' || r.status === 'confirmed') &&
                  new Date(r.pickup_end) < new Date() && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        try {
                          await reservationApi.markNoShow(r.id, vendor.id)
                          await load()
                        } catch (e) {
                          setError(e instanceof Error ? e.message : 'Failed')
                        }
                      }}
                    >
                      Mark no-show
                    </Button>
                  )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </VendorShell>
  )
}
