import { useEffect, useMemo, useState } from 'react'
import type { PurchasesPackage } from '@revenuecat/purchases-capacitor'
import { PRO_FEATURES, PRO_PRODUCT_IDS } from './entitlements'
import { FALLBACK_PRICES } from './purchases'
import { usePro } from './ProProvider'
import { ProBadge } from './ProGate'

type PlanKey = 'monthly' | 'annual' | 'lifetime'

const PLAN_META: Record<
  PlanKey,
  { label: string; note: string; productId: string; badge?: string }
> = {
  monthly: {
    label: 'Monthly',
    note: 'Cancel anytime',
    productId: PRO_PRODUCT_IDS.monthly,
  },
  annual: {
    label: 'Annual',
    note: 'Best value',
    productId: PRO_PRODUCT_IDS.annual,
    badge: 'SAVE 33%',
  },
  lifetime: {
    label: 'Lifetime',
    note: 'One payment · launch offer',
    productId: PRO_PRODUCT_IDS.lifetime,
  },
}

const PLAN_ORDER: PlanKey[] = ['monthly', 'annual', 'lifetime']

/** Global upgrade sheet. Rendered once, next to the router. */
export function UpgradeSheet() {
  const {
    upgradeOpen,
    upgradeFeature,
    closeUpgrade,
    isPro,
    entitlement,
    offering,
    purchase,
    restore,
    error,
    platform,
    billingAvailable,
  } = usePro()
  const [selected, setSelected] = useState<PlanKey>('annual')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!upgradeOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeUpgrade()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [upgradeOpen, closeUpgrade])

  useEffect(() => {
    if (upgradeOpen) setNote('')
  }, [upgradeOpen])

  const plans = useMemo(() => {
    const packageFor = (key: PlanKey): PurchasesPackage | null => {
      if (!offering) return null
      const meta = PLAN_META[key]
      const byProduct =
        offering.availablePackages.find((p) =>
          p.product.identifier.startsWith(meta.productId),
        ) ?? null
      if (key === 'monthly') return offering.monthly ?? byProduct
      if (key === 'annual') return offering.annual ?? byProduct
      return offering.lifetime ?? byProduct
    }
    return PLAN_ORDER.map((key) => {
      const pkg = packageFor(key)
      const meta = PLAN_META[key]
      return {
        key,
        ...meta,
        pkg,
        price: pkg?.product.priceString ?? FALLBACK_PRICES[key].price,
        period: pkg ? '' : FALLBACK_PRICES[key].period,
      }
    })
  }, [offering])

  if (!upgradeOpen) return null

  const selectedPlan = plans.find((p) => p.key === selected)
  const canBuy = billingAvailable && Boolean(selectedPlan?.pkg)
  const isStore = platform === 'android' || platform === 'ios'

  async function onPurchase() {
    if (!selectedPlan?.pkg) return
    setBusy(true)
    setNote('')
    await purchase(selectedPlan.pkg)
    setBusy(false)
  }

  async function onRestore() {
    setBusy(true)
    setNote('')
    const result = await restore()
    setBusy(false)
    if (result === 'restored') setNote('Purchases restored. Pro is active.')
    else if (result === 'none') setNote('No previous Pro purchase was found.')
    else if (result === 'unavailable')
      setNote('Restore is available in the Android app.')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={closeUpgrade}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="DimeSheet Pro"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-2xl sm:rounded-2xl"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ProBadge />
              <span className="text-lg font-extrabold">DimeSheet Pro</span>
            </div>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {upgradeFeature
                ? `Unlock ${upgradeFeature} and every other Pro feature.`
                : 'Run your league like a pro.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeUpgrade}
            aria-label="Close"
            className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-[var(--color-line)] text-[var(--color-muted)]"
          >
            ✕
          </button>
        </div>

        {isPro ? (
          <div className="mt-5 rounded-xl border border-[var(--color-good)]/30 bg-[var(--color-good)]/10 p-4 text-sm">
            <div className="font-extrabold text-[var(--color-good)]">
              Pro is active
            </div>
            <p className="mt-1 text-[var(--color-muted)]">
              {entitlement.plan === 'lifetime' || entitlement.plan === 'founding'
                ? 'Your lifetime purchase never expires.'
                : 'Thanks for supporting DimeSheet. You can manage billing in Google Play.'}
            </p>
          </div>
        ) : (
          <>
            <ul className="mt-4 flex flex-col gap-2.5">
              {PRO_FEATURES.map((f) => (
                <li key={f.title} className="flex gap-2.5">
                  <span className="mt-0.5 text-[var(--color-good)]">✓</span>
                  <div>
                    <div className="text-sm font-bold">{f.title}</div>
                    <div className="text-xs text-[var(--color-muted)]">{f.detail}</div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-col gap-2">
              {plans.map((plan) => {
                const active = selected === plan.key
                return (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => setSelected(plan.key)}
                    className={
                      'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition ' +
                      (active
                        ? 'border-[var(--color-court)] bg-[var(--color-court)]/5'
                        : 'border-[var(--color-line)]')
                    }
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold">{plan.label}</span>
                        {plan.badge && (
                          <span className="rounded-full bg-[var(--color-good)]/15 px-2 py-0.5 text-[10px] font-extrabold text-[var(--color-good)]">
                            {plan.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--color-muted)]">
                        {plan.note}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-extrabold">{plan.price}</div>
                      {plan.period && (
                        <div className="text-[10px] text-[var(--color-muted)]">
                          {plan.period}
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {!canBuy && (
              <p className="mt-3 rounded-lg bg-[var(--color-surface2)] px-3 py-2 text-xs text-[var(--color-muted)]">
                {isStore
                  ? 'The store is not available yet. Add the RevenueCat API key and products to enable purchases.'
                  : 'Pro is purchased in the Android app. This build stays free, and desktop licensing is separate.'}
              </p>
            )}

            <button
              type="button"
              onClick={() => void onPurchase()}
              disabled={!canBuy || busy}
              className="mt-4 w-full rounded-xl bg-[var(--color-court)] py-3 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? 'Working…' : `Continue with ${selectedPlan?.label ?? 'Pro'}`}
            </button>

            <div className="mt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => void onRestore()}
                disabled={busy || !isStore}
                className="text-xs font-bold text-[var(--color-court)] disabled:opacity-50"
              >
                Restore purchases
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    'https://play.google.com/store/account/subscriptions?package=com.dimesheet.app',
                    '_blank',
                    'noopener',
                  )
                }
                className="text-xs font-bold text-[var(--color-muted)]"
              >
                Manage subscription
              </button>
            </div>
          </>
        )}

        {note && (
          <p className="mt-3 text-xs font-semibold text-[var(--color-good)]">{note}</p>
        )}
        {error && (
          <p className="mt-3 text-xs font-semibold text-[var(--color-bad)]">{error}</p>
        )}

        <p className="mt-4 border-t border-[var(--color-line)] pt-3 text-[10px] leading-relaxed text-[var(--color-muted)]">
          Subscriptions renew automatically unless cancelled at least 24 hours before
          the end of the current period. Manage or cancel in Google Play. Lifetime
          access is a one-time purchase. Prices shown by Google Play may vary by
          country.
        </p>
      </div>
    </div>
  )
}
