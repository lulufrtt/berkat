import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Alert } from '../../components/ui/Alert'
import { PageLoader } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import { reservationApi } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { ReservationDetail } from '../../lib/types'

const STATUS_TONES: Record<string, 'green' | 'orange' | 'neutral' | 'red'> = {
  pending: 'orange',
  confirmed: 'green',
  collected: 'green',
  cancelled: 'red',
  no_show: 'red',
  expired: 'neutral',
}

export function ReservationHistoryPage() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<ReservationDetail[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!profile) return
    reservationApi
      .fetchCustomerReservations(profile.id)
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [profile?.id])

  return (
    <AppLayout>
      <h1 className="text-2xl font-extrabold text-forest-950">My reservations</h1>
      <p className="mt-1 text-sm text-forest-600">
        Your reserved food and pickup codes.
      </p>
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {loading ? (
        <PageLoader />
      ) : rows.length === 0 ? (
        <Card className="mt-6 p-10 text-center">
          <div className="text-4xl">🎟️</div>
          <h2 className="mt-3 font-bold">No reservations yet</h2>
          <p className="mt-1 text-sm text-forest-600">
            Browse the marketplace and rescue your first meal.
          </p>
          <Link to="/marketplace" className="mt-4 inline-block">
            <span className="inline-block rounded-xl bg-forest-700 px-5 py-2.5 font-semibold text-cream">
              Browse marketplace
            </span>
          </Link>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {rows.map((r) => (
            <Link key={r.id} to={`/reservations/${r.id}`} className="block">
              <Card className="flex flex-col gap-3 p-4 transition hover:shadow-card-hover sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-forest-950">{r.listing_title}</p>
                  <p className="mt-0.5 text-xs text-forest-500">
                    {r.quantity} × · {formatRM(r.total_price)} · reserved{' '}
                    {new Date(r.created_at).toLocaleDateString('en-MY')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {r.status === 'pending' || r.status === 'confirmed' ? (
                    <span className="rounded-lg bg-forest-700 px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-cream">
                      {r.pickup_code}
                    </span>
                  ) : null}
                  <Badge tone={STATUS_TONES[r.status] ?? 'neutral'}>{r.status}</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </AppLayout>
  )
}
