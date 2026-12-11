// Pro entitlement cache and feature rules.
//
// IMPORTANT: this is stored in localStorage, deliberately OUTSIDE the Dexie
// database and OUTSIDE the JSON backup file. Restoring a backup must never be
// able to grant Pro. See entitlements.test.ts.

export type ProTier = 'free' | 'pro'
export type ProPlan = 'monthly' | 'annual' | 'lifetime' | 'founding' | 'dev'
export type EntitlementSource = 'revenuecat' | 'dev' | 'license'
export type BillingPlatform = 'android' | 'ios' | 'web' | 'desktop'

export interface Entitlement {
  tier: ProTier
  plan: ProPlan | null
  productId?: string
  /** ISO date for subscriptions; null/undefined means it does not expire. */
  expiresAt?: string | null
  /** Epoch ms of the last successful RevenueCat/Play verification. */
  lastVerifiedAt: number
  platform: BillingPlatform
  source: EntitlementSource
}

export const ENTITLEMENT_STORAGE_KEY = 'dimesheet.entitlement.v1'
export const DEV_OVERRIDE_STORAGE_KEY = 'dimesheet.dev-pro.v1'

/** How long a cached subscription keeps working without an online check. */
export const OFFLINE_GRACE_MS = 14 * 24 * 60 * 60 * 1000

/** RevenueCat entitlement identifier — must match the dashboard exactly. */
export const PRO_ENTITLEMENT_ID = 'pro'

/** Play product IDs. Keep these in sync with docs/PRO-SETUP.md. */
export const PRO_PRODUCT_IDS = {
  monthly: 'dimesheet_pro_monthly',
  annual: 'dimesheet_pro_annual',
  lifetime: 'dimesheet_pro_lifetime',
} as const

export const FREE_ENTITLEMENT: Entitlement = {
  tier: 'free',
  plan: null,
  productId: undefined,
  expiresAt: null,
  lastVerifiedAt: 0,
  platform: 'web',
  source: 'revenuecat',
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function loadCachedEntitlement(): Entitlement | null {
  const storage = safeLocalStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(ENTITLEMENT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Entitlement>
    if (parsed.tier !== 'pro' && parsed.tier !== 'free') return null
    return {
      tier: parsed.tier,
      plan: parsed.plan ?? null,
      productId: parsed.productId,
      expiresAt: parsed.expiresAt ?? null,
      lastVerifiedAt:
        typeof parsed.lastVerifiedAt === 'number' ? parsed.lastVerifiedAt : 0,
      platform: parsed.platform ?? 'web',
      source: parsed.source ?? 'revenuecat',
    }
  } catch {
    return null
  }
}

export function saveCachedEntitlement(entitlement: Entitlement): void {
  safeLocalStorage()?.setItem(
    ENTITLEMENT_STORAGE_KEY,
    JSON.stringify(entitlement),
  )
}

export function clearCachedEntitlement(): void {
  safeLocalStorage()?.removeItem(ENTITLEMENT_STORAGE_KEY)
}

export function loadDevOverride(): boolean {
  return safeLocalStorage()?.getItem(DEV_OVERRIDE_STORAGE_KEY) === '1'
}

export function saveDevOverride(enabled: boolean): void {
  const storage = safeLocalStorage()
  if (!storage) return
  if (enabled) storage.setItem(DEV_OVERRIDE_STORAGE_KEY, '1')
  else storage.removeItem(DEV_OVERRIDE_STORAGE_KEY)
}

export function devEntitlement(platform: BillingPlatform = 'web'): Entitlement {
  return {
    tier: 'pro',
    plan: 'dev',
    lastVerifiedAt: Date.now(),
    platform,
    source: 'dev',
  }
}

/**
 * Whether a cached entitlement currently grants Pro.
 *
 * - `free` never does.
 * - Dev overrides never expire.
 * - Lifetime purchases (no expiry) stay active.
 * - Subscriptions stop at their expiry date.
 * - Cached subscriptions also need a verification newer than the offline
 *   grace window, so a refunded subscription eventually locks again.
 */
export function isEntitlementActive(
  entitlement: Entitlement | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!entitlement || entitlement.tier !== 'pro') return false
  if (entitlement.source === 'dev') return true
  if (entitlement.expiresAt) {
    const expires = Date.parse(entitlement.expiresAt)
    if (Number.isNaN(expires) || expires <= now) return false
  }
  if (entitlement.lastVerifiedAt <= 0) return false
  if (entitlement.expiresAt && now - entitlement.lastVerifiedAt > OFFLINE_GRACE_MS) {
    return false
  }
  return true
}

/** Human-readable status for the Settings card. */
export function describePlan(entitlement: Entitlement): string {
  if (!isEntitlementActive(entitlement)) return 'Free'
  switch (entitlement.plan) {
    case 'monthly':
      return 'Pro Monthly'
    case 'annual':
      return 'Pro Annual'
    case 'lifetime':
      return 'Pro Lifetime'
    case 'founding':
      return 'Founding Pro'
    case 'dev':
      return 'Pro (developer override)'
    default:
      return 'Pro'
  }
}

/** The value bullets used by the upgrade sheet and locked cards. */
export const PRO_FEATURES: { title: string; detail: string }[] = [
  {
    title: 'Live share',
    detail: 'Send a read-only scoreboard link to parents and fans. No app needed.',
  },
  {
    title: 'Advanced stats',
    detail: 'Per-game rates, assist-to-turnover ratio, scoring share, and more.',
  },
  {
    title: 'Standings',
    detail: 'Win-loss records, points for/against, differential, and streaks.',
  },
  {
    title: 'Automatic snapshots',
    detail: 'Local restore points so a bad edit never costs you a season.',
  },
  {
    title: 'Season reports',
    detail: 'Multi-page PDFs for standings, leaders, and team pages.',
  },
  {
    title: 'Ad-free',
    detail: 'No banners while you manage your league.',
  },
]
