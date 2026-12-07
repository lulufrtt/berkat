import type { Listing, Vendor } from './types'

/**
 * DEMO DATA — development only.
 * These vendors and listings are fictional. They exist so the marketplace can
 * be browsed without Supabase credentials and are never mixed with real
 * server data (the data layer uses either demo OR Supabase, never both).
 * Demo IDs use the prefix "demo-" so they can never collide with real UUIDs.
 */

export interface DemoVendor extends Vendor {
  isDemo: boolean
}

export interface DemoListing extends Listing {
  isDemo: boolean
}

const hours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString()

export const DEMO_VENDORS: DemoVendor[] = [
  {
    id: 'demo-vendor-rotibakar',
    owner_id: 'demo-owner-1',
    business_name: 'Roti Bakar Kembara',
    category: 'cafe',
    description:
      'Traditional toasted bread café in Bangsar serving kaya toast, half-boiled eggs and local kopi since 2015.',
    address_line1: '48, Jalan Telawi',
    address_line2: null,
    postcode: '59100',
    city: 'Kuala Lumpur',
    state: 'Kuala Lumpur',
    latitude: 3.1452,
    longitude: 101.6853,
    logo_url: null,
    status: 'approved',
    created_at: '2025-06-01T00:00:00Z',
    isDemo: true,
  },
  {
    id: 'demo-vendor-ninik',
    owner_id: 'demo-owner-2',
    business_name: 'Ninik Kuih & Pastri',
    category: 'bakery',
    description:
      'Home-based kuih and Western pastry kitchen in George Town. Daily fresh kuih lapis, karipap and croissants.',
    address_line1: '12, Lebuh Melayu',
    address_line2: null,
    postcode: '10300',
    city: 'George Town',
    state: 'Penang',
    latitude: 5.4146,
    longitude: 100.3292,
    logo_url: null,
    status: 'approved',
    created_at: '2025-07-15T00:00:00Z',
    isDemo: true,
  },
  {
    id: 'demo-vendor-pasar',
    owner_id: 'demo-owner-3',
    business_name: 'Pasar Segar SS15',
    category: 'grocery',
    description:
      'Neighbourhood fresh grocer in Subang Jaya with daily fruits, vegetables and chilled goods.',
    address_line1: '22, Jalan SS15/4',
    address_line2: null,
    postcode: '47500',
    city: 'Subang Jaya',
    state: 'Selangor',
    latitude: 3.0705,
    longitude: 101.5875,
    logo_url: null,
    status: 'approved',
    created_at: '2025-08-20T00:00:00Z',
    isDemo: true,
  },
  {
    id: 'demo-vendor-kampung',
    owner_id: 'demo-owner-4',
    business_name: 'Kampung Citarasa JB',
    category: 'restaurant',
    description:
      'Family restaurant in Johor Bahru cooking nasi padang, asam pedas and kampung-style dishes.',
    address_line1: '9, Jalan Dhoby',
    address_line2: null,
    postcode: '80100',
    city: 'Johor Bahru',
    state: 'Johor',
    latitude: 1.4571,
    longitude: 103.7559,
    logo_url: null,
    status: 'approved',
    created_at: '2025-09-10T00:00:00Z',
    isDemo: true,
  },
]

