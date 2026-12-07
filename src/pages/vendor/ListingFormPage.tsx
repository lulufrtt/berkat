import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input, Select, Textarea, Label } from '../../components/ui/Input'
import { Alert } from '../../components/ui/Alert'
import { PageLoader, Spinner } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import { useOwnVendor } from '../../hooks/useOwnVendor'
import { api } from '../../lib/dataLayer'
import { recommendPrice, hoursUntil, type SmartPricingSuggestion } from '../../lib/smartPricing'
import { formatRM } from '../../lib/utils'
import { FOOD_CATEGORIES, type FoodCategory, type Listing } from '../../lib/types'

/** Create and edit listings, including photo upload and pause/close actions. */
export function ListingFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { vendor, loading: vLoading } = useOwnVendor(profile?.id)
  const [existing, setExisting] = useState<Listing | null>(null)
  const [loading, setLoading] = useState(mode === 'edit')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Form state
  const [title, setTitle] = useState('')
  const [foodCategory, setFoodCategory] = useState<FoodCategory>('prepared_meals')
  const [description, setDescription] = useState('')
  const [photoUrls, setPhotoUrls] = useState<string[]>([])
  const [originalPrice, setOriginalPrice] = useState('')
  const [discountedPrice, setDiscountedPrice] = useState('')
  const [quantityTotal, setQuantityTotal] = useState('')
  const [allergens, setAllergens] = useState('')
  const [prepDetails, setPrepDetails] = useState('')
  const [storage, setStorage] = useState('')
  const [pickupStart, setPickupStart] = useState('')
  const [pickupEnd, setPickupEnd] = useState('')
  const [uploading, setUploading] = useState(false)
  const [urgency, setUrgency] = useState<'normal' | 'high' | 'critical'>('normal')
  const [suggestion, setSuggestion] = useState<SmartPricingSuggestion | null>(null)

  useEffect(() => {
    if (!vendor) return
    if (mode === 'edit' && id) {
      api
        .fetchVendorListings(vendor.id)
        .then((rows) => {
          const found = rows.find((l) => l.id === id) ?? null
          setExisting(found)
          if (found) {
            setTitle(found.title)
            setFoodCategory(found.food_category)
            setDescription(found.description ?? '')
            setPhotoUrls(found.photo_urls)
            setOriginalPrice(String(found.original_price))
            setDiscountedPrice(String(found.discounted_price))
            setQuantityTotal(String(found.quantity_total))
            setAllergens(found.allergens ?? '')
            setPrepDetails(found.preparation_details ?? '')
            setStorage(found.storage_instructions ?? '')
            setPickupStart(toLocalInput(found.pickup_start))
            setPickupEnd(toLocalInput(found.pickup_end))
          }
        })
        .finally(() => setLoading(false))
    }
  }, [vendor, mode, id])

  if (vLoading || loading) return <PageLoader />

  if (!vendor) {
    return (
      <AppLayout>
        <Alert tone="warning">Set up your business profile first.</Alert>
        <Link to="/vendor/profile" className="mt-3 inline-block">
          <Button>Set up business profile</Button>
        </Link>
      </AppLayout>
    )
  }
  if (mode === 'edit' && !existing) {
    return (
      <AppLayout>
        <Alert>Listing not found.</Alert>
      </AppLayout>
    )
  }

  async function handlePhoto(file: File) {
    setError('')
    setUploading(true)
    try {
      const url = await api.uploadPhoto(file, 'listing-photos', vendor!.id)
      setPhotoUrls((prev) => [...prev, url])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const orig = Number(originalPrice)
    const disc = Number(discountedPrice)
    const qty = Number(quantityTotal)
    if (!title.trim() || !orig || !disc || !qty || !pickupStart || !pickupEnd) {
      setError('Please fill in all required fields.')
      return
    }
    if (disc >= orig) {
      setError('Discounted price must be lower than the original price.')
      return
    }
    if (new Date(pickupEnd) <= new Date(pickupStart)) {
      setError('Collection deadline must be after the collection start.')
      return
    }
    setBusy(true)
    try {
      const payload = {
        title: title.trim(),
        food_category: foodCategory,
        description: description.trim() || null,
        photo_urls: photoUrls,
        original_price: orig,
        discounted_price: disc,
        quantity_total: qty,
        allergens: allergens.trim() || null,
        preparation_details: prepDetails.trim() || null,
        storage_instructions: storage.trim() || null,
        pickup_start: new Date(pickupStart).toISOString(),
        pickup_end: new Date(pickupEnd).toISOString(),
        status: (existing?.status === 'paused' ? 'paused' : 'active') as Listing['status'],
      }
      if (mode === 'create') {
        await api.createListing(vendor!.id, payload)
      } else if (existing) {
        await api.updateListing(existing.id, payload)
      }
      navigate('/vendor/listings')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
      setBusy(false)
    }
  }

  async function handleStatusChange(status: 'active' | 'paused' | 'cancelled') {
    if (!existing) return
    setBusy(true)
    try {
      await api.updateListing(existing.id, { status })
      navigate('/vendor/listings')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed')
      setBusy(false)
    }
  }

  return (
    <AppLayout>
      <Link to="/vendor/listings" className="text-sm font-semibold text-forest-600 hover:underline">
        ← Back to listings
      </Link>
      <h1 className="mt-2 text-2xl font-extrabold text-forest-950">
        {mode === 'create' ? 'New listing' : 'Edit listing'}
      </h1>
      {vendor.status !== 'approved' && (
        <div className="mt-3">
          <Alert tone="warning">
            Your business is not verified yet — listings are saved but will only be
            visible after approval.
          </Alert>
        </div>
      )}

      <Card className="mt-4 p-6">
        {error && (
          <div className="mb-4">
            <Alert>{error}</Alert>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="title">Listing title *</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Mixed Kuih Selection Box" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="foodCategory">Food category *</Label>
              <Select id="foodCategory" value={foodCategory} onChange={(e) => setFoodCategory(e.target.value as FoodCategory)}>
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="quantity">Available quantity *</Label>
              <Input id="quantity" type="number" min="1" value={quantityTotal} onChange={(e) => setQuantityTotal(e.target.value)} required />
            </div>
          </div>
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What's inside? Will contents vary?" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="origPrice">Original price (RM) *</Label>
              <Input id="origPrice" type="number" min="0.5" step="0.10" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="discPrice">Discounted price (RM) *</Label>
              <Input id="discPrice" type="number" min="0.5" step="0.10" value={discountedPrice} onChange={(e) => setDiscountedPrice(e.target.value)} required />
            </div>
          </div>

          {/* Smart Food Rescue — optional, advisory, rule-based */}
          <Card className="border-l-4 border-amber-soft bg-cream/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-forest-950">💡 Smart Food Rescue</p>
              <span className="rounded-full bg-amber-soft/20 px-2.5 py-0.5 text-xs font-semibold text-amber-warm">
                Estimate — rules, not AI
              </span>
            </div>
            <p className="mt-1 text-xs text-forest-600">
              Suggests an opening discount from your category, stock and time to
              deadline. You always choose the final price.
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="urgency">Urgency (optional)</Label>
                <Select
                  id="urgency"
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as typeof urgency)}
                >
                  <option value="normal">Normal</option>
                  <option value="high">High — want it gone today</option>
                  <option value="critical">Critical — must clear now</option>
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const orig = Number(originalPrice)
                  const qty = Number(quantityTotal)
                  if (!orig || !qty || !pickupEnd) {
                    setError('Fill in original price, quantity and collection deadline first.')
                    setSuggestion(null)
                    return
                  }
                  setError('')
                  setSuggestion(
                    recommendPrice({
                      foodCategory,
                      originalPrice: orig,
                      quantityAvailable: qty,
                      hoursRemaining: hoursUntil(new Date(pickupEnd).toISOString()),
                      urgency,
                    }),
                  )
                }}
              >
                Get suggestion
              </Button>
            </div>
            {suggestion && (
              <div className="mt-4 rounded-xl bg-white p-4 shadow-card">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-2xl font-extrabold text-forest-700">
                    {formatRM(suggestion.recommendedPrice)}
                  </span>
                  <span className="text-sm font-semibold text-amber-warm">
                    ≈ {suggestion.discountPercent}% off
                  </span>
                  <span className="text-xs text-forest-500">
                    saves customers {formatRM(suggestion.savingsPerUnit)} per unit
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-forest-600">
                  {suggestion.explanation}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {suggestion.alternatives.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      onClick={() => setDiscountedPrice(String(a.price))}
                      className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-left text-xs transition ${
                        a.price === suggestion.recommendedPrice
                          ? 'border-forest-700 bg-forest-50'
                          : 'border-forest-100 hover:border-forest-300'
                      }`}
                    >
                      <span className="block font-bold text-forest-950">{formatRM(a.price)}</span>
                      <span className="block text-forest-500">{a.label}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-forest-500">
                  Tap an option to apply it to the discounted price field. Based on
                  general rules — BERKAT does not yet have your sales history.
                </p>
              </div>
            )}
          </Card>
          <div>
            <Label>Food photos</Label>
            {photoUrls.length > 0 && (
              <div className="mb-2 flex gap-2">
                {photoUrls.map((u, i) => (
                  <div key={i} className="relative">
                    <img src={u} alt="" className="h-16 w-16 rounded-xl object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotoUrls((p) => p.filter((_, j) => j !== i))}
                      className="absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full bg-red-600 text-xs font-bold text-white"
                      aria-label="Remove photo"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <Input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handlePhoto(f)
              }}
              className="file:mr-3 file:rounded-lg file:border-0 file:bg-forest-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-cream"
            />
            {uploading && <div className="mt-2"><Spinner /></div>}
          </div>
          <div>
            <Label htmlFor="allergens">Allergen information</Label>
            <Input id="allergens" value={allergens} onChange={(e) => setAllergens(e.target.value)} placeholder="e.g. Wheat, egg, nuts…" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="prep">Preparation details</Label>
              <Textarea id="prep" rows={2} value={prepDetails} onChange={(e) => setPrepDetails(e.target.value)} placeholder="When was it prepared?" />
            </div>
            <div>
              <Label htmlFor="storage">Storage instructions</Label>
              <Textarea id="storage" rows={2} value={storage} onChange={(e) => setStorage(e.target.value)} placeholder="How should it be stored?" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="pickupStart">Collection starts *</Label>
              <Input id="pickupStart" type="datetime-local" value={pickupStart} onChange={(e) => setPickupStart(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="pickupEnd">Collection deadline *</Label>
              <Input id="pickupEnd" type="datetime-local" value={pickupEnd} onChange={(e) => setPickupEnd(e.target.value)} required />
            </div>
          </div>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? 'Saving…' : mode === 'create' ? 'Publish listing' : 'Save changes'}
          </Button>
        </form>

        {mode === 'edit' && existing && (
          <div className="mt-6 border-t border-forest-100 pt-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-forest-500">
              Manage listing
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {existing.status !== 'active' && (
                <Button variant="outline" onClick={() => void handleStatusChange('active')} disabled={busy}>
                  ▶ Resume (active)
                </Button>
              )}
              {existing.status === 'active' && (
                <Button variant="secondary" onClick={() => void handleStatusChange('paused')} disabled={busy}>
                  ⏸ Pause listing
                </Button>
              )}
              <Button variant="danger" onClick={() => void handleStatusChange('cancelled')} disabled={busy}>
                ✕ Close listing
              </Button>
            </div>
            <p className="mt-2 text-xs text-forest-500">
              Paused listings are hidden from the marketplace. Closed listings cannot be reopened.
            </p>
          </div>
        )}
      </Card>
    </AppLayout>
  )
}

function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
