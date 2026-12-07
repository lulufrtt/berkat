import { useEffect, useState } from 'react'
import { Navbar, Footer } from '../../components/layout/Navbar'
import { Card } from '../../components/ui/Card'
import { Alert } from '../../components/ui/Alert'
import { PageLoader } from '../../components/ui/Spinner'
import { impactApi } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { ImpactSummary } from '../../lib/types'

/**
 * Public impact dashboard. All figures come from real records (collected
 * reservations only). Waste avoided is expressed in food portions because
 * BERKAT does not track food weight — no CO2 or kg conversions are shown.
 */
export function ImpactPage() {
  const [summary, setSummary] = useState<ImpactSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [demoMode, setDemoMode] = useState(false)

  useEffect(() => {
    impactApi
      .fetchPublicSummary()
      .then((s) => {
        setSummary(s)
        setDemoMode(!Boolean(import.meta.env.VITE_SUPABASE_URL))
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load impact'))
      .finally(() => setLoading(false))
  }, [])

  const hasData = summary && summary.collections > 0

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="container-page py-8">
        <div className="text-center">
          <span className="inline-block rounded-full bg-fresh-100 px-4 py-1.5 text-sm font-semibold text-fresh-700">
            Verified impact
          </span>
          <h1 className="mt-4 text-3xl font-extrabold text-forest-950 sm:text-4xl">
            Food rescued through BERKAT
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-forest-700">
            Every number below reflects food that was <strong>actually collected</strong> —
            reserved, picked up and confirmed by the vendor. Cancelled and
            uncollected reservations are never counted.
          </p>
        </div>

        {demoMode && (
          <div className="mx-auto mt-6 max-w-3xl">
            <Alert tone="warning">
              🧪 Demo mode: these figures come from clearly-marked fictional demo
              activity in your browser, not real BERKAT collections.
            </Alert>
          </div>
        )}
        {error && (
          <div className="mx-auto mt-6 max-w-3xl">
            <Alert>{error}</Alert>
          </div>
        )}

        {loading ? (
          <PageLoader />
        ) : !hasData ? (
          <Card className="mx-auto mt-10 max-w-2xl p-10 text-center">
            <div className="text-5xl">🌱</div>
            <h2 className="mt-4 text-xl font-bold text-forest-950">
              The story starts with the first collection
            </h2>
            <p className="mt-2 text-sm text-forest-600">
              No food has been collected through BERKAT yet. As soon as customers
              collect reserved food, verified impact numbers will appear here.
            </p>
          </Card>
        ) : (
          <>
            <div className="mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                icon="🍽️"
                value={String(summary!.portions_collected)}
                label="Food portions collected"
                tone="green"
              />
              <MetricCard
                icon="💰"
                value={formatRM(summary!.total_savings)}
                label="Customer savings"
                tone="amber"
              />
              <MetricCard
                icon="✅"
                value={String(summary!.collections)}
                label="Completed collections"
                tone="green"
              />
              <MetricCard
                icon="🏪"
                value={String(summary!.vendors_participating ?? 0)}
                label="Participating vendors"
                tone="amber"
              />
            </div>

            <Card className="mx-auto mt-8 max-w-4xl p-6">
              <h2 className="font-bold text-forest-950">How these numbers are calculated</h2>
              <ul className="mt-3 space-y-2 text-sm text-forest-700">
                <li>
                  <strong>Portions collected</strong> — total quantities on reservations
                  confirmed as collected by vendors.
                </li>
                <li>
                  <strong>Customer savings</strong> — the difference between original and
                  discounted price, multiplied by collected quantities.
                </li>
                <li>
                  <strong>Food waste avoided</strong> — reported in{' '}
                  <strong>portions</strong>. BERKAT does not yet track food weight, so we
                  deliberately avoid estimating kilograms or CO₂: those figures would be
                  guesses, not measurements.
                </li>
                <li>
                  Cancelled, expired, pending and no-show reservations are excluded from
                  every metric.
                </li>
              </ul>
            </Card>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}

function MetricCard({
  icon,
  value,
  label,
  tone,
}: {
  icon: string
  value: string
  label: string
  tone: 'green' | 'amber'
}) {
  return (
    <Card className="p-6 text-center">
      <div className="text-3xl">{icon}</div>
      <p
        className={`mt-2 text-3xl font-extrabold ${
          tone === 'green' ? 'text-forest-700' : 'text-amber-warm'
        }`}
      >
        {value}
      </p>
      <p className="mt-1 text-sm font-medium text-forest-600">{label}</p>
    </Card>
  )
}