export const DEMO_LISTINGS: DemoListing[] = [
  {
    id: 'demo-listing-1',
    vendor_id: 'demo-vendor-rotibakar',
    title: 'Kaya Toast Set Surprise Bag',
    food_category: 'prepared_meals',
    description:
      'A bag of 4 toasted kaya bread slices with 2 half-boiled eggs. Contents vary by what remains after evening service.',
    photo_urls: [],
    original_price: 18.0,
    discounted_price: 7.5,
    quantity_total: 10,
    quantity_available: 6,
    allergens: 'Wheat, egg, coconut milk. May contain traces of nuts.',
    preparation_details: 'Toasted fresh each morning; assembled at closing time.',
    storage_instructions: 'Best eaten within 4 hours. Keep at room temperature.',
    pickup_start: hours(-1),
    pickup_end: hours(8),
    status: 'active',
    created_at: hours(-2),
    isDemo: true,
  },
  {
    id: 'demo-listing-2',
    vendor_id: 'demo-vendor-ninik',
    title: 'Mixed Kuih Selection Box (12 pcs)',
    food_category: 'desserts',
    description:
      'Assorted traditional kuih — kuih lapis, onde-onde, kuih talam and karipap. Selection changes daily.',
    photo_urls: [],
    original_price: 24.0,
    discounted_price: 12.0,
    quantity_total: 8,
    quantity_available: 8,
    allergens: 'Glutinous rice, coconut, pandan. Contains wheat (karipap).',
    preparation_details: 'Steamed and fried fresh daily from 5am.',
    storage_instructions: 'Refrigerate on arrival; consume within 24 hours.',
    pickup_start: hours(-1),
    pickup_end: hours(10),
    status: 'active',
    created_at: hours(-1),
    isDemo: true,
  },
  {
    id: 'demo-listing-3',
    vendor_id: 'demo-vendor-ninik',
    title: 'Croissant Bundle (6 pcs)',
    food_category: 'bakery',
    description:
      'End-of-day butter croissants — plain, almond and chocolate. Baked this morning.',
    photo_urls: [],
    original_price: 33.0,
    discounted_price: 15.0,
    quantity_total: 12,
    quantity_available: 5,
    allergens: 'Wheat, dairy, egg, almonds.',
    preparation_details: 'Laminated and baked same day.',
    storage_instructions: 'Reheat 3 minutes at 160°C for best texture.',
    pickup_start: hours(-1),
    pickup_end: hours(6),
    status: 'active',
    created_at: hours(-4),
    isDemo: true,
  },
  {
    id: 'demo-listing-4',
    vendor_id: 'demo-vendor-pasar',
    title: 'Fruit & Veg Rescue Box (3 kg)',
    food_category: 'produce',
    description:
      'Surplus seasonal fruits and vegetables — perfectly good produce that is over-ordered or slightly imperfect.',
    photo_urls: [],
    original_price: 30.0,
    discounted_price: 11.0,
    quantity_total: 20,
    quantity_available: 14,
    allergens: 'May contain various fruits and vegetables; see label on box.',
    preparation_details: 'Sorted and packed on the day of collection.',
    storage_instructions: 'Refrigerate leafy items; most produce keeps 3–5 days.',
    pickup_start: hours(-1),
    pickup_end: hours(24),
    status: 'active',
    created_at: hours(-6),
    isDemo: true,
  },
  {
    id: 'demo-listing-5',
    vendor_id: 'demo-vendor-pasar',
    title: 'Chilled Drinks Clearance Pack',
    food_category: 'drinks',
    description:
      'Assorted chilled juices, soy milk and teas nearing best-before date within 3–5 days.',
    photo_urls: [],
    original_price: 22.0,
    discounted_price: 9.0,
    quantity_total: 15,
    quantity_available: 2,
    allergens: 'Contains soy. Flavours vary — check bottles.',
    preparation_details: 'Commercially bottled; sealed.',
    storage_instructions: 'Keep chilled at all times.',
    pickup_start: hours(-1),
    pickup_end: hours(12),
    status: 'active',
    created_at: hours(-8),
    isDemo: true,
  },
  {
    id: 'demo-listing-6',
    vendor_id: 'demo-vendor-kampung',
    title: 'Nasi Padang Family Pack',
    food_category: 'prepared_meals',
    description:
      'Rice with 3 curries and 2 side dishes — packed after lunch service. Serves 3–4 people.',
    photo_urls: [],
    original_price: 38.0,
    discounted_price: 16.5,
    quantity_total: 6,
    quantity_available: 4,
    allergens: 'Contains shrimp paste (belacan), nuts in some sambal. May contain dairy.',
    preparation_details: 'Cooked fresh this morning; curries simmered 4 hours.',
    storage_instructions: 'Reheat thoroughly before eating; consume same day.',
    pickup_start: hours(-1),
    pickup_end: hours(9),
    status: 'active',
    created_at: hours(-3),
    isDemo: true,
  },
]

/** Cities offered as quick location filters, grouped by state. */
export const DEMO_CITIES: Record<string, string[]> = {
  'Kuala Lumpur': ['Kuala Lumpur'],
  Selangor: ['Subang Jaya', 'Shah Alam', 'Petaling Jaya', 'Klang', 'Kajang'],
  Penang: ['George Town', 'Butterworth', 'Bayan Lepas'],
  Johor: ['Johor Bahru', 'Iskandar Puteri', 'Batu Pahat'],
  Perak: ['Ipoh', 'Taiping'],
  'Negeri Sembilan': ['Seremban'],
  Melaka: ['Melaka City'],
  Sabah: ['Kota Kinabalu'],
  Sarawak: ['Kuching'],
}
