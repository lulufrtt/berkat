/**
 * Database schema types for BERKAT.
 * These mirror supabase/migrations and are kept in sync manually until
 * we generate them with supabase gen types.
 */

export type UserRole = 'customer' | 'vendor' | 'admin'

export interface Profile {
  id: string
  role: UserRole
  /** False until the user actively picks buyer/seller on "Your Profile". */
  role_selected: boolean
  full_name: string
  phone: string | null
  /** Joined from auth.users for display; not a profiles column. */
  email?: string
  created_at: string
}

export type VendorCategory =
  | 'restaurant'
  | 'cafe'
  | 'bakery'
  | 'grocery'
  | 'convenience_store'
  | 'home_based'
  | 'other'

export type VendorStatus = 'pending' | 'approved' | 'rejected' | 'suspended'

export interface Vendor {
  /** True for in-memory demo rows — never persisted server-side. */
  isDemo?: boolean
  id: string
  owner_id: string
  business_name: string
  category: VendorCategory
  description: string | null
  address_line1: string
  address_line2: string | null
  postcode: string
  city: string
  state: string
  latitude: number | null
  longitude: number | null
  logo_url: string | null
  status: VendorStatus
  rejection_reason?: string | null
  owner_name?: string
  owner_email?: string
  created_at: string
}

export interface ImpactSummary {
  portions_collected: number
  total_savings: number
  collections: number
  vendors_participating?: number
  eligible?: number
}

export type ListingStatus = 'active' | 'sold_out' | 'expired' | 'cancelled' | 'paused'

export type FoodCategory =
  | 'prepared_meals'
  | 'bakery'
  | 'groceries'
  | 'drinks'
  | 'desserts'
  | 'produce'

export const FOOD_CATEGORIES: { value: FoodCategory; label: string }[] = [
  { value: 'prepared_meals', label: 'Prepared meals' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'drinks', label: 'Drinks' },
  { value: 'desserts', label: 'Desserts' },
  { value: 'produce', label: 'Fresh produce' },
]

export interface Listing {
  /** True for in-memory demo rows — never persisted server-side. */
  isDemo?: boolean
  id: string
  vendor_id: string
  title: string
  food_category: FoodCategory
  description: string | null
  photo_urls: string[]
  original_price: number
  discounted_price: number
  quantity_total: number
  quantity_available: number
  allergens: string | null
  preparation_details: string | null
  storage_instructions: string | null
  pickup_start: string
  pickup_end: string
  status: ListingStatus
  created_at: string
}

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'collected'
  | 'cancelled'
  | 'no_show'
  | 'expired'

export type PaymentMethod = 'cash' | 'duitnow'

export interface Reservation {
  isDemo?: boolean
  id: string
  listing_id: string
  customer_id: string
  vendor_id: string
  quantity: number
  total_price: number
  status: ReservationStatus
  payment_method: PaymentMethod | null
  payment_status: 'unpaid' | 'paid'
  pickup_code: string
  created_at: string
  collected_at: string | null
  cancelled_at?: string | null
}

/** Joined shape for customer history / vendor dashboard rows. */
export interface ReservationDetail extends Reservation {
  listing_title: string
  customer_name: string
  pickup_start: string
  pickup_end: string
  business_name?: string
}

export interface Review {
  id: string
  reservation_id: string
  customer_id: string
  rating: number
  comment: string | null
  created_at: string
}
