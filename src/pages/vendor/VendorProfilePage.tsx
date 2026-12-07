import { useState, type FormEvent } from 'react'
import { AppLayout } from '../../components/layout/AppLayout'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input, Select, Textarea, Label } from '../../components/ui/Input'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { PageLoader, Spinner } from '../../components/ui/Spinner'
import { useAuth } from '../../contexts/AuthContext'
import { useOwnVendor } from '../../hooks/useOwnVendor'
import { api } from '../../lib/dataLayer'
import { MALAYSIAN_STATES, VENDOR_CATEGORIES } from '../../lib/utils'
import { DEMO_CITIES } from '../../lib/demoData'
import type { Vendor, VendorCategory } from '../../lib/types'

type Mode = 'create' | 'edit'

export function VendorProfilePage() {
  const { profile, demoMode } = useAuth()
  const { vendor, setVendor, loading } = useOwnVendor(profile?.id)
  const mode: Mode = vendor ? 'edit' : 'create'
  if (loading) return <PageLoader />

  return (
    <AppLayout>
      <h1 className="text-2xl font-extrabold text-forest-950">
        {mode === 'create' ? 'Set up your business' : 'Business profile'}
      </h1>
      {mode === 'edit' && vendor && (
        <div className="mt-3">
          <Badge tone={vendor.status === 'approved' ? 'green' : vendor.status === 'pending' ? 'orange' : 'red'}>
            {vendor.status === 'approved'
              ? '✅ Verified — listings are live'
              : vendor.status === 'pending'
                ? '⏳ Pending verification — an admin must approve before listings go live'
                : vendor.status === 'suspended'
                  ? '⏸ Suspended by admin — listings hidden, listing creation paused'
                  : '❌ Rejected — contact support'}
          </Badge>
        </div>
      )}
      {demoMode && vendor?.status === 'pending' && (
        <div className="mt-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              const updated = await api.updateVendor(vendor.id, { status: 'approved' })
              setVendor(updated)
            }}
          >
            🧪 Demo only: simulate admin approval
          </Button>
        </div>
      )}
      {mode === 'create' && (
        <Alert tone="info">
          New businesses are reviewed by the BERKAT team. Your profile stays hidden
          from the marketplace until approved.
        </Alert>
      )}
      {vendor && (
        <VendorForm
          key={vendor.id + String(demoMode)}
          mode={mode}
          vendor={vendor}
          ownerId={profile!.id}
          onSaved={setVendor}
        />
      )}
      {!vendor && profile && (
        <VendorForm mode="create" ownerId={profile.id} onSaved={setVendor} />
      )}
    </AppLayout>
  )
}

function VendorForm({
  mode,
  vendor,
  ownerId,
  onSaved,
}: {
  mode: Mode
  vendor?: Vendor
  ownerId: string
  onSaved: (v: Vendor) => void
}) {
  const [businessName, setBusinessName] = useState(vendor?.business_name ?? '')
  const [category, setCategory] = useState<VendorCategory>(vendor?.category ?? 'restaurant')
  const [description, setDescription] = useState(vendor?.description ?? '')
  const [address1, setAddress1] = useState(vendor?.address_line1 ?? '')
  const [address2, setAddress2] = useState(vendor?.address_line2 ?? '')
  const [postcode, setPostcode] = useState(vendor?.postcode ?? '')
  const [city, setCity] = useState(vendor?.city ?? '')
  const [state, setState] = useState(vendor?.state ?? '')
  const [logoUrl, setLogoUrl] = useState(vendor?.logo_url ?? '')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleLogo(file: File) {
    setError('')
    setUploading(true)
    try {
      const url = await api.uploadPhoto(file, 'vendor-logos', ownerId)
      setLogoUrl(url)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSaved(false)
    if (!businessName.trim() || !address1.trim() || !postcode.trim() || !city.trim() || !state) {
      setError('Please fill in all required fields.')
      return
    }
    setBusy(true)
    try {
      const payload = {
        business_name: businessName.trim(),
        category,
        description: description.trim() || null,
        address_line1: address1.trim(),
        address_line2: address2.trim() || null,
        postcode: postcode.trim(),
        city: city.trim(),
        state,
        latitude: null,
        longitude: null,
        logo_url: logoUrl || null,
      }
      const result =
        mode === 'edit' && vendor
          ? await api.updateVendor(vendor.id, payload)
          : await api.createVendor(ownerId, payload)
      onSaved(result)
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mt-4 p-6">
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {saved && (
        <div className="mb-4">
          <Alert tone="success">Business profile saved.</Alert>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="businessName">Business name *</Label>
            <Input id="businessName" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="category">Category *</Label>
            <Select id="category" value={category} onChange={(e) => setCategory(e.target.value as VendorCategory)}>
              {VENDOR_CATEGORIES.map((c) => (
                <option key={c} value={c} className="capitalize">
                  {c.replace('_', ' ')}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell customers what you make and when your surplus is usually available…"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="address1">Address line 1 *</Label>
            <Input id="address1" value={address1} onChange={(e) => setAddress1(e.target.value)} required placeholder="48, Jalan Telawi" />
          </div>
          <div>
            <Label htmlFor="address2">Address line 2</Label>
            <Input id="address2" value={address2} onChange={(e) => setAddress2(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="postcode">Postcode *</Label>
            <Input id="postcode" value={postcode} onChange={(e) => setPostcode(e.target.value)} required placeholder="59100" />
          </div>
          <div>
            <Label htmlFor="state">State *</Label>
            <Select
              id="state"
              value={state}
              onChange={(e) => {
                setState(e.target.value)
                setCity('')
              }}
              required
            >
              <option value="">Select state</option>
              {MALAYSIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="city">City *</Label>
            {state && DEMO_CITIES[state]?.length ? (
              <Select id="city" value={city} onChange={(e) => setCity(e.target.value)} required>
                <option value="">Select city</option>
                {DEMO_CITIES[state].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            ) : (
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} required placeholder="City name" />
            )}
          </div>
        </div>
        <div>
          <Label>Business logo</Label>
          <div className="flex items-center gap-4">
            {logoUrl && (
              <img src={logoUrl} alt="Logo preview" className="h-14 w-14 rounded-xl object-cover" />
            )}
            <Input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleLogo(f)
              }}
              className="file:mr-3 file:rounded-lg file:border-0 file:bg-forest-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-cream"
            />
            {uploading && <Spinner />}
          </div>
        </div>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? 'Saving…' : mode === 'create' ? 'Submit for verification' : 'Save changes'}
        </Button>
      </form>
    </Card>
  )
}
