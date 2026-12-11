import { useCallback, useEffect, useRef, useState } from 'react'
import { usePro } from '../pro/ProProvider'
import {
  buildLiveSnapshot,
  clearShareRoom,
  createLiveRoom,
  hashPin,
  isShareConfigured,
  liveViewerUrl,
  loadShareRoom,
  publishLive,
  saveShareRoom,
  stopLive,
  validPin,
  type LiveTeamSnapshot,
  type ShareRoom,
} from './liveShare'

export interface LiveShareInput {
  leagueName: string
  status: 'live' | 'final'
  period: string
  home: LiveTeamSnapshot
  away: LiveTeamSnapshot
  leaders: {
    side: 'home' | 'away'
    jersey: string
    name: string
    pts: number
  }[]
}

const THROTTLE_MS = 4000

/**
 * Share control shown on the Live Game screen. Owns the room lifecycle and
 * publishes a throttled snapshot whenever the score/period/leaders change.
 */
export function LiveShareControl({
  gameId,
  input,
}: {
  gameId: string
  input: LiveShareInput
}) {
  const { isPro, openUpgrade } = usePro()
  const [room, setRoom] = useState<ShareRoom | null>(() => {
    const saved = loadShareRoom(gameId)
    return saved && saved.expiresAt > Date.now() ? saved : null
  })
  const [open, setOpen] = useState(false)
  const [showNames, setShowNames] = useState(false)
  const [pinEnabled, setPinEnabled] = useState(false)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const inputRef = useRef(input)
  inputRef.current = input
  const roomRef = useRef(room)
  roomRef.current = room
  const lastPublish = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Reload when the route moves to a different game.
  useEffect(() => {
    const saved = loadShareRoom(gameId)
    if (saved && saved.expiresAt > Date.now()) {
      setRoom(saved)
      setShowNames(saved.showNames)
      setPinEnabled(Boolean(saved.pinHash))
    } else {
      if (saved) clearShareRoom(gameId)
      setRoom(null)
    }
  }, [gameId])

  // Keep the toggles in step with the active room.
  useEffect(() => {
    setShowNames(room?.showNames ?? false)
    setPinEnabled(Boolean(room?.pinHash))
    setPin('')
  }, [room?.code, room?.pinHash, room?.showNames])

  const flush = useCallback(() => {
    const current = roomRef.current
    if (!current) return
    lastPublish.current = Date.now()
    const snapshot = buildLiveSnapshot({
      ...inputRef.current,
      showNames: current.showNames,
    })
    publishLive(current.code, snapshot, current.pinHash).catch(() => {
      setError('Live update failed. Check your connection.')
    })
  }, [])

  // Publish on every meaningful change, at most once every 4 seconds.
  useEffect(() => {
    if (!room) return
    const wait = Math.max(0, THROTTLE_MS - (Date.now() - lastPublish.current))
    if (wait === 0) {
      flush()
      return
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      flush()
    }, wait)
  }, [room, JSON.stringify(input), flush])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (noticeTimer.current) clearTimeout(noticeTimer.current)
    },
    [],
  )

  if (!isShareConfigured()) return null

  const link = room ? liveViewerUrl(room.code) : ''
  const localOnly = Boolean(link.startsWith('#'))

  function openSheet() {
    if (!room && !isPro) {
      openUpgrade('live sharing')
      return
    }
    setError('')
    setNotice('')
    setOpen(true)
  }

  function flash(message: string) {
    setNotice(message)
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(''), 3000)
  }

  async function copyLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      flash('Link copied.')
    } catch {
      setError('Copy failed. Select the link and copy it manually.')
    }
  }

  async function startSharing() {
    if (!isPro) {
      openUpgrade('live sharing')
      return
    }
    if (pinEnabled && !validPin(pin)) {
      setError('Enter a 4-digit PIN, or turn the PIN off.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const snapshot = buildLiveSnapshot({ ...input, showNames })
      const created = await createLiveRoom({
        gameId,
        pin: pinEnabled ? pin : undefined,
        showNames,
        snapshot,
      })
      lastPublish.current = Date.now()
      setRoom(created)
      setPin('')
      flash('Live link is on.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not start live sharing. Try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function saveOptions() {
    if (!room) return
    if (pinEnabled && !validPin(pin) && !room.pinHash) {
      setError('Enter a 4-digit PIN, or turn the PIN off.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const pinHash = pinEnabled
        ? validPin(pin)
          ? await hashPin(pin)
          : room.pinHash
        : null
      const updated: ShareRoom = {
        ...room,
        showNames,
        pinHash: pinHash ?? undefined,
      }
      await publishLive(
        room.code,
        buildLiveSnapshot({ ...input, showNames }),
        pinHash,
      )
      saveShareRoom(gameId, updated)
      lastPublish.current = Date.now()
      setRoom(updated)
      setPin('')
      flash('Live settings updated.')
    } catch {
      setError('Could not update the live link. Check your connection.')
    } finally {
      setBusy(false)
    }
  }

  async function stopSharing() {
    if (!room) return
    setBusy(true)
    try {
      await stopLive(room.code)
    } catch {
      // The link expires on its own even if the delete fails.
    }
    clearShareRoom(gameId)
    setRoom(null)
    setOpen(false)
    setBusy(false)
    setPin('')
    setShowNames(false)
    setPinEnabled(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={openSheet}
        className={
          'flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ' +
          (room
            ? 'border-[var(--color-good)]/40 bg-[var(--color-good)]/10 text-[var(--color-good)]'
            : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]')
        }
      >
        {room ? (
          <>
            <span aria-hidden>●</span>
            LIVE · {room.code}
            <span className="font-normal text-[var(--color-muted)]">· Manage</span>
          </>
        ) : (
          <>🔴 Share live</>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Share live"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-2xl sm:rounded-2xl"
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-lg font-extrabold">Share live</div>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Send a read-only scoreboard link to parents and fans. They
                  don’t need the app or an account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-[var(--color-line)] text-[var(--color-muted)]"
              >
                ✕
              </button>
            </div>

            {room ? (
              <>
                <div className="mt-4 rounded-xl border border-[var(--color-good)]/30 bg-[var(--color-good)]/10 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-good)]">
                      ● Live
                    </span>
                    <span className="tabular text-2xl font-extrabold tracking-[0.2em]">
                      {room.code}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input
                      readOnly
                      value={link}
                      onFocus={(e) => e.currentTarget.select()}
                      className="min-w-0 flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void copyLink()}
                      className="flex-none rounded-lg bg-[var(--color-court)] px-3 py-2 text-xs font-extrabold text-white"
                    >
                      Copy
                    </button>
                  </div>
                  {localOnly && (
                    <p className="mt-2 text-[11px] font-semibold text-[var(--color-bad)]">
                      This link only works on this device. Set{' '}
                      <code>VITE_SHARE_BASE_URL</code> to the public web address
                      before sharing.
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-[var(--color-muted)]">
                    Everyone with the link can watch. They can also enter this
                    code on the live page. It updates automatically and expires
                    after 24 hours.
                  </p>
                </div>

                <div className="mt-4 flex flex-col gap-3">
                  <Option
                    title="Show player names"
                    detail="Off shows jersey numbers only — better for youth leagues."
                    checked={showNames}
                    onChange={setShowNames}
                  />
                  <Option
                    title="Require a PIN"
                    detail="Viewers enter a 4-digit PIN before seeing the score."
                    checked={pinEnabled}
                    onChange={setPinEnabled}
                  />
                  {pinEnabled && (
                    <input
                      value={pin}
                      onChange={(e) =>
                        setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder={room.pinHash ? 'New PIN (optional)' : '4-digit PIN'}
                      className="tabular w-40 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm tracking-[0.3em] outline-none focus:border-[var(--color-court)]"
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void saveOptions()}
                  disabled={busy}
                  className="mt-4 w-full rounded-xl border border-[var(--color-line)] py-2.5 text-sm font-bold text-[var(--color-ink)] disabled:opacity-50"
                >
                  {busy ? 'Saving…' : 'Save live settings'}
                </button>

                <button
                  type="button"
                  onClick={() => void stopSharing()}
                  disabled={busy}
                  className="mt-2 w-full rounded-xl border border-[var(--color-bad)]/40 py-2.5 text-sm font-bold text-[var(--color-bad)] transition hover:bg-[var(--color-bad)]/10 disabled:opacity-50"
                >
                  Stop sharing
                </button>
              </>
            ) : (
              <>
                <div className="mt-4 flex flex-col gap-3">
                  <Option
                    title="Show player names"
                    detail="Off shows jersey numbers only — better for youth leagues."
                    checked={showNames}
                    onChange={setShowNames}
                  />
                  <Option
                    title="Require a PIN"
                    detail="Viewers enter a 4-digit PIN before seeing the score."
                    checked={pinEnabled}
                    onChange={setPinEnabled}
                  />
                  {pinEnabled && (
                    <input
                      value={pin}
                      onChange={(e) =>
                        setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="4-digit PIN"
                      className="tabular w-40 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm tracking-[0.3em] outline-none focus:border-[var(--color-court)]"
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void startSharing()}
                  disabled={busy}
                  className="mt-4 w-full rounded-xl bg-[var(--color-court)] py-3 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  {busy ? 'Starting…' : 'Start sharing'}
                </button>
                <p className="mt-2 text-[11px] text-[var(--color-muted)]">
                  The link expires after 24 hours. You can stop it anytime.
                </p>
              </>
            )}

            {notice && (
              <p className="mt-3 text-xs font-semibold text-[var(--color-good)]">
                {notice}
              </p>
            )}
            {error && (
              <p className="mt-3 text-xs font-semibold text-[var(--color-bad)]">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function Option({
  title,
  detail,
  checked,
  onChange,
}: {
  title: string
  detail: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-[var(--color-line)] p-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 flex-none accent-[var(--color-court)]"
      />
      <span className="text-sm">
        <span className="font-bold">{title}</span>
        <span className="block text-xs text-[var(--color-muted)]">{detail}</span>
      </span>
    </label>
  )
}
