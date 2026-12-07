import { useState } from 'react'
import { Card } from '../ui/Card'
import { Button } from '../ui/Button'
import { Alert } from '../ui/Alert'
import { Input } from '../ui/Input'
import { Spinner } from '../ui/Spinner'
import { reservationApi } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'
import type { ReservationDetail } from '../../lib/types'

/**
 * Vendor collection verification: code lookup → reservation facts →
 * explicit payment-method choice → confirm collection.
 * Payment is only recorded with the vendor's explicit confirmation.
 */
export function VerifyCollectionPanel({
  vendorId,
  onCollected,
}: {
  vendorId: string
  onCollected: () => void
}) {
  const [code, setCode] = useState('')
  const [found, setFound] = useState<ReservationDetail | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')

  async function lookup() {
    setError('')
    setFound(null)
    setDone('')
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit pickup code.')
      return
    }
    setBusy(true)
    try {
      const res = await reservationApi.lookupByCode(code, vendorId)
      if (!res) {
        setError('No awaiting-collection reservation found for this code.')
      } else {
        setFound(res)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lookup failed')
    } finally {
      setBusy(false)
    }
  }

  async function confirm(method: 'cash' | 'duitnow') {
    if (!found) return
    setBusy(true)
    setError('')
    try {
      await reservationApi.confirmCollection(found.id, vendorId, method)
      setDone(`Collection confirmed. Payment recorded: ${method === 'cash' ? 'Cash' : 'DuitNow'}.`)
      setFound(null)
      setCode('')
      onCollected()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Confirmation failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mt-4 border-l-4 border-amber-soft p-5">
      <h2 className="font-bold text-forest-950">Verify collection</h2>
      <p className="mt-1 text-sm text-forest-600">
        Enter the customer's 6-digit pickup code when they arrive.
      </p>
      {done && (
        <div className="mt-3">
          <Alert tone="success">{done}</Alert>
        </div>
      )}
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          inputMode="numeric"
          autoComplete="one-time-code"
          className="min-h-[48px] max-w-[180px] font-mono text-xl tracking-[0.25em]"
          aria-label="Pickup code"
        />
        <Button
          onClick={() => void lookup()}
          disabled={busy || code.length !== 6}
          className="min-h-[48px] flex-1 sm:flex-none"
        >
          {busy ? <Spinner className="border-cream/40 border-t-cream" /> : 'Look up'}
        </Button>
      </div>

      {found && (
        <div className="mt-4 rounded-xl bg-cream p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-forest-500">
            Reservation found
          </p>
          <p className="mt-1 font-bold text-forest-950">{found.listing_title}</p>
          <p className="text-sm text-forest-700">
            Customer: {found.customer_name} · Qty {found.quantity} ·{' '}
            {formatRM(found.total_price)} ·{' '}
            {found.payment_status === 'paid' ? 'Paid' : 'Unpaid'}
          </p>
          <p className="mt-3 text-sm font-semibold text-forest-800">
            Confirm payment received:
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button onClick={() => void confirm('cash')} disabled={busy} className="min-h-[48px]">
              💵 Cash received
            </Button>
            <Button
              variant="secondary"
              onClick={() => void confirm('duitnow')}
              disabled={busy}
              className="min-h-[48px]"
            >
              📱 DuitNow received
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setFound(null)
                setCode('')
              }}
              className="col-span-2 min-h-[44px] sm:col-span-1"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
