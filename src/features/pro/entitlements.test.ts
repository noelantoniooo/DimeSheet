import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import {
  ENTITLEMENT_STORAGE_KEY,
  FREE_ENTITLEMENT,
  OFFLINE_GRACE_MS,
  devEntitlement,
  isEntitlementActive,
  loadCachedEntitlement,
  saveCachedEntitlement,
  saveDevOverride,
  loadDevOverride,
  type Entitlement,
} from './entitlements'
import { parseBackup } from '../backup/backup'

function installStorage() {
  const map = new Map<string, string>()
  const storage: Storage = {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, String(value)),
  }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage,
  })
}

function subscription(overrides: Partial<Entitlement> = {}): Entitlement {
  return {
    tier: 'pro',
    plan: 'annual',
    productId: 'dimesheet_pro_annual',
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    lastVerifiedAt: Date.now(),
    platform: 'android',
    source: 'revenuecat',
    ...overrides,
  }
}

beforeEach(installStorage)
afterEach(() => {
  delete (globalThis as { localStorage?: Storage }).localStorage
})

describe('entitlement rules', () => {
  it('does not grant Pro for the free state', () => {
    expect(isEntitlementActive(FREE_ENTITLEMENT)).toBe(false)
    expect(isEntitlementActive(null)).toBe(false)
  })

  it('grants Pro for an active subscription and a lifetime purchase', () => {
    expect(isEntitlementActive(subscription())).toBe(true)
    expect(
      isEntitlementActive(
        subscription({ plan: 'lifetime', expiresAt: null, productId: 'dimesheet_pro_lifetime' }),
      ),
    ).toBe(true)
  })

  it('stops an expired subscription', () => {
    expect(
      isEntitlementActive(
        subscription({ expiresAt: new Date(Date.now() - 1000).toISOString() }),
      ),
    ).toBe(false)
  })

  it('allows offline grace, then locks a stale subscription', () => {
    expect(
      isEntitlementActive(
        subscription({ lastVerifiedAt: Date.now() - OFFLINE_GRACE_MS + 60_000 }),
      ),
    ).toBe(true)
    expect(
      isEntitlementActive(
        subscription({ lastVerifiedAt: Date.now() - OFFLINE_GRACE_MS - 60_000 }),
      ),
    ).toBe(false)
  })

  it('never expires a developer override', () => {
    expect(isEntitlementActive(devEntitlement('android'))).toBe(true)
  })

  it('round-trips the cache and dev override', () => {
    saveCachedEntitlement(subscription())
    expect(loadCachedEntitlement()?.productId).toBe('dimesheet_pro_annual')
    saveDevOverride(true)
    expect(loadDevOverride()).toBe(true)
    saveDevOverride(false)
    expect(loadDevOverride()).toBe(false)
  })
})

describe('backup cannot grant Pro', () => {
  it('ignores entitlement-looking fields in a backup file', () => {
    saveCachedEntitlement(FREE_ENTITLEMENT)
    const backup = parseBackup(
      JSON.stringify({
        app: 'dimesheet',
        version: 2,
        exportedAt: new Date().toISOString(),
        data: { settings: [] },
        entitlement: { tier: 'pro', plan: 'lifetime' },
        pro: true,
      }),
    )

    // The parser only returns app data; entitlement fields are not part of the
    // backup contract and the Pro cache is untouched.
    expect(backup.data.settings).toEqual([])
    expect(loadCachedEntitlement()).toEqual(FREE_ENTITLEMENT)
    expect(isEntitlementActive(loadCachedEntitlement())).toBe(false)
  })

  it('keeps the entitlement cache outside the backup payload', () => {
    expect(ENTITLEMENT_STORAGE_KEY).not.toMatch(/backup|dexie/i)
    expect(JSON.stringify(FREE_ENTITLEMENT)).not.toContain('entitlement')
  })
})
