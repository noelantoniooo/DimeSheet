import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { PurchasesOffering, PurchasesPackage } from '@revenuecat/purchases-capacitor'
import {
  FREE_ENTITLEMENT,
  clearCachedEntitlement,
  devEntitlement,
  isEntitlementActive,
  loadCachedEntitlement,
  loadDevOverride,
  saveCachedEntitlement,
  saveDevOverride,
  type BillingPlatform,
  type Entitlement,
} from './entitlements'
import {
  billingPlatform,
  configurePurchases,
  customerInfoToEntitlement,
  getCurrentOffering,
  getCustomerInfo,
  isBillingSupported,
  purchasePackage,
  restorePurchases,
  subscribeToCustomerInfo,
} from './purchases'

export type RestoreResult = 'restored' | 'none' | 'unavailable' | 'error'

interface ProContextValue {
  entitlement: Entitlement
  isPro: boolean
  loading: boolean
  billingAvailable: boolean
  platform: BillingPlatform
  offering: PurchasesOffering | null
  upgradeOpen: boolean
  upgradeFeature: string | null
  error: string | null
  openUpgrade: (feature?: string) => void
  closeUpgrade: () => void
  refresh: () => Promise<void>
  purchase: (aPackage: PurchasesPackage) => Promise<void>
  restore: () => Promise<RestoreResult>
  devOverride: boolean
  setDevOverride: (enabled: boolean) => void
}

const ProContext = createContext<ProContextValue | null>(null)

function messageFor(err: unknown): string {
  if (err && typeof err === 'object' && 'userCancelled' in err) {
    if ((err as { userCancelled?: boolean }).userCancelled) return ''
  }
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  if (err instanceof Error && err.message) return err.message
  return 'Could not complete the purchase. Please try again.'
}

export function ProProvider({ children }: { children: ReactNode }) {
  const platform = billingPlatform()
  const [cached, setCached] = useState<Entitlement>(
    () => loadCachedEntitlement() ?? FREE_ENTITLEMENT,
  )
  const [devOverride, setDevOverrideState] = useState<boolean>(() => loadDevOverride())
  const [loading, setLoading] = useState(true)
  const [billingAvailable, setBillingAvailable] = useState(false)
  const [offering, setOffering] = useState<PurchasesOffering | null>(null)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [upgradeFeature, setUpgradeFeature] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const entitlement = useMemo(
    () => (devOverride ? devEntitlement(platform) : cached),
    [cached, devOverride, platform],
  )
  const isPro = isEntitlementActive(entitlement)

  const apply = useCallback((next: Entitlement) => {
    setCached(next)
    saveCachedEntitlement(next)
  }, [])

  // Configure RevenueCat once and pull the current entitlement/offering.
  useEffect(() => {
    let cancelled = false
    let unsubscribe: (() => void) | undefined

    void (async () => {
      if (!isBillingSupported()) {
        setLoading(false)
        return
      }
      const ready = await configurePurchases()
      if (cancelled) return
      setBillingAvailable(ready)
      if (ready) {
        unsubscribe = await subscribeToCustomerInfo((info) => {
          if (!cancelled) apply(customerInfoToEntitlement(info))
        })
        const info = await getCustomerInfo()
        if (!cancelled && info) apply(customerInfoToEntitlement(info))
        const current = await getCurrentOffering()
        if (!cancelled) setOffering(current)
      }
      if (!cancelled) setLoading(false)
    })()

    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [apply])

  const refresh = useCallback(async () => {
    setError(null)
    const info = await getCustomerInfo()
    if (info) apply(customerInfoToEntitlement(info))
  }, [apply])

  const purchase = useCallback(
    async (aPackage: PurchasesPackage) => {
      setError(null)
      try {
        const info = await purchasePackage(aPackage)
        apply(customerInfoToEntitlement(info))
        setUpgradeOpen(false)
      } catch (err) {
        const message = messageFor(err)
        if (message) setError(message)
      }
    },
    [apply],
  )

  const restore = useCallback(async (): Promise<RestoreResult> => {
    setError(null)
    if (!isBillingSupported()) {
      setError('Purchases can only be restored in the Android app.')
      return 'unavailable'
    }
    try {
      const info = await restorePurchases()
      const next = customerInfoToEntitlement(info)
      apply(next)
      return isEntitlementActive(next) ? 'restored' : 'none'
    } catch (err) {
      setError(messageFor(err) || 'Could not restore purchases.')
      return 'error'
    }
  }, [apply])

  const openUpgrade = useCallback((feature?: string) => {
    setError(null)
    setUpgradeFeature(feature ?? null)
    setUpgradeOpen(true)
  }, [])

  const closeUpgrade = useCallback(() => setUpgradeOpen(false), [])

  const setDevOverride = useCallback(
    (enabled: boolean) => {
      saveDevOverride(enabled)
      setDevOverrideState(enabled)
      if (!enabled) {
        const stored = loadCachedEntitlement()
        setCached(stored ?? FREE_ENTITLEMENT)
        if (!stored) clearCachedEntitlement()
      }
    },
    [],
  )

  const value: ProContextValue = {
    entitlement,
    isPro,
    loading,
    billingAvailable,
    platform,
    offering,
    upgradeOpen,
    upgradeFeature,
    error,
    openUpgrade,
    closeUpgrade,
    refresh,
    purchase,
    restore,
    devOverride,
    setDevOverride,
  }

  return <ProContext.Provider value={value}>{children}</ProContext.Provider>
}

export function usePro(): ProContextValue {
  const ctx = useContext(ProContext)
  if (!ctx) throw new Error('usePro must be used inside <ProProvider>')
  return ctx
}
