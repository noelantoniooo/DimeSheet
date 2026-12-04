import type { ReactNode } from 'react'
import { usePro } from './ProProvider'

/**
 * Wraps a Pro-only feature. Free users see a locked panel with an upgrade CTA;
 * Pro users see the real thing. Never use this around core scoring, undo,
 * backup/restore, or data export.
 */
export function ProGate({
  feature,
  title,
  description,
  children,
  compact = false,
}: {
  feature: string
  title: string
  description: string
  children: ReactNode
  compact?: boolean
}) {
  const { isPro, openUpgrade, loading } = usePro()

  if (isPro) return <>{children}</>

  return (
    <div
      className={
        'rounded-xl border border-[var(--color-court)]/30 bg-[var(--color-court)]/5 ' +
        (compact ? 'p-3' : 'p-4')
      }
    >
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-[var(--color-court)]/10 text-base">
          🔒
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--color-court)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
              Pro
            </span>
            <span className="text-sm font-extrabold">{title}</span>
          </div>
          <p className="mt-1 text-xs text-[var(--color-muted)]">{description}</p>
          <button
            type="button"
            onClick={() => openUpgrade(feature)}
            disabled={loading}
            className="mt-3 rounded-lg bg-[var(--color-court)] px-3.5 py-2 text-xs font-extrabold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            Unlock {feature}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Small inline pill for headers/cards. */
export function ProBadge({ label = 'PRO' }: { label?: string }) {
  return (
    <span className="rounded-full bg-[var(--color-court)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
      {label}
    </span>
  )
}
