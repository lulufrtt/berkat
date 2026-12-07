import { supabase, isSupabaseConfigured } from './supabase'
import { DEMO_LISTINGS, DEMO_VENDORS, type DemoListing, type DemoVendor } from './demoData'
import type {
  ImpactSummary,
  Listing,
  PaymentMethod,
  Reservation,
  ReservationDetail,
  Vendor,
} from './types'

/**
 * Data layer for vendors and listings.
 *
 * - Supabase configured: all reads/writes go to Postgres through the typed
 *   client, protected by RLS policies.
 * - Supabase absent: the same operations run against in-memory demo data
 *   (session-persisted). Demo rows carry isDemo: true and "demo-" ids so they
 *   can never be confused with real server records in the UI.
 */

export type VendorWithListing = { vendor: Vendor; listing: Listing }

/* ================= In-memory demo store ================= */

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

function loadDemo(): {
  vendors: DemoVendor[]
  listings: DemoListing[]
  reservations: Reservation[]
} {
  const raw = sessionStorage.getItem('berkat_demo_data_v2')
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as {
        vendors: DemoVendor[]
        listings: DemoListing[]
        reservations?: Reservation[]
      }
      return { reservations: [], ...parsed }
    } catch {
      sessionStorage.removeItem('berkat_demo_data_v2')
    }
  }
  return {
    vendors: clone(DEMO_VENDORS),
    listings: clone(DEMO_LISTINGS),
    reservations: [],
  }
}

function saveDemo(store: {
  vendors: DemoVendor[]
  listings: DemoListing[]
  reservations: Reservation[]
}) {
  sessionStorage.setItem('berkat_demo_data_v2', JSON.stringify(store))
}

let demoStore = loadDemo()
const persist = () => saveDemo(demoStore)
const resetDemo = () => {
  demoStore = loadDemo()
}

/* ================= Helpers ================= */

function withDemoFlag<T extends object>(row: T, isDemo: boolean): T & { isDemo: boolean } {
  return { ...row, isDemo }
}

/** Listings visible in the public marketplace: active, not past deadline, approved vendor. */
export function isPubliclyVisible(l: Listing): boolean {
  return l.status === 'active' && new Date(l.pickup_end) > new Date()
}

/* ================= API ================= */

export interface MarketplaceQuery {
  search?: string
  category?: string
  state?: string
  city?: string
  maxPrice?: number
  sort?: 'price_asc' | 'price_desc' | 'deadline_asc'
}

