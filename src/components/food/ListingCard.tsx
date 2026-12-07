import { Link } from 'react-router-dom'
import { Badge } from '../ui/Badge'
import { Card } from '../ui/Card'
import { discountPercent, type VendorWithListing } from '../../lib/dataLayer'
import { formatRM } from '../../lib/utils'

export function ListingCard({ vendor, listing }: VendorWithListing) {
  const pct = discountPercent(listing)
  const remaining = listing.quantity_available
  return (
    <Card className="animate-fade-in flex flex-col overflow-hidden hover:shadow-card-hover">
      <Link to={`/marketplace/${listing.id}`} className="block">
        <div className="relative h-40 bg-forest-100">
          {listing.photo_urls[0] ? (
            <img
              src={listing.photo_urls[0]}
              alt={listing.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl">🥘</div>
          )}
          <span className="absolute left-3 top-3 rounded-full bg-amber-soft px-2.5 py-1 text-xs font-bold text-forest-950">
            -{pct}%
          </span>
          {listing.isDemo && (
            <span className="absolute right-3 top-3 rounded-full bg-forest-950/70 px-2.5 py-1 text-xs font-semibold text-cream">
              Demo
            </span>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <Link to={`/marketplace/${listing.id}`} className="flex-1">
          <h3 className="font-bold leading-snug text-forest-950 hover:underline">
            {listing.title}
          </h3>
          <p className="mt-1 text-xs font-medium text-forest-600">
            📍 {vendor.business_name} · {vendor.city}
          </p>
          <p className="mt-2 text-xs capitalize text-forest-500">
            {listing.food_category.replace('_', ' ')}
          </p>
        </Link>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <span className="text-lg font-extrabold text-forest-700">
              {formatRM(listing.discounted_price)}
            </span>
            <span className="ml-2 text-sm text-forest-400 line-through">
              {formatRM(listing.original_price)}
            </span>
          </div>
          {remaining <= 3 ? (
            <Badge tone="orange">Only {remaining} left</Badge>
          ) : (
            <Badge tone="green">{remaining} available</Badge>
          )}
        </div>
        <div className="mt-2 text-xs text-forest-500">
          Pickup by{' '}
          {new Date(listing.pickup_end).toLocaleString('en-MY', {
            weekday: 'short',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          })}
        </div>
      </div>
    </Card>
  )
}
