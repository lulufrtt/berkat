import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Alert } from '../../components/ui/Alert'
import { PageLoader } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import { reservationApi } from '../../lib/dataLayer'
import { formatRM, formatPickupWindow } from '../../lib/utils'
import type { ReservationDetail } from '../../lib/types'

const STATUS_TONES: Record<string, 'green' | 'orange' | 'neutral' | 'red'> = {
  pending: 'orange',
  confirmed: 'green',
  collected: 'green',
  cancelled: 'red',
  no_show: 'red',
  expired: 'neutral',
}

export function ReservationPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const justCreated = Boolean((location.state as { justCreated?: boolean } | null)?.justCreated)
  const { profile, demoMode } = useAuth()
  const [res, setRes] = useState<ReservationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    if (!profile) return
    try {
      const rows = await reservationApi.fetchCustomerReservations(profile.id)
      const found = rows.find((r) => r.id === id) ?? null
      if (!found) setError('Reservation not found or not accessible.')
      setRes(found)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load reservation')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, profile?.id])

  async function handleCancel() {
    if (!res || !profile) return
    setBusy(true)
    setError('')
    try {
      await reservationApi.cancel(res.id, profile.id)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cancellation failed')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <PageLoader />

  const cancellable = res?.status === 'pending' || res?.status === 'confirmed'

  return (
    <AppLayout>
      <Link to="/reservations" className="text-sm font-semibold text-forest-600 hover:underline">
        ← My reservations
      </Link>

      {justCreated && res && (
        <Alert tone="success">
          🎉 Reservation confirmed! Show the pickup code below when collecting. Pay{' '}
          {demoMode ? '(demo) ' : ''}by cash or DuitNow at pickup.
        </Alert>
      )}
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}

      {res && (
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-forest-950">{res.listing_title}</h1>
                <p className="mt-1 text-sm text-forest-600">
                  Reserved {new Date(res.created_at).toLocaleString('en-MY')}
                </p>
              </div>
              <Badge tone={STATUS_TONES[res.status] ?? 'neutral'}>{res.status}</Badge>
            </div>

            {/* Pickup code — large and readable on mobile */}
            <div className="mt-5 rounded-2xl bg-forest-700 p-6 text-center text-cream">
              <p className="text-xs font-semibold uppercase tracking-widest text-cream/70">
                Your pickup code
              </p>
              <p
                className={`mt-2 font-display font-extrabold tracking-[0.3em] ${
                  res.isDemo ? 'text-2xl' : 'text-4xl sm:text-5xl'
                }`}
                data-testid="pickup-code"
              >
                {res.pickup_code}
              </p>
              {res.isDemo && (
                <p className="mt-2 text-xs text-amber-soft">
                  Demo reservation — not real food
                </p>
              )}
            </div>

            <dl className="mt-5 space-y-2 text-sm">
              <Row label="Quantity" value={`${res.quantity}`} />
              <Row label="Total to pay at pickup" value={formatRM(res.total_price)} />
              <Row
                label="Payment"
                value={
                  res.payment_status === 'paid'
                    ? `Paid (${res.payment_method === 'duitnow' ? 'DuitNow' : 'Cash'})`
                    : 'Pay at pickup — cash or DuitNow'
                }
              />
              <Row
                label="Collection window"
                value={
                  res.pickup_start
                    ? formatPickupWindow(res.pickup_start, res.pickup_end)
                    : 'See listing'
                }
              />
              {res.collected_at && (
                <Row
                  label="Collected"
                  value={new Date(res.collected_at).toLocaleString('en-MY')}
                />
              )}
              {res.cancelled_at && (
                <Row
                  label="Cancelled"
                  value={new Date(res.cancelled_at).toLocaleString('en-MY')}
                />
              )}
            </dl>

            <div className="mt-5 rounded-xl bg-cream p-4 text-sm text-forest-700">
              <p className="font-bold">Collection instructions</p>
              <ol className="mt-2 list-inside list-decimal space-y-1 text-forest-700">
                <li>Bring your pickup code (shown above) to the vendor address.</li>
                <li>Show the code to the vendor — they will verify it in their dashboard.</li>
                <li>Pay by cash or DuitNow when collecting. The vendor confirms payment in the app.</li>
                <li>Collect within the window; uncollected reservations may be marked as no-show.</li>
              </ol>
            </div>

            {cancellable && (
              <div className="mt-5 flex items-center justify-between gap-3">
                <p className="text-xs text-forest-500">
                  Can no longer make it? Cancelling returns the food to other customers.
                </p>
                <Button variant="danger" onClick={() => void handleCancel()} disabled={busy}>
                  {busy ? 'Cancelling…' : 'Cancel reservation'}
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}
    </AppLayout>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-forest-600">{label}</dt>
      <dd className="text-right font-semibold text-forest-950">{value}</dd>
    </div>
  )
}
