import { useEffect, useMemo, useState } from 'react'
import { AppLayout } from '../../components/layout/AppLayout'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Alert } from '../../components/ui/Alert'
import { Textarea, Label } from '../../components/ui/Input'
import { PageLoader } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import { impactApi } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { ImpactSummary, Listing, Vendor } from '../../lib/types'

type Tab = 'applications' | 'vendors' | 'listings' | 'reservations' | 'impact'

const STATUS_TONES: Record<string, 'green' | 'orange' | 'neutral' | 'red'> = {
  approved: 'green',
  pending: 'orange',
  rejected: 'red',
  suspended: 'red',
}

export function AdminDashboardPage() {
  const { demoMode } = useAuth()
  const [tab, setTab] = useState<Tab>('applications')

  return (
    <AppLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-forest-950">Admin dashboard</h1>
          <p className="mt-1 text-sm text-forest-600">
            Platform management for the BERKAT team.
          </p>
        </div>
        {demoMode && <Badge tone="orange">🧪 Demo simulation — not real approvals</Badge>}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {(
          [
            ['applications', 'Applications'],
            ['vendors', 'All vendors'],
            ['listings', 'Listings'],
            ['reservations', 'Reservations'],
            ['impact', 'Impact'],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === value
                ? 'bg-forest-700 text-cream'
                : 'bg-white text-forest-700 shadow-card hover:bg-forest-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'applications' && <ApplicationsTab />}
        {tab === 'vendors' && <VendorsTab />}
        {tab === 'listings' && <ListingsTab />}
        {tab === 'reservations' && <ReservationsTab />}
        {tab === 'impact' && <AdminImpactTab />}
      </div>
    </AppLayout>
  )
}

/* ---------------- Applications ---------------- */

function ApplicationsTab() {
  const { demoMode } = useAuth()
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState<Vendor | null>(null)
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    try {
      const all = await impactApi.fetchAllVendors()
      setVendors(all.filter((v) => v.status === 'pending'))
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load applications')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])

  async function act(v: Vendor, status: 'approved' | 'rejected') {
    setBusyId(v.id)
    setError('')
    setNotice('')
    try {
      await impactApi.setVendorStatus(v.id, status, status === 'rejected' ? reason : undefined)
      setNotice(
        status === 'approved'
          ? `${v.business_name} approved — listings can now go live.` +
              (demoMode ? ' (Demo simulation)' : '')
          : `${v.business_name} rejected. (Demo simulation)`,
      )
      setRejecting(null)
      setReason('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-4">
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}
      {vendors.length === 0 ? (
        <Card className="p-10 text-center text-sm text-forest-600">
          No pending applications — all vendor applications have been reviewed.
        </Card>
      ) : (
        vendors.map((v) => (
          <Card key={v.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-forest-950">{v.business_name}</h3>
                <p className="mt-0.5 text-xs capitalize text-forest-500">
                  {v.category.replace('_', ' ')} · {v.city}, {v.state} · applied{' '}
                  {new Date(v.created_at).toLocaleDateString('en-MY')}
                </p>
                {v.description && (
                  <p className="mt-2 max-w-xl text-sm text-forest-700">{v.description}</p>
                )}
                <p className="mt-2 text-xs text-forest-500">
                  Owner: {v.owner_name ?? '—'} · {v.owner_email ?? '—'} ·{' '}
                  {v.address_line1}, {v.postcode} {v.city}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => void act(v, 'approved')}
                  disabled={busyId === v.id}
                >
                  ✅ Approve
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setRejecting(v)}
                  disabled={busyId === v.id}
                >
                  ✕ Reject
                </Button>
              </div>
            </div>
            {rejecting?.id === v.id && (
              <div className="mt-4 rounded-xl bg-cream p-4">
                <Label htmlFor={`reason-${v.id}`}>Rejection reason (required)</Label>
                <Textarea
                  id={`reason-${v.id}`}
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Business address could not be verified"
                />
                <div className="mt-3 flex gap-2">
                  <Button variant="danger" size="sm" onClick={() => void act(v, 'rejected')}>
                    Confirm rejection
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setRejecting(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </Card>
        ))
      )}
    </div>
  )
}

/* ---------------- All vendors ---------------- */

function VendorsTab() {
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    try {
      setVendors(await impactApi.fetchAllVendors())
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load vendors')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])

  async function act(v: Vendor, status: 'suspended' | 'approved') {
    setBusyId(v.id)
    setError('')
    try {
      await impactApi.setVendorStatus(v.id, status)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-3">
      {error && <Alert>{error}</Alert>}
      {vendors.map((v) => (
        <Card key={v.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-bold text-forest-950">{v.business_name}</p>
              <Badge tone={STATUS_TONES[v.status] ?? 'neutral'}>{v.status}</Badge>
              {v.isDemo && <Badge tone="orange">Demo</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-forest-500">
              {v.owner_name ?? '—'} · {v.city}, {v.state}
              {v.rejection_reason ? ` · reason: ${v.rejection_reason}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {v.status === 'approved' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => void act(v, 'suspended')}
                disabled={busyId === v.id}
              >
                ⏸ Suspend
              </Button>
            )}
            {v.status === 'suspended' && (
              <Button
                size="sm"
                onClick={() => void act(v, 'approved')}
                disabled={busyId === v.id}
              >
                ▶ Reactivate
              </Button>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}

/* ---------------- Listings ---------------- */

function ListingsTab() {
  const [rows, setRows] = useState<(Listing & { business_name?: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    impactApi
      .fetchAllListings()
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <PageLoader />
  if (error) return <Alert>{error}</Alert>

  return (
    <div className="space-y-3">
      {rows.map((l) => (
        <Card key={l.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-bold text-forest-950">{l.title}</p>
              <Badge tone="neutral">{l.status}</Badge>
              {l.isDemo && <Badge tone="orange">Demo</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-forest-500">
              {l.business_name} · {formatRM(l.discounted_price)} ·{' '}
              {l.quantity_available}/{l.quantity_total} left
            </p>
          </div>
        </Card>
      ))}
    </div>
  )
}

/* ---------------- Reservations ---------------- */

function ReservationsTab() {
  const [loading, setLoading] = useState(true)
  // Individual reservation rows contain customer personal data and stay
  // vendor/customer-scoped by RLS; admins see platform-wide aggregates here.
  const [listings, setListings] = useState<(Listing & { business_name?: string })[]>([])
  const [summary, setSummary] = useState<ImpactSummary | null>(null)

  useEffect(() => {
    Promise.all([impactApi.fetchAllListings(), impactApi.fetchPublicSummary()])
      .then(([ls, s]) => {
        setListings(ls)
        setSummary(s)
      })
      .catch(() => undefined)
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <PageLoader />

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h3 className="font-bold text-forest-950">Platform reservation activity</h3>
        {summary && summary.collections > 0 ? (
          <p className="mt-2 text-sm text-forest-700">
            {summary.collections} completed collections ·{' '}
            {summary.portions_collected} portions collected ·{' '}
            {formatRM(summary.total_savings)} in customer savings.
          </p>
        ) : (
          <p className="mt-2 text-sm text-forest-600">No collections recorded yet.</p>
        )}
        <p className="mt-2 text-xs text-forest-500">
          Individual reservation rows contain customer personal data and stay
          visible only to the customer and the vendor concerned (enforced by RLS).
        </p>
      </Card>
      <Card className="p-5">
        <h3 className="font-bold text-forest-950">Listings overview</h3>
        <p className="mt-2 text-sm text-forest-700">
          {listings.length} listings on the platform.
        </p>
      </Card>
    </div>
  )
}

/* ---------------- Impact ---------------- */

function AdminImpactTab() {
  const [summary, setSummary] = useState<ImpactSummary | null>(null)
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([impactApi.fetchPublicSummary(), impactApi.fetchAllVendors()])
      .then(([s, v]) => {
        setSummary(s)
        setVendors(v)
      })
      .finally(() => setLoading(false))
  }, [])

  const approved = useMemo(() => vendors.filter((v) => v.status === 'approved').length, [vendors])

  if (loading) return <PageLoader />
  if (!summary || summary.collections === 0) {
    return (
      <Card className="p-10 text-center text-sm text-forest-600">
        No verified impact data yet — metrics appear after the first collection.
      </Card>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card className="p-5">
        <p className="text-sm font-semibold text-forest-600">Portions collected</p>
        <p className="mt-1 text-3xl font-extrabold text-forest-700">
          {summary.portions_collected}
        </p>
      </Card>
      <Card className="p-5">
        <p className="text-sm font-semibold text-forest-600">Customer savings</p>
        <p className="mt-1 text-3xl font-extrabold text-forest-700">
          {formatRM(summary.total_savings)}
        </p>
      </Card>
      <Card className="p-5">
        <p className="text-sm font-semibold text-forest-600">Collections</p>
        <p className="mt-1 text-3xl font-extrabold text-forest-700">{summary.collections}</p>
      </Card>
      <Card className="p-5">
        <p className="text-sm font-semibold text-forest-600">Approved vendors</p>
        <p className="mt-1 text-3xl font-extrabold text-forest-700">{approved}</p>
      </Card>
    </div>
  )
}
