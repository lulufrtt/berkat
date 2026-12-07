import { useEffect, useState } from 'react'
import { api } from '../lib/dataLayer'
import type { Vendor } from '../lib/types'

/** Loads the vendor profile owned by the current user (or null). */
export function useOwnVendor(ownerId: string | undefined) {
  const [vendor, setVendor] = useState<Vendor | null>(null)
  const [loading, setLoading] = useState(Boolean(ownerId))

  useEffect(() => {
    if (!ownerId) {
      setVendor(null)
      setLoading(false)
      return
    }
    setLoading(true)
    api
      .fetchOwnVendor(ownerId)
      .then(setVendor)
      .finally(() => setLoading(false))
  }, [ownerId])

  return { vendor, setVendor, loading }
}
