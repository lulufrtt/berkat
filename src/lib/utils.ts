/** Shared utilities: currency, dates, Malaysian geography. */

export const formatRM = (amount: number): string =>
  new Intl.NumberFormat('ms-MY', {
    style: 'currency',
    currency: 'MYR',
    minimumFractionDigits: 2,
  }).format(amount)

export const MALAYSIAN_STATES = [
  'Johor',
  'Kedah',
  'Kelantan',
  'Kuala Lumpur',
  'Labuan',
  'Melaka',
  'Negeri Sembilan',
  'Pahang',
  'Penang',
  'Perak',
  'Perlis',
  'Putrajaya',
  'Sabah',
  'Sarawak',
  'Selangor',
  'Terengganu',
] as const

export type MalaysianState = (typeof MALAYSIAN_STATES)[number]

export const VENDOR_CATEGORIES = [
  'restaurant',
  'cafe',
  'bakery',
  'grocery',
  'convenience_store',
  'home_based',
  'other',
] as const

export const formatPickupWindow = (start: string, end: string): string => {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('en-MY', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
  return `${fmt(start)} – ${fmt(end)}`
}
