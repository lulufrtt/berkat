import { useMemo, useState } from 'react'
import { Navbar, Footer } from '../../components/layout/Navbar'
import { ListingCard } from '../../components/food/ListingCard'
import { useMarketplace } from '../../hooks/useMarketplace'
import { PageLoader } from '../../components/ui/Spinner'
import { Alert } from '../../components/ui/Alert'
import { Input, Select, Label } from '../../components/ui/Input'
import { MALAYSIAN_STATES } from '../../lib/utils'
import { FOOD_CATEGORIES } from '../../lib/types'
import { DEMO_CITIES } from '../../lib/demoData'

type Sort = '' | 'price_asc' | 'price_desc' | 'deadline_asc'

export function MarketplacePage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [state, setState] = useState('')
  const [city, setCity] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState<Sort>('')
  const [filtersOpen, setFiltersOpen] = useState(false)

  const query = useMemo(
    () => ({
      search: search || undefined,
      category: category || undefined,
      state: state || undefined,
      city: city || undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      sort: sort || undefined,
    }),
    [search, category, state, city, maxPrice, sort],
  )
  const { data, loading, error } = useMarketplace(query)

  const cities = state ? (DEMO_CITIES[state] ?? []) : []
  const hasFilters = search || category || state || city || maxPrice || sort

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="container-page py-8">
        <h1 className="text-3xl font-extrabold text-forest-950">Marketplace</h1>
        <p className="mt-1 text-forest-700">
          Surplus food from local businesses across Malaysia — good food at better prices.
        </p>

        {/* Location-first manual search — collapsible on mobile */}
        <div className="mt-4 rounded-2xl bg-white p-4 shadow-card sm:mt-6 sm:p-5">
          <button
            type="button"
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="flex min-h-[44px] w-full items-center justify-between font-bold text-forest-950 lg:cursor-default lg:pointer-events-none"
            aria-expanded={filtersOpen}
          >
            <span className="flex items-center gap-2">
              🔍 Search & filters
              {hasFilters && (
                <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs font-bold text-forest-950">
                  active
                </span>
              )}
            </span>
            <span className="text-forest-500 lg:hidden">{filtersOpen ? '▲' : '▼'}</span>
          </button>
          <div className={`${filtersOpen ? 'block' : 'hidden'} mt-4 lg:!block`}>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <Label htmlFor="search">Search food or vendor</Label>
                <Input
                  id="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="e.g. kuih, croissant, nasi…"
                />
              </div>
              <div>
                <Label htmlFor="state">State</Label>
                <Select
                  id="state"
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value)
                    setCity('')
                  }}
                >
                  <option value="">All Malaysia</option>
                  {MALAYSIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="city">City</Label>
                <Select id="city" value={city} onChange={(e) => setCity(e.target.value)} disabled={!state}>
                  <option value="">All cities</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="category">Category</Label>
                <Select id="category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  {FOOD_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <Label htmlFor="maxPrice">Max price (RM)</Label>
                <Input
                  id="maxPrice"
                  type="number"
                  min="0"
                  step="1"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any price"
                />
              </div>
              <div>
                <Label htmlFor="sort">Sort by</Label>
                <Select id="sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="">Newest</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="deadline_asc">Collection deadline: soonest first</option>
                </Select>
              </div>
            </div>
          </div>
          <p className="mt-3 hidden text-xs text-forest-500 sm:block">
            📍 Location discovery is manual for now. Browser-based "near me" search
            using device location is planned for a later stage.
          </p>
        </div>

        {/* Results */}
        {error && (
          <div className="mt-6">
            <Alert>{error}</Alert>
          </div>
        )}
        {loading ? (
          <PageLoader />
        ) : data.length === 0 ? (
          <div className="mt-10 rounded-2xl bg-white p-10 text-center shadow-card">
            <div className="text-4xl">🔍</div>
            <h2 className="mt-3 font-bold text-forest-950">No food found</h2>
            <p className="mt-1 text-sm text-forest-600">
              {hasFilters
                ? 'Try removing some filters or searching a different area.'
                : 'No surplus food is available right now — check back soon.'}
            </p>
          </div>
        ) : (
          <>
            <p className="mt-6 text-sm font-medium text-forest-600">
              {data.length} {data.length === 1 ? 'listing' : 'listings'} available
            </p>
            <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.map(({ vendor, listing }) => (
                <ListingCard key={listing.id} vendor={vendor} listing={listing} />
              ))}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
