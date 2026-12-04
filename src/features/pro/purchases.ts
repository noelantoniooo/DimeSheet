// Thin platform adapter over RevenueCat.
//
// - On Android/iOS the native @revenuecat/purchases-capacitor SDK handles Play
//   Billing, receipts, restore, and entitlement caching.
// - On web/Electron every function is a no-op; the UI keeps working and shows
//   the Pro features as locked. Pro is an Android purchase in v1.
//
// The rest of the app only imports this module, so swapping providers later
// does not touch the UI.

import { Capacitor } from '@capacitor/core'
import type {
  CustomerInfo,
  PurchasesOfferings,
  PurchasesPackage,
} from '@revenuecat/purchases-capacitor'
import {
  PRO_ENTITLEMENT_ID,
  type BillingPlatform,
  type Entitlement,
  type ProPlan,
} from './entitlements'

const ANDROID_API_KEY = import.meta.env.VITE_REVENUECAT_ANDROID_API_KEY as
  | string
  | undefined
const IOS_API_KEY = import.meta.env.VITE_REVENUECAT_IOS_API_KEY as
  | string
  | undefined

let configured = false
let configuring: Promise<boolean> | null = null

export function billingPlatform(): BillingPlatform {
  const platform = Capacitor.getPlatform()
  if (platform === 'android' || platform === 'ios') return platform
  // Electron reports as web to Capacitor; detect it so copy can stay accurate.
  if (
    typeof navigator !== 'undefined' &&
    navigator.userAgent.toLowerCase().includes('electron')
  ) {
    return 'desktop'
  }
  return 'web'
}

export function isBillingSupported(): boolean {
  const platform = billingPlatform()
  return platform === 'android' || platform === 'ios'
}

export function hasBillingKey(): boolean {
  return billingPlatform() === 'ios' ? Boolean(IOS_API_KEY) : Boolean(ANDROID_API_KEY)
}

function apiKeyForPlatform(): string | undefined {
  return billingPlatform() === 'ios' ? IOS_API_KEY : ANDROID_API_KEY
}

/**
 * Configure RevenueCat once. Returns false when this platform has no billing
 * (web/desktop) or no API key has been provided yet.
 */
export async function configurePurchases(): Promise<boolean> {
  if (configured) return true
  if (!isBillingSupported()) return false
  const apiKey = apiKeyForPlatform()
  if (!apiKey) return false
  if (configuring) return configuring

  configuring = (async () => {
    try {
      const { Purchases } = await import('@revenuecat/purchases-capacitor')
      await Purchases.configure({ apiKey })
      configured = true
      return true
    } catch (err) {
      console.warn('[pro] RevenueCat configure failed', err)
      return false
    } finally {
      configuring = null
    }
  })()
  return configuring
}

function planFromProductId(productId: string | undefined): ProPlan {
  const id = (productId ?? '').toLowerCase()
  if (id.includes('lifetime') || id.includes('founding')) return 'lifetime'
  if (id.includes('annual') || id.includes('yearly')) return 'annual'
  if (id.includes('monthly')) return 'monthly'
  // A lifetime entitlement has no expiration date; anything else is most
  // likely an older/unmapped subscription. Treat it as Pro and let expiry win.
  return 'lifetime'
}

/** Map a RevenueCat CustomerInfo snapshot into our local cache shape. */
export function customerInfoToEntitlement(info: CustomerInfo): Entitlement {
  const platform = billingPlatform()
  const active = info.entitlements.active[PRO_ENTITLEMENT_ID]
  if (!active?.isActive) {
    return {
      tier: 'free',
      plan: null,
      lastVerifiedAt: Date.now(),
      platform,
      source: 'revenuecat',
    }
  }
  return {
    tier: 'pro',
    plan: planFromProductId(active.productIdentifier),
    productId: active.productIdentifier,
    expiresAt: active.expirationDate ?? null,
    lastVerifiedAt: Date.now(),
    platform,
    source: 'revenuecat',
  }
}

export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  if (!configured) return null
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor')
    const { customerInfo } = await Purchases.getCustomerInfo()
    return customerInfo
  } catch (err) {
    console.warn('[pro] getCustomerInfo failed', err)
    return null
  }
}

export async function getCurrentOffering(): Promise<PurchasesOfferings['current']> {
  if (!configured) return null
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor')
    const offerings = await Purchases.getOfferings()
    return offerings.current
  } catch (err) {
    console.warn('[pro] getOfferings failed', err)
    return null
  }
}

export async function purchasePackage(
  aPackage: PurchasesPackage,
): Promise<CustomerInfo> {
  const { Purchases } = await import('@revenuecat/purchases-capacitor')
  const { customerInfo } = await Purchases.purchasePackage({ aPackage })
  return customerInfo
}

export async function restorePurchases(): Promise<CustomerInfo> {
  const { Purchases } = await import('@revenuecat/purchases-capacitor')
  const { customerInfo } = await Purchases.restorePurchases()
  return customerInfo
}

/** Subscribe to purchases made elsewhere (renewal, refund, family sharing). */
export async function subscribeToCustomerInfo(
  listener: (info: CustomerInfo) => void,
): Promise<() => void> {
  if (!configured) return () => {}
  const { Purchases } = await import('@revenuecat/purchases-capacitor')
  const callbackId = await Purchases.addCustomerInfoUpdateListener(listener)
  return () => {
    void Purchases.removeCustomerInfoUpdateListener({
      listenerToRemove: callbackId,
    })
  }
}

/** Fallback display prices when the store offering cannot be loaded. */
export const FALLBACK_PRICES: Record<ProPlan, { price: string; period: string }> = {
  monthly: { price: '$2.99', period: '/ month' },
  annual: { price: '$19.99', period: '/ year' },
  lifetime: { price: '$49.99', period: 'one time' },
  founding: { price: 'Free', period: 'founding member' },
  dev: { price: 'Free', period: 'developer' },
}
