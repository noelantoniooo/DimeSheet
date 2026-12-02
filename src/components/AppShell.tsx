import { useEffect } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { DEFAULT_ACCENT, useSettings } from '../features/settings/settings'

/** App frame: a compact scoreboard-style top bar + the routed screen.
 *  Also applies the league's configurable accent color and logo. */
export function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const atRoot = location.pathname === '/'
  const settings = useSettings()

  // Apply a custom accent only when the user has chosen one, so the curated
  // light/dark brand-maroon defaults stay intact otherwise.
  useEffect(() => {
    const root = document.documentElement
    if (settings.accent && settings.accent.toLowerCase() !== DEFAULT_ACCENT) {
      root.style.setProperty('--color-court', settings.accent)
    } else {
      root.style.removeProperty('--color-court')
    }
  }, [settings.accent])

  // Light/dark: 'system' follows the OS (no attribute); light/dark force it.
  useEffect(() => {
    const root = document.documentElement
    if (settings.themeMode === 'light' || settings.themeMode === 'dark') {
      root.setAttribute('data-theme', settings.themeMode)
    } else {
      root.removeAttribute('data-theme')
    }
  }, [settings.themeMode])

  return (
    <div className="min-h-full flex flex-col">
      <header
        className="sticky top-0 z-10 border-b border-[var(--color-line)] bg-[var(--color-surface)]/90 backdrop-blur"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div
          className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3"
          style={{
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          {!atRoot && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Back"
              className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-[var(--color-line)] text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
            >
              ←
            </button>
          )}
          {settings.logoDataUrl ? (
            <img
              src={settings.logoDataUrl}
              alt={`${settings.leagueName} logo`}
              className="h-9 w-9 flex-none rounded-lg object-cover"
            />
          ) : (
            <div className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-[var(--color-court)] text-lg text-white">
              🏀
            </div>
          )}
          <div className="leading-tight">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--color-court)]">
              {settings.leagueName}
            </div>
            <div className="text-sm font-bold">Stats</div>
          </div>

          <Link
            to="/help"
            aria-label="Help"
            className="ml-auto grid h-8 w-8 flex-none place-items-center rounded-lg border border-[var(--color-line)] text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
          >
            ?
          </Link>
          <Link
            to="/settings"
            aria-label="Settings"
            className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-[var(--color-line)] text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
          >
            ⚙
          </Link>
        </div>
      </header>

      <main
        className="mx-auto w-full max-w-3xl flex-1 px-4 py-5"
        style={{
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
          paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
        }}
      >
        <Outlet />
      </main>
    </div>
  )
}
