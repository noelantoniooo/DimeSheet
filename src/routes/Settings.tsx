import { useEffect, useState } from 'react'
import {
  DEFAULT_ACCENT,
  saveSettings,
  useSettings,
} from '../features/settings/settings'
import {
  backupSummary,
  downloadBackup,
  exportAll,
  parseBackup,
  resetAllData,
  restoreAll,
  type BackupFile,
} from '../features/backup/backup'
import { isStoragePersisted, requestPersistentStorage } from '../lib/storage'
import { describePlan, PRO_FEATURES } from '../features/pro/entitlements'
import { ProBadge } from '../features/pro/ProGate'
import { usePro } from '../features/pro/ProProvider'

const SECTIONS = [
  { id: 'general', label: 'General' },
  { id: 'gameplay', label: 'Gameplay' },
  { id: 'backup', label: 'Backup' },
  { id: 'danger', label: 'Reset' },
] as const

// Downscale an uploaded logo to keep the stored data URL (and the DB) small.
function fileToDataUrl(file: File, max = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const w = Math.round(img.width * scale)
      const h = Math.round(img.height * scale)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) return reject(new Error('no canvas context'))
      ctx.drawImage(img, 0, 0, w, h)
      resolve(canvas.toDataURL('image/png'))
      URL.revokeObjectURL(img.src)
    }
    img.onerror = () => reject(new Error('could not load image'))
    img.src = URL.createObjectURL(file)
  })
}

// Configuration page (league-wide). Auto-saves each change.
export function Settings() {
  const settings = useSettings()
  const [name, setName] = useState(settings.leagueName)

  // Keep the local name field in sync if settings load after first render.
  useEffect(() => setName(settings.leagueName), [settings.leagueName])

  async function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const dataUrl = await fileToDataUrl(file)
    await saveSettings({ logoDataUrl: dataUrl })
    e.target.value = ''
  }

  const accent = settings.accent ?? DEFAULT_ACCENT

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          League-wide configuration. Changes save automatically on this device.
        </p>
      </div>

      <ProCard />

      <nav className="flex flex-wrap gap-1.5" aria-label="Settings sections">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() =>
              document
                .getElementById(s.id)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="rounded-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
          >
            {s.label}
          </button>
        ))}
      </nav>

      <Section id="general" title="General" hint="League identity and how the app looks.">
      {/* Branding */}
      <Card title="Branding">
        <Field label="League / organization name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => saveSettings({ leagueName: name.trim() || 'DimeSheet' })}
            className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
          />
        </Field>

        <Field label="Logo">
          <div className="flex items-center gap-3">
            {settings.logoDataUrl ? (
              <img
                src={settings.logoDataUrl}
                alt="Logo"
                className="h-14 w-14 rounded-lg border border-[var(--color-line)] object-cover"
              />
            ) : (
              <div className="grid h-14 w-14 place-items-center rounded-lg bg-[var(--color-court)] text-2xl text-white">
                🏀
              </div>
            )}
            <div className="flex flex-col gap-2">
              <label className="cursor-pointer rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]">
                Upload image
                <input
                  type="file"
                  accept="image/*"
                  onChange={onLogo}
                  className="hidden"
                />
              </label>
              {settings.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => saveSettings({ logoDataUrl: undefined })}
                  className="text-left text-xs font-semibold text-[var(--color-bad)]"
                >
                  Remove logo
                </button>
              )}
            </div>
          </div>
        </Field>
      </Card>

      {/* Appearance */}
      <Card title="Appearance">
        <div>
          <div className="mb-1.5 text-xs font-bold text-[var(--color-muted)]">
            Theme
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface2)] p-1">
            {(
              [
                ['system', 'System'],
                ['light', 'Light'],
                ['dark', 'Dark'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => saveSettings({ themeMode: mode })}
                className={
                  'rounded-lg px-3 py-2 text-sm font-bold transition ' +
                  (settings.themeMode === mode
                    ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]')
                }
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-muted)]">
            “System” follows your device’s light/dark setting.
          </p>
        </div>

        <div className="mt-1 text-xs font-bold text-[var(--color-muted)]">
          Accent colour
        </div>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={accent}
            onChange={(e) => saveSettings({ accent: e.target.value })}
            aria-label="Accent color"
            className="h-11 w-14 flex-none cursor-pointer rounded-lg border border-[var(--color-line)] bg-transparent"
          />
          <input
            value={accent}
            onChange={(e) => saveSettings({ accent: e.target.value })}
            className="tabular w-32 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
          />
          <button
            type="button"
            onClick={() => saveSettings({ accent: undefined })}
            className="rounded-lg border border-[var(--color-line)] px-3 py-2 text-xs font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
          >
            Default
          </button>
        </div>
        <p className="mt-2 text-xs text-[var(--color-muted)]">
          Recolors the whole app instantly. Tap “Default” to restore the theme
          color.
        </p>
      </Card>
      </Section>

      <Section id="gameplay" title="Gameplay" hint="Defaults for every new game — always overridable per game.">
      {/* Default rules */}
      <Card title="Default game rules">
        <p className="text-xs text-[var(--color-muted)]">
          Pre-filled into every new game (you can still override per game).
        </p>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Bonus at (team fouls)"
            value={settings.defaultFoulThreshold}
            min={1}
            onChange={(v) => saveSettings({ defaultFoulThreshold: v })}
          />
          <NumberField
            label="Foul out at (player fouls)"
            value={settings.maxFoulsPerPlayer}
            min={1}
            onChange={(v) => saveSettings({ maxFoulsPerPlayer: v })}
          />
          <NumberField
            label="Timeouts / qtr"
            value={settings.timeoutsPerQuarter}
            min={0}
            onChange={(v) => saveSettings({ timeoutsPerQuarter: v })}
          />
          <NumberField
            label="Quarters"
            value={settings.quarters}
            min={1}
            onChange={(v) => saveSettings({ quarters: v })}
          />
        </div>
      </Card>

      {/* Live screen behaviour */}
      <Card title="Substitutions">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={settings.enableSubstitutions}
            onChange={(e) => saveSettings({ enableSubstitutions: e.target.checked })}
            className="mt-0.5 h-5 w-5 flex-none accent-[var(--color-court)]"
          />
          <span className="text-sm">
            <span className="font-bold">Track who's on the court</span>
            <span className="block text-xs text-[var(--color-muted)]">
              When on, the live screen shows only the 5 players on court per team
              with a Sub button — cleaner during tallying. When off, every
              available player is listed.
            </span>
          </span>
        </label>
      </Card>
      </Section>

      <Section id="backup" title="Backup & restore" hint="Keep a copy of the league or move it to another device.">
        <BackupCard />
      </Section>

      <Section id="danger" title="Danger zone" hint="Irreversible actions. Export a backup first.">
        <DangerZone />
      </Section>
    </section>
  )
}

