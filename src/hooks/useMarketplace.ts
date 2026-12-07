import { useEffect, useState } from 'react'
import { api, type VendorWithListing } from '../lib/dataLayer'

/**
 * Shared hook: fetches the marketplace with filters. Loading/error states are
 * handled once here for every consumer (customer home, marketplace, search).
 */
export interface MarketplaceQueryState {
  search?: string
  category?: string
  state?: string
  city?: string
  maxPrice?: number
  sort?: 'price_asc' | 'price_desc' | 'deadline_asc'
}

export function useMarketplace(query: MarketplaceQueryState) {
  const [data, setData] = useState<VendorWithListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api
      .fetchMarketplace(query)
      .then((res) => {
        if (!cancelled) {
          setData(res)
          setError('')
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load listings')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // Query object identity is not stable; callers memoize fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    query.search,
    query.category,
    query.state,
    query.city,
    query.maxPrice,
    query.sort,
  ])

  return { data, loading, error }
}
