/**
 * Smart Food Rescue — transparent rule-based pricing assistant.
 *
 * This is NOT an AI service. It applies explicit, auditable rules to suggest
 * an opening discount for a surplus listing. The vendor always chooses the
 * final price. All outputs are labelled estimates.
 *
 * Rules (in order of application):
 *  1. Base discount band by food category (perishability).
 *  2. Time pressure: less time before the collection deadline raises the
 *     discount so food is more likely to be reserved.
 *  3. Stock pressure: larger unsold quantities raise the discount.
 *  4. Optional vendor urgency boosts the discount one band.
 *  5. Clamp: never below the minimum sensible discount, never above 70%
 *     (a free-giveaway signals quality problems), and the resulting price is
 *     rounded to sensible RM increments and can never exceed the original
 *     price or go below RM 1.
 */

import type { FoodCategory } from './types'

export interface SmartPricingInput {
  foodCategory: FoodCategory
  originalPrice: number
  quantityAvailable: number
  /** Whole hours remaining until the collection deadline (>= 0). */
  hoursRemaining: number
  /** Optional vendor-selected urgency. */
  urgency?: 'normal' | 'high' | 'critical'
}

export interface SmartPricingSuggestion {
  recommendedPrice: number
  discountPercent: number
  savingsPerUnit: number
  /** Short human-readable reason chain. */
  explanation: string
  /** Alternative price options, e.g. gentler / more aggressive. */
  alternatives: { label: string; price: number; discountPercent: number }[]
  /** True when only general rules applied (no real sales history exists). */
  ruleBasedOnly: true
}

/** Base discount bands by category perishability. */
const BASE_DISCOUNT: Record<FoodCategory, number> = {
  prepared_meals: 40, // highly perishable, same-day consumption
  bakery: 45, // end-of-day freshness drops fast
  desserts: 35,
  drinks: 30,
  produce: 35,
  groceries: 25, // dry/chilled goods keep longer
}

const MIN_DISCOUNT = 20
const MAX_DISCOUNT = 70
const MIN_PRICE_RM = 1

function clampDiscount(pct: number): number {
  return Math.max(MIN_DISCOUNT, Math.min(MAX_DISCOUNT, pct))
}

function roundPriceRM(pct: number, originalPrice: number): number {
  const raw = originalPrice * (1 - pct / 100)
  // Round UP to the nearest 50 sen so vendors never lose the extra 10 sen,
  // and never drop below the RM 1 floor.
  return Math.max(MIN_PRICE_RM, Math.ceil(raw * 20) / 20)
}

export function recommendPrice(input: SmartPricingInput): SmartPricingSuggestion {
  const { foodCategory, originalPrice, quantityAvailable, hoursRemaining } = input
  const reasons: string[] = []

  let discount = BASE_DISCOUNT[foodCategory] ?? 30
  reasons.push(
    `${foodCategory.replace('_', ' ')} typically starts at a ${discount}% opening discount`,
  )

  // Time pressure.
  let timeBand: string
  if (hoursRemaining <= 2) {
    discount += 20
    timeBand = 'less than 2 hours to the deadline'
  } else if (hoursRemaining <= 6) {
    discount += 12
    timeBand = 'under 6 hours to the deadline'
  } else if (hoursRemaining <= 24) {
    discount += 5
    timeBand = 'about a day to the deadline'
  } else {
    timeBand = 'more than a day to the deadline — no urgency boost'
  }
  if (discount > BASE_DISCOUNT[foodCategory] + 5) {
    reasons.push(`+ urgency from ${timeBand}`)
  }

  // Stock pressure.
  if (quantityAvailable >= 20) {
    discount += 10
    reasons.push(`+ large stock (${quantityAvailable} portions to move)`)
  } else if (quantityAvailable >= 10) {
    discount += 5
    reasons.push(`+ moderate stock (${quantityAvailable} portions)`)
  }

  // Vendor-selected urgency.
  if (input.urgency === 'critical') {
    discount += 10
    reasons.push('+ you marked this as critical to clear today')
  } else if (input.urgency === 'high') {
    discount += 5
    reasons.push('+ you marked this as high urgency')
  }

  discount = clampDiscount(discount)
  const price = roundPriceRM(discount, originalPrice)
  // Recompute the actual achieved discount after RM rounding.
  const achievedPct = Math.round((1 - price / originalPrice) * 100)
  const savingsPerUnit = Math.max(0, Math.round((originalPrice - price) * 100) / 100)

  const alternatives = [
    { label: 'Gentler — recover more revenue', pct: clampDiscount(discount - 10) },
    { label: 'Recommended', pct: discount },
    { label: 'Faster — clearer faster', pct: clampDiscount(discount + 10) },
  ].map((a) => {
    const p = roundPriceRM(a.pct, originalPrice)
    return {
      label: a.label,
      price: p,
      discountPercent: Math.round((1 - p / originalPrice) * 100),
    }
  })

  return {
    recommendedPrice: price,
    discountPercent: achievedPct,
    savingsPerUnit,
    explanation: `Rule-based estimate: ${reasons.join('; ')}. Final price is your choice — this is guidance, not a requirement.`,
    alternatives,
    ruleBasedOnly: true,
  }
}

/** Whole hours between now and a deadline, floored at 0. */
export function hoursUntil(iso: string): number {
  return Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 3_600_000))
}