function ProCard() {
  const {
    isPro,
    entitlement,
    loading,
    openUpgrade,
    restore,
    platform,
    devOverride,
    setDevOverride,
  } = usePro()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const devTools = import.meta.env.DEV || import.meta.env.VITE_PRO_DEV_TOOLS === '1'
  const isStore = platform === 'android' || platform === 'ios'

  async function onRestore() {
    setBusy(true)
    setMsg('')
    const result = await restore()
    setBusy(false)
    if (result === 'restored') setMsg('Purchases restored. Pro is active.')
    else if (result === 'none') setMsg('No previous Pro purchase was found.')
    else if (result === 'unavailable') setMsg('Restore is available in the Android app.')
  }

  return (
    <Card title="DimeSheet Pro">
      <div className="flex flex-wrap items-center gap-2">
        {isPro ? <ProBadge /> : (
          <span className="rounded-full bg-[var(--color-surface2)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--color-muted)]">
            Free
          </span>
        )}
        <span className="text-sm font-bold">
          {loading && !isPro ? 'Checking purchases…' : describePlan(entitlement)}
        </span>
      </div>

      {isPro ? (
        <p className="text-xs text-[var(--color-muted)]">
          {entitlement.plan === 'lifetime' || entitlement.plan === 'founding'
            ? 'Lifetime access — thank you for supporting DimeSheet.'
            : entitlement.expiresAt
              ? `Active until ${new Date(entitlement.expiresAt).toLocaleDateString()}.`
              : 'Your Pro features are active on this device.'}
        </p>
      ) : (
        <>
          <p className="text-xs text-[var(--color-muted)]">
            Unlock the organizer toolkit. Manual backup, CSV/PDF export, live scoring,
            and every current feature stay free.
          </p>
          <ul className="flex flex-col gap-1.5">
            {PRO_FEATURES.map((f) => (
              <li key={f.title} className="flex gap-2 text-xs">
                <span className="text-[var(--color-good)]">✓</span>
                <span>
                  <b>{f.title}</b>
                  <span className="text-[var(--color-muted)]"> — {f.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => openUpgrade()}
          className="rounded-lg bg-[var(--color-court)] px-4 py-2 text-sm font-bold text-white transition hover:brightness-110"
        >
          {isPro ? 'View Pro status' : 'Upgrade to Pro'}
        </button>
        {isStore && (
          <button
            type="button"
            onClick={() => void onRestore()}
            disabled={busy}
            className="rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)] disabled:opacity-60"
          >
            {busy ? 'Restoring…' : 'Restore purchases'}
          </button>
        )}
      </div>

      {msg && <p className="text-xs font-semibold text-[var(--color-good)]">{msg}</p>}

      {devTools && (
        <label className="flex items-center gap-2 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-muted)]">
          <input
            type="checkbox"
            checked={devOverride}
            onChange={(e) => setDevOverride(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-court)]"
          />
          Developer: force Pro on this device
        </label>
      )}
    </Card>
  )
}

function DangerZone() {
  const [confirming, setConfirming] = useState(false)

  async function doReset() {
    await resetAllData()
    setConfirming(false)
    window.location.assign('/')
  }

  return (
    <Card title="Reset app data">
      <p className="text-xs text-[var(--color-muted)]">
        Permanently deletes <b>all</b> seasons, teams, players, games, and
        settings on this device. Export a backup first if you might want it back.
      </p>
      {confirming ? (
        <div className="flex flex-col gap-2 rounded-lg border border-[var(--color-bad)] bg-[var(--color-bad)]/10 p-3">
          <span className="text-sm font-semibold">
            Delete everything and start fresh? This can’t be undone.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-lg px-3 py-2 text-sm font-bold text-[var(--color-muted)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={doReset}
              className="rounded-lg bg-[var(--color-bad)] px-4 py-2 text-sm font-extrabold text-white"
            >
              Yes, erase all data
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="self-start rounded-lg border border-[var(--color-bad)] px-4 py-2 text-sm font-bold text-[var(--color-bad)] transition hover:bg-[var(--color-bad)]/10"
        >
          Reset app data…
        </button>
      )}
    </Card>
  )
}

function BackupCard() {
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    isStoragePersisted().then(setPersisted)
  }, [])

  async function onExport() {
    await downloadBackup(await exportAll())
    setMsg('Backup exported.')
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setPending(parseBackup(await file.text()))
      setMsg('')
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not read that file.')
    }
  }

  async function confirmRestore() {
    if (!pending) return
    await restoreAll(pending)
    setPending(null)
    setMsg('Data restored. Reloading…')
    setTimeout(() => window.location.assign('/'), 600)
  }

  return (
    <Card title="Backup &amp; Restore">
      <p className="text-xs text-[var(--color-muted)]">
        Your data lives on this device. Export it to one file to keep it safe or
        move it to another laptop or phone — then Restore there.
      </p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onExport}
          className="flex-1 rounded-lg bg-[var(--color-court)] px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
        >
          ⬇ Export all data (.json)
        </button>
        <label className="flex-1 cursor-pointer rounded-lg border border-[var(--color-line)] px-4 py-2.5 text-center text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]">
          ⬆ Restore from file
          <input
            type="file"
            accept="application/json,.json"
            onChange={onPickFile}
            className="hidden"
          />
        </label>
      </div>

      {pending && (
        <div className="flex flex-col gap-2 rounded-lg border border-[var(--color-bad)] bg-[var(--color-bad)]/10 p-3">
          <span className="text-sm font-semibold">
            Restore this backup? It <b>replaces all</b> current data on this
            device.
          </span>
          <span className="text-xs text-[var(--color-muted)]">
            Contains: {backupSummary(pending)} · exported{' '}
            {pending.exportedAt?.slice(0, 10)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPending(null)}
              className="rounded-lg px-3 py-2 text-sm font-bold text-[var(--color-muted)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmRestore}
              className="rounded-lg bg-[var(--color-bad)] px-4 py-2 text-sm font-extrabold text-white"
            >
              Yes, replace &amp; restore
            </button>
          </div>
        </div>
      )}

      {msg && <p className="text-xs font-semibold text-[var(--color-good)]">{msg}</p>}

      <div className="flex items-center justify-between border-t border-[var(--color-line)] pt-3 text-xs">
        <span className="text-[var(--color-muted)]">
          Durable storage:{' '}
          {persisted === null ? '…' : persisted ? 'On ✓' : 'Not granted'}
        </span>
        {persisted === false && (
          <button
            type="button"
            onClick={() => requestPersistentStorage().then(setPersisted)}
            className="rounded-md border border-[var(--color-line)] px-2 py-1 font-bold text-[var(--color-court)]"
          >
            Keep my data safe
          </button>
        )}
      </div>
    </Card>
  )
}

function Section({
  id,
  title,
  hint,
  children,
}: {
  id: string
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="flex scroll-mt-4 flex-col gap-3">
      <div className="border-t border-[var(--color-line)] pt-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wide">
          {title}
        </h2>
        {hint && (
          <p className="mt-0.5 text-xs text-[var(--color-muted)]">{hint}</p>
        )}
      </div>
      {children}
    </section>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-sm">
      <div className="text-sm font-extrabold">{title}</div>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-[var(--color-muted)]">{label}</span>
      {children}
    </label>
  )
}

function NumberField({
  label,
  value,
  min,
  onChange,
}: {
  label: string
  value: number
  min: number
  onChange: (v: number) => void
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-[var(--color-muted)]">{label}</span>
      <input
        type="number"
        min={min}
        value={value}
        onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))}
        className="tabular rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
      />
    </label>
  )
}