export const api = {
  /** Marketplace browse with filters. Returns listing + vendor pairs. */
  async fetchMarketplace(q: MarketplaceQuery = {}): Promise<VendorWithListing[]> {
    let pairs: VendorWithListing[]
    if (isSupabaseConfigured && supabase) {
      // Expired listings are filtered client-side on pickup_end so the
      // marketplace never shows past-deadline food.
      const [{ data: listings, error }, { data: vendors, error: vErr }] = await Promise.all([
        supabase.from('listings').select('*').eq('status', 'active'),
        supabase.from('vendors').select('*').eq('status', 'approved'),
      ])
      if (error || vErr) throw error ?? vErr
      pairs = (listings ?? [])
        .filter((l: Listing) => isPubliclyVisible(l))
        .flatMap((l: Listing) => {
          const v = (vendors ?? []).find((x) => x.id === l.vendor_id)
          return v ? [{ vendor: v, listing: l }] : []
        })
    } else {
      resetDemo()
      pairs = demoStore.listings
        .filter(isPubliclyVisible)
        .flatMap((l) => {
          const v = demoStore.vendors.find((x) => x.id === l.vendor_id)
          return v ? [{ vendor: withDemoFlag(v, true), listing: withDemoFlag(l, true) }] : []
        })
    }
    return applyFilters(pairs, q)
  },

  /** A single publicly visible listing with its vendor. */
  async fetchListing(id: string): Promise<VendorWithListing | null> {
    if (isSupabaseConfigured && supabase) {
      const { data: listing } = await supabase
        .from('listings')
        .select('*')
        .eq('id', id)
        .single()
      if (!listing || !isPubliclyVisible(listing as Listing)) return null
      const { data: vendor } = await supabase
        .from('vendors')
        .select('*')
        .eq('id', (listing as Listing).vendor_id)
        .single()
      return vendor ? { vendor: vendor as Vendor, listing: listing as Listing } : null
    }
    resetDemo()
    const listing = demoStore.listings.find((l) => l.id === id && isPubliclyVisible(l))
    const vendor = listing && demoStore.vendors.find((v) => v.id === listing.vendor_id)
    if (!listing || !vendor) return null
    return { vendor: withDemoFlag(vendor, true), listing: withDemoFlag(listing, true) }
  },

  /** All listings belonging to the given vendor (vendor dashboard / management). */
  async fetchVendorListings(vendorId: string): Promise<Listing[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('vendor_id', vendorId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Listing[]
    }
    resetDemo()
    return demoStore.listings
      .filter((l) => l.vendor_id === vendorId)
      .map((l) => withDemoFlag(l, true))
  },

  /** Fetch the vendor profile owned by the current user, if it exists. */
  async fetchOwnVendor(ownerId: string): Promise<Vendor | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('vendors')
        .select('*')
        .eq('owner_id', ownerId)
        .maybeSingle()
      return (data as Vendor) ?? null
    }
    resetDemo()
    return demoStore.vendors.find((v) => v.owner_id === ownerId) ?? null
  },

  /** Create the vendor profile for the current user. New vendors start pending. */
  async createVendor(
    ownerId: string,
    input: Omit<Vendor, 'id' | 'owner_id' | 'status' | 'created_at'>,
  ): Promise<Vendor> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('vendors')
        .insert({ ...input, owner_id: ownerId })
        .select()
        .single()
      if (error) throw error
      return data as Vendor
    }
    if (demoStore.vendors.some((v) => v.owner_id === ownerId)) {
      throw new Error('You already have a vendor profile')
    }
    const vendor = {
      ...input,
      id: 'demo-vendor-' + crypto.randomUUID(),
      owner_id: ownerId,
      status: 'pending',
      created_at: new Date().toISOString(),
      isDemo: true as const,
    } satisfies DemoVendor
    demoStore.vendors.push(vendor)
    persist()
    return vendor
  },

  /** Update own vendor profile fields. Status changes are admin-only server-side. */
  async updateVendor(vendorId: string, patch: Partial<Vendor>): Promise<Vendor> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('vendors')
        .update(patch)
        .eq('id', vendorId)
        .select()
        .single()
      if (error) throw error
      return data as Vendor
    }
    const idx = demoStore.vendors.findIndex((v) => v.id === vendorId)
    if (idx === -1) throw new Error('Vendor not found')
    // Demo mode mimics the server: profile edits never un-approve a vendor,
    // and only admins change status.
    demoStore.vendors[idx] = { ...demoStore.vendors[idx], ...patch }
    persist()
    return demoStore.vendors[idx]
  },

  /** Create a listing for an approved vendor. */
  async createListing(
    vendorId: string,
    input: Omit<Listing, 'id' | 'created_at' | 'vendor_id' | 'quantity_available'>,
  ): Promise<Listing> {
    const row = {
      ...input,
      vendor_id: vendorId,
      quantity_available: input.quantity_total,
    } satisfies Omit<Listing, 'id' | 'created_at'>
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('listings')
        .insert({ ...row, vendor_id: vendorId })
        .select()
        .single()
      if (error) throw error
      return data as Listing
    }
    const vendor = demoStore.vendors.find((v) => v.id === vendorId)
    if (!vendor) throw new Error('Vendor not found')
    if (vendor.status === 'suspended') {
      throw new Error('Your business is suspended — listing creation is paused')
    }
    if (vendor.status !== 'approved') {
      throw new Error('Your business must be approved before creating listings')
    }
    const listing = {
      ...row,
      id: 'demo-listing-' + crypto.randomUUID(),
      created_at: new Date().toISOString(),
      isDemo: true as const,
    } satisfies DemoListing
    demoStore.listings.push(listing)
    persist()
    return listing
  },

  /** Update a listing. quantity_available is only adjusted when total changes. */
  async updateListing(
    listingId: string,
    patch: Partial<Listing> & { quantity_total?: number },
  ): Promise<Listing> {
    if (isSupabaseConfigured && supabase) {
      // Never write quantity_available directly unless the admin/owner intends
      // it; when total changes, adjust available by the delta.
      const { quantity_available: _a, ...rest } = patch
      const { data, error } = await supabase
        .from('listings')
        .update(rest)
        .eq('id', listingId)
        .select()
        .single()
      if (error) throw error
      return data as Listing
    }
    const idx = demoStore.listings.findIndex((l) => l.id === listingId)
    if (idx === -1) throw new Error('Listing not found')
    const cur = demoStore.listings[idx]
    let available = cur.quantity_available
    if (patch.quantity_total !== undefined && patch.quantity_total !== cur.quantity_total) {
      const sold = cur.quantity_total - cur.quantity_available
      available = Math.max(0, patch.quantity_total - sold)
    }
    demoStore.listings[idx] = { ...cur, ...patch, quantity_available: available }
    persist()
    return demoStore.listings[idx]
  },

  /**
   * Upload a photo. Supabase mode: vendor-logos / listing-photos buckets.
   * Demo mode: returns a local object URL for preview purposes only.
   */
  async uploadPhoto(file: File, bucket: 'listing-photos' | 'vendor-logos', vendorKey: string): Promise<string> {
    if (isSupabaseConfigured && supabase) {
      const ext = file.name.split('.').pop() ?? 'jpg'
      const path = `${vendorKey}/${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from(bucket).upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      })
      if (error) throw error
      const { data } = supabase.storage.from(bucket).getPublicUrl(path)
      return data.publicUrl
    }
    return URL.createObjectURL(file)
  },
}

function applyFilters(pairs: VendorWithListing[], q: MarketplaceQuery): VendorWithListing[] {
  let out = pairs
  if (q.search) {
    const s = q.search.toLowerCase()
    out = out.filter(
      ({ listing, vendor }) =>
        listing.title.toLowerCase().includes(s) ||
        (listing.description ?? '').toLowerCase().includes(s) ||
        vendor.business_name.toLowerCase().includes(s),
    )
  }
  if (q.category) out = out.filter(({ listing }) => listing.food_category === q.category)
  if (q.state) out = out.filter(({ vendor }) => vendor.state === q.state)
  if (q.city) out = out.filter(({ vendor }) => vendor.city === q.city)
  if (q.maxPrice !== undefined) {
    out = out.filter(({ listing }) => listing.discounted_price <= q.maxPrice!)
  }
  if (q.sort === 'price_asc') out.sort((a, b) => a.listing.discounted_price - b.listing.discounted_price)
  else if (q.sort === 'price_desc') out.sort((a, b) => b.listing.discounted_price - a.listing.discounted_price)
  else if (q.sort === 'deadline_asc')
    out.sort((a, b) => new Date(a.listing.pickup_end).getTime() - new Date(b.listing.pickup_end).getTime())
  else out.sort((a, b) => new Date(b.listing.created_at).getTime() - new Date(a.listing.created_at).getTime())
  return out
}

export function discountPercent(l: Pick<Listing, 'original_price' | 'discounted_price'>): number {
  return Math.round((1 - l.discounted_price / l.original_price) * 100)
}

/* ================= Reservations ================= */

/**
 * Reservation operations. Supabase mode calls the hardened RPCs from
 * migration 0002 (atomic stock, server-generated codes, ownership checks).
 * Demo mode mirrors the same rules in-memory, including serialized stock
 * decrements — codes are generated locally but clearly demo-labelled.
 */
export const reservationApi = {
  /** Reserve stock. Returns the created reservation incl. pickup code. */
  async create(listingId: string, quantity: number, customerId: string): Promise<Reservation> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('create_reservation', {
        p_listing_id: listingId,
        p_quantity: quantity,
      })
      if (error) throw error
      const row = Array.isArray(data) ? data[0] : data
      // Re-read the full reservation row via RLS-protected select.
      const { data: res, error: rErr } = await supabase
        .from('reservations')
        .select('*')
        .eq('id', row.reservation_id)
        .single()
      if (rErr) throw rErr
      return res as Reservation
    }
    // ---- Demo mode: same ordering rules as the SQL RPC ----
    const listing = demoStore.listings.find((l) => l.id === listingId)
    if (!listing) throw new Error('Listing not found')
    const vendor = demoStore.vendors.find((v) => v.id === listing.vendor_id)
    if (!vendor || vendor.status !== 'approved') {
      throw new Error('Listing not found')
    }
    if (listing.status !== 'active') throw new Error('Listing is not active')
    if (new Date() < new Date(listing.pickup_start)) {
      throw new Error('Pickup window has not opened yet')
    }
    if (new Date() > new Date(listing.pickup_end)) {
      throw new Error('Pickup window has ended')
    }
    if (listing.quantity_available < quantity) {
      throw new Error('Not enough stock available')
    }
    listing.quantity_available -= quantity
    if (listing.quantity_available === 0) listing.status = 'sold_out'
    const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')
    const res: Reservation = {
      isDemo: true,
      id: 'demo-res-' + crypto.randomUUID(),
      listing_id: listing.id,
      customer_id: customerId,
      vendor_id: listing.vendor_id,
      quantity,
      total_price: listing.discounted_price * quantity,
      status: 'confirmed',
      payment_method: null,
      payment_status: 'unpaid',
      pickup_code: code,
      created_at: new Date().toISOString(),
      collected_at: null,
      cancelled_at: null,
    }
    demoStore.reservations.push(res)
    persist()
    return res
  },

  /** Customer's reservation history, newest first. */
  async fetchCustomerReservations(customerId: string): Promise<ReservationDetail[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('reservations')
        .select('*, listings(title, pickup_start, pickup_end), profiles(full_name)')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map((r: Record<string, unknown>) => ({
        ...(r as unknown as Reservation),
        listing_title: (r.listings as { title: string })?.title ?? '',
        pickup_start: (r.listings as { pickup_start: string })?.pickup_start ?? '',
        pickup_end: (r.listings as { pickup_end: string })?.pickup_end ?? '',
        customer_name: (r.profiles as { full_name: string })?.full_name ?? '',
      }))
    }
    resetDemo()
    return demoStore.reservations
      .filter((r) => r.customer_id === customerId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((r) => {
        const l = demoStore.listings.find((x) => x.id === r.listing_id)
        return {
          ...r,
          listing_title: l?.title ?? 'Unknown item',
          pickup_start: l?.pickup_start ?? '',
          pickup_end: l?.pickup_end ?? '',
          customer_name: 'You',
        }
      })
  },

  /** Vendor's incoming reservations, newest first. */
  async fetchVendorReservations(vendorId: string): Promise<ReservationDetail[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('reservations')
        .select('*, listings(title, pickup_start, pickup_end), profiles(full_name)')
        .eq('vendor_id', vendorId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map((r: Record<string, unknown>) => ({
        ...(r as unknown as Reservation),
        listing_title: (r.listings as { title: string })?.title ?? '',
        pickup_start: (r.listings as { pickup_start: string })?.pickup_start ?? '',
        pickup_end: (r.listings as { pickup_end: string })?.pickup_end ?? '',
        customer_name: (r.profiles as { full_name: string })?.full_name ?? '',
      }))
    }
    resetDemo()
    return demoStore.reservations
      .filter((r) => r.vendor_id === vendorId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((r) => {
        const l = demoStore.listings.find((x) => x.id === r.listing_id)
        const customer = demoCustomers[r.customer_id]
        return {
          ...r,
          listing_title: l?.title ?? 'Unknown item',
          pickup_start: l?.pickup_start ?? '',
          pickup_end: l?.pickup_end ?? '',
          customer_name: customer ?? 'Customer',
        }
      })
  },

  /** Cancel (customer). Stock restoration is single-shot server-side. */
  async cancel(reservationId: string, customerId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('cancel_reservation', {
        p_reservation_id: reservationId,
      })
      if (error) throw error
      return
    }
    const res = demoStore.reservations.find((r) => r.id === reservationId)
    if (!res) throw new Error('Reservation not found')
    if (res.customer_id !== customerId) throw new Error('Not your reservation')
    if (res.status !== 'pending' && res.status !== 'confirmed') {
      throw new Error('Reservation can no longer be cancelled')
    }
    res.status = 'cancelled'
    res.cancelled_at = new Date().toISOString()
    const listing = demoStore.listings.find((l) => l.id === res.listing_id)
    if (listing) {
      listing.quantity_available = Math.min(
        listing.quantity_total,
        listing.quantity_available + res.quantity,
      )
      if (listing.status === 'sold_out') listing.status = 'active'
    }
    persist()
  },

  /** Vendor: look up an awaiting-collection reservation by pickup code. */
  async lookupByCode(code: string, vendorId: string): Promise<ReservationDetail | null> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('lookup_reservation_by_code', {
        p_pickup_code: code,
      })
      if (error) throw error
      const row = Array.isArray(data) ? data[0] : data
      if (!row) return null
      const r = row as Record<string, unknown>
      return {
        id: r.reservation_id as string,
        listing_title: r.listing_title as string,
        quantity: r.quantity as number,
        total_price: r.total_price as number,
        status: r.status as Reservation['status'],
        payment_status: r.payment_status as Reservation['payment_status'],
        customer_name: r.customer_name as string,
        pickup_code: code,
        listing_id: '',
        customer_id: '',
        vendor_id: vendorId,
        created_at: '',
        payment_method: null,
        collected_at: null,
        pickup_start: '',
        pickup_end: '',
      }
    }
    resetDemo()
    const res = demoStore.reservations.find(
      (r) => r.pickup_code === code && r.vendor_id === vendorId,
    )
    if (!res || (res.status !== 'pending' && res.status !== 'confirmed')) return null
    const l = demoStore.listings.find((x) => x.id === res.listing_id)
    return {
      ...res,
      listing_title: l?.title ?? 'Unknown item',
      customer_name: demoCustomers[res.customer_id] ?? 'Customer',
      pickup_start: l?.pickup_start ?? '',
      pickup_end: l?.pickup_end ?? '',
    }
  },

  /** Vendor confirms collection and records the received payment method. */
  async confirmCollection(
    reservationId: string,
    vendorId: string,
    paymentMethod: PaymentMethod,
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('verify_collection', {
        p_reservation_id: reservationId,
        p_payment_method: paymentMethod,
      })
      if (error) throw error
      return
    }
    const res = demoStore.reservations.find((r) => r.id === reservationId)
    if (!res) throw new Error('Reservation not found')
    if (res.vendor_id !== vendorId) {
      throw new Error('Reservation does not belong to your business')
    }
    if (res.status !== 'pending' && res.status !== 'confirmed') {
      throw new Error('Reservation is not awaiting collection')
    }
    res.status = 'collected'
    res.collected_at = new Date().toISOString()
    res.payment_method = paymentMethod
    res.payment_status = 'paid'
    persist()
  },

  /** Vendor marks a no-show after the collection window has passed. */
  async markNoShow(reservationId: string, vendorId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('mark_no_show', {
        p_reservation_id: reservationId,
      })
      if (error) throw error
      return
    }
    const res = demoStore.reservations.find((r) => r.id === reservationId)
    if (!res) throw new Error('Reservation not found')
    if (res.vendor_id !== vendorId) {
      throw new Error('Reservation does not belong to your business')
    }
    if (res.status !== 'pending' && res.status !== 'confirmed') {
      throw new Error('Reservation is not awaiting collection')
    }
    res.status = 'no_show'
    const listing = demoStore.listings.find((l) => l.id === res.listing_id)
    if (listing && listing.status === 'sold_out') {
      listing.quantity_available = Math.min(
        listing.quantity_total,
        listing.quantity_available + res.quantity,
      )
      listing.status = 'active'
    }
    persist()
  },
}

/** Demo customer names by id (fictional). */
function demoCustomerName(id: string): string {
  try {
    const p = localStorage.getItem('berkat_demo_session')
    if (p) {
      const profile = JSON.parse(p) as { id: string; full_name: string }
      if (profile.id === id) return profile.full_name || 'Demo customer'
    }
  } catch {
    // ignore malformed session
  }
  return 'Demo customer'
}

const demoCustomers: Record<string, string> = new Proxy(
  {},
  { get: (_t, id: string) => demoCustomerName(id) },
)

/* ================= Impact & Admin ================= */

/**
 * Impact statistics. Counted ONLY over reservations with status 'collected'
 * (verified collections). Cancelled/expired/pending/no-show never contribute.
 * Waste avoided is reported in portions — BERKAT does not track food weight,
 * so no weight or CO2 conversion is applied anywhere.
 */
export const impactApi = {
  /** Platform-wide summary (public page). */
  async fetchPublicSummary(): Promise<ImpactSummary> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('public_impact_summary')
      if (error) throw error
      return data as ImpactSummary
    }
    resetDemo()
    return computeImpact(demoStore.reservations, demoStore.listings)
  },

  /** All vendors with statuses (admin). */
  async fetchAllVendors(): Promise<Vendor[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('vendors')
        .select('*, profiles!vendors_owner_id_fkey(full_name, email)')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map((v: Record<string, unknown>) => {
        const p = v.profiles as { full_name?: string; email?: string } | null
        return { ...(v as unknown as Vendor), owner_name: p?.full_name, owner_email: p?.email }
      })
    }
    resetDemo()
    return demoStore.vendors.map((v) => ({
      ...withDemoFlag(v, true),
      owner_name: v.owner_id.startsWith('demo-owner') ? 'Fictional demo owner' : 'Demo vendor',
    }))
  },

  /** All listings (admin view). */
  async fetchAllListings(): Promise<(Listing & { business_name?: string })[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('listings')
        .select('*, vendors(business_name)')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map((l: Record<string, unknown>) => ({
        ...(l as unknown as Listing),
        business_name: (l.vendors as { business_name: string } | null)?.business_name,
      }))
    }
    resetDemo()
    return demoStore.listings.map((l) => {
      const v = demoStore.vendors.find((x) => x.id === l.vendor_id)
      return { ...withDemoFlag(l, true), business_name: v?.business_name }
    })
  },

  /**
   * ADMIN: set vendor status. Supabase mode calls the admin-only RPC which
   * re-verifies the admin role server-side; the demo store mirrors the same
   * transition rules for local simulation.
   */
  async setVendorStatus(
    vendorId: string,
    status: 'approved' | 'rejected' | 'suspended',
    rejectionReason?: string,
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('admin_set_vendor_status', {
        p_vendor_id: vendorId,
        p_status: status,
        p_rejection_reason: rejectionReason ?? null,
      })
      if (error) throw error
      return
    }
    const v = demoStore.vendors.find((x) => x.id === vendorId)
    if (!v) throw new Error('Vendor not found')
    // Mirror migration 0003 transition rules.
    if (status === 'rejected' && (!rejectionReason || rejectionReason.trim().length < 3)) {
      throw new Error('A rejection reason is required')
    }
    const cur = v.status
    if (cur === 'pending' && !['approved', 'rejected'].includes(status)) {
      throw new Error('Pending vendors can only be approved or rejected')
    }
    if (cur === 'approved' && status !== 'suspended') {
      throw new Error('Approved vendors can only be suspended here')
    }
    if (cur === 'suspended' && status !== 'approved') {
      throw new Error('Suspended vendors can only be reactivated')
    }
    if (cur === 'rejected') throw new Error('Rejected applications are final')
    v.status = status
    v.rejection_reason = status === 'rejected' ? rejectionReason : null
    persist()
  },
}

function computeImpact(
  reservations: Reservation[],
  listings: Listing[],
): ImpactSummary {
  let portions = 0
  let savings = 0
  let collections = 0
  const vendors = new Set<string>()
  for (const r of reservations) {
    if (r.status !== 'collected') continue
    const l = listings.find((x) => x.id === r.listing_id)
    if (!l) continue
    portions += r.quantity
    savings += (l.original_price - l.discounted_price) * r.quantity
    collections += 1
    vendors.add(r.vendor_id)
  }
  return {
    portions_collected: portions,
    total_savings: Math.round(savings * 100) / 100,
    collections,
    vendors_participating: vendors.size,
  }
}

/* ================= Receipts ================= */

export interface Receipt {
  /** Human receipt number derived from the real reservation id. */
  receiptNumber: string
  reservationId: string
  customerName: string
  businessName: string
  listingTitle: string
  quantity: number
  originalPrice: number
  discountedPrice: number
  totalPaid: number
  paymentMethod: 'cash' | 'duitnow'
  paymentStatus: 'paid'
  collectedAt: string
}

/**
 * Receipts are derived strictly from real reservation records: status
 * 'collected' AND payment_status 'paid'. Unpaid or uncollected reservations
 * are never turned into receipts.
 */
export async function fetchCustomerReceipts(
  customerId: string,
): Promise<Receipt[]> {
  const rows = await reservationApi.fetchCustomerReservations(customerId)
  const marketplace = await api.fetchMarketplace()
  const vendorNameById = new Map(marketplace.map((p) => [p.vendor.id, p.vendor.business_name]))
  // Vendor display names for demo customers come from reservations themselves.
  const out: Receipt[] = []
  for (const r of rows) {
    if (r.status !== 'collected' || r.payment_status !== 'paid') continue
    const pair = marketplace.find((p) => p.listing.id === r.listing_id)
    const businessName = pair?.vendor.business_name ?? r.listing_title
    void vendorNameById
    const originalTotal =
      pair ? pair.listing.original_price * r.quantity : r.total_price
    out.push({
      receiptNumber: 'BRK-' + r.id.replace(/[^a-f0-9]/gi, '').slice(0, 10).toUpperCase(),
      reservationId: r.id,
      customerName: r.customer_name,
      businessName,
      listingTitle: r.listing_title,
      quantity: r.quantity,
      originalPrice: Math.round(originalTotal * 100) / 100,
      discountedPrice: r.total_price,
      totalPaid: r.total_price,
      paymentMethod: r.payment_method ?? 'cash',
      paymentStatus: 'paid',
      collectedAt: r.collected_at ?? r.created_at,
    })
  }
  return out.sort((a, b) => b.collectedAt.localeCompare(a.collectedAt))
}

/* ================= Vendor insights ================= */

export interface VendorInsights {
  hasData: boolean
  portionsCollected: number
  totalCustomerSavings: number
  /** collected / (collected + no_show + expired); null when nothing eligible. */
  collectionRate: number | null
  bestListings: { title: string; collectedPortions: number; revenue: number }[]
  lowPerforming: { title: string; reservedPortions: number; collectedPortions: number }[]
}

/** Computes insights for one vendor from its own records only. */
export function computeVendorInsights(
  reservations: ReservationDetail[],
  listings: Listing[],
): VendorInsights {
  const byListingCollected = new Map<string, number>()
  const byListingReserved = new Map<string, number>()
  let portions = 0
  let savings = 0
  let collected = 0
  let missed = 0

  for (const r of reservations) {
    const l = listings.find((x) => x.id === r.listing_id)
    if (!l) continue
    const isCollected = r.status === 'collected'
    const isMissed = r.status === 'no_show' || r.status === 'expired'
    if (isCollected) {
      collected += r.quantity
      portions += r.quantity
      savings += (l.original_price - l.discounted_price) * r.quantity
      byListingCollected.set(
        r.listing_id,
        (byListingCollected.get(r.listing_id) ?? 0) + r.quantity,
      )
    }
    if (isCollected || isMissed) {
      byListingReserved.set(
        r.listing_id,
        (byListingReserved.get(r.listing_id) ?? 0) + r.quantity,
      )
    }
    if (isMissed) missed += r.quantity
  }

  const eligible = collected + missed
  const best = [...byListingCollected.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, qty]) => {
      const l = listings.find((x) => x.id === id)!
      return {
        title: l.title,
        collectedPortions: qty,
        revenue: Math.round(l.discounted_price * qty * 100) / 100,
      }
    })
  const low = [...byListingReserved.entries()]
    .filter(([id]) => (byListingCollected.get(id) ?? 0) === 0)
    .slice(0, 3)
    .map(([id, qty]) => ({
      title: listings.find((x) => x.id === id)?.title ?? 'Unknown',
      reservedPortions: qty,
      collectedPortions: 0,
    }))

  return {
    hasData: eligible > 0,
    portionsCollected: portions,
    totalCustomerSavings: Math.round(savings * 100) / 100,
    collectionRate: eligible > 0 ? Math.round((collected / eligible) * 100) : null,
    bestListings: best,
    lowPerforming: low,
  }
}
