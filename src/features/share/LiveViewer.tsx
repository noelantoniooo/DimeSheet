import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  hashPin,
  isShareConfigured,
  normalizeCode,
  subscribeLive,
  type LiveRoom,
  type LiveSnapshot,
} from './liveShare'

const STORE_URL = 'https://play.google.com/store/apps/details?id=com.dimesheet.app'

function unlockKey(code: string): string {
  return `dimesheet.live.unlock.${code}`
}

function timeAgo(ts: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - ts) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/**
 * Public, read-only scoreboard shown at /#/live/:code.
 *
 * Runs outside the app shell: no local database, no account, no install. The
 * Firebase config is public and the room payload is sanitized by the scorer's
 * device before publishing.
 */
export function LiveViewer() {
  const { code: raw = '' } = useParams()
  const navigate = useNavigate()
  const code = normalizeCode(raw)
  const configured = isShareConfigured()

  const [room, setRoom] = useState<LiveRoom | null | undefined>(undefined)
  const [now, setNow] = useState(() => Date.now())
  const [codeInput, setCodeInput] = useState('')
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const [unlocked, setUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem(unlockKey(code)) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (code.length !== 6 || !configured) {
      setRoom(null)
      return
    }
    let cancelled = false
    let unsubscribe: (() => void) | undefined
    setRoom(undefined)
    subscribeLive(code, (next) => {
      if (!cancelled) setRoom(next)
    })
      .then((stop) => {
        if (cancelled) stop()
        else unsubscribe = stop
      })
      .catch(() => {
        if (!cancelled) setRoom(null)
      })
    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [code, configured])

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const payload = room?.payload
    document.title = payload
      ? `${payload.game.home.name} ${payload.game.home.score}–${payload.game.away.score} ${payload.game.away.name} · DimeSheet`
      : 'Live scoreboard · DimeSheet'
  }, [room])

  useEffect(() => {
    setPin('')
    setPinError('')
    try {
      setUnlocked(sessionStorage.getItem(unlockKey(code)) === '1')
    } catch {
      setUnlocked(false)
    }
  }, [code])

  const expired = Boolean(room && room.expiresAt > 0 && room.expiresAt <= now)
  const snapshot = room?.payload

  async function onUnlock(event: FormEvent) {
    event.preventDefault()
    if (!room?.pinHash) return
    if (!/^\d{4}$/.test(pin)) {
      setPinError('Enter the 4-digit PIN from the scorer.')
      return
    }
    const hash = await hashPin(pin)
    if (hash === room.pinHash) {
      setUnlocked(true)
      setPinError('')
      try {
        sessionStorage.setItem(unlockKey(code), '1')
      } catch {
        // Private browsing — unlocking still works for this session.
      }
    } else {
      setPinError('That PIN is not correct.')
    }
  }

  function onJoin(event: FormEvent) {
    event.preventDefault()
    const next = normalizeCode(codeInput)
    if (next.length !== 6) {
      setPinError('Codes are 6 characters.')
      return
    }
    setPinError('')
    navigate(`/live/${next}`)
  }

  if (!configured) {
    return (
      <Shell>
        <Notice
          title="Live sharing isn’t available here"
          body="This copy of DimeSheet was built without the live backend. Ask the scorer for a screenshot or the final box score."
        />
      </Shell>
    )
  }

  if (!raw) {
    return (
      <Shell>
        <div className="rounded-3xl border border-white/10 bg-[#12151b] p-6">
          <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/40">
            Watch a game
          </div>
          <h1 className="mt-2 text-xl font-extrabold">Enter the game code</h1>
          <p className="mt-1 text-sm text-white/50">
            The scorer can read you a 6-character code.
          </p>
          <form onSubmit={onJoin} className="mt-5">
            <input
              value={codeInput}
              onChange={(e) => {
                setCodeInput(normalizeCode(e.target.value))
                setPinError('')
              }}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="7KQ2M9"
              className="tabular w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-center text-2xl font-extrabold tracking-[0.35em] text-white outline-none focus:border-[var(--color-court)]"
            />
            {pinError && (
              <p className="mt-2 text-xs font-semibold text-[#ff8a9a]">{pinError}</p>
            )}
            <button
              type="submit"
              className="mt-3 w-full rounded-xl bg-[var(--color-court)] py-3 text-sm font-extrabold text-white transition hover:brightness-110"
            >
              Watch game
            </button>
          </form>
        </div>
      </Shell>
    )
  }

  if (code.length !== 6) {
    return (
      <Shell>
        <Notice
          title="That link looks incomplete"
          body="Live links use a 6-character code, like /live/7KQ2M9. Check the link the scorer sent you."
        />
      </Shell>
    )
  }

  if (room === undefined) {
    return (
      <Shell>
        <div className="animate-pulse rounded-3xl border border-white/10 bg-[#12151b] p-6">
          <div className="h-3 w-24 rounded bg-white/10" />
          <div className="mt-6 h-10 w-full rounded bg-white/10" />
          <div className="mt-3 h-10 w-full rounded bg-white/10" />
          <div className="mt-6 h-3 w-32 rounded bg-white/10" />
        </div>
        <p className="mt-4 text-center text-xs text-white/40">Loading scoreboard…</p>
      </Shell>
    )
  }

  if (!room || !snapshot || expired) {
    return (
      <Shell>
        <Notice
          title={expired ? 'This live link has ended' : 'Scoreboard not found'}
          body={
            expired
              ? 'Live links expire 24 hours after the game. Ask the scorer for the final box score or a new link.'
              : 'Check the code with the scorer. Codes are not case-sensitive, and links expire after 24 hours.'
          }
        />
      </Shell>
    )
  }

  if (room.pinHash && !unlocked) {
    return (
      <Shell>
        <div className="rounded-3xl border border-white/10 bg-[#12151b] p-6">
          <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/40">
            Private scoreboard
          </div>
          <h1 className="mt-2 text-xl font-extrabold">Enter the 4-digit PIN</h1>
          <p className="mt-1 text-sm text-white/50">
            The scorer turned on a PIN for this game.
          </p>
          <form onSubmit={(e) => void onUnlock(e)} className="mt-5">
            <input
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                setPinError('')
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              placeholder="••••"
              className="tabular w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-center text-2xl tracking-[0.5em] text-white outline-none focus:border-[var(--color-court)]"
            />
            {pinError && (
              <p className="mt-2 text-xs font-semibold text-[#ff8a9a]">{pinError}</p>
            )}
            <button
              type="submit"
              className="mt-3 w-full rounded-xl bg-[var(--color-court)] py-3 text-sm font-extrabold text-white transition hover:brightness-110"
            >
              Watch game
            </button>
          </form>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <Scoreboard snapshot={snapshot} now={now} />
      <a
        href={STORE_URL}
        target="_blank"
        rel="noreferrer"
        className="mt-4 block rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center text-sm font-bold text-white/80 transition hover:bg-white/[0.08]"
      >
        Get DimeSheet free — score your own league →
      </a>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0b0d11] text-white">
      <div
        className="mx-auto flex min-h-screen max-w-md flex-col px-4 py-5"
        style={{
          paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        }}
      >
        <header className="mb-4 flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-court)] text-base">
            🏀
          </div>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-white/50">
            DimeSheet
          </span>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="mt-6 text-center text-[10px] uppercase tracking-[0.18em] text-white/25">
          Powered by DimeSheet
        </footer>
      </div>
    </div>
  )
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#12151b] px-6 py-14 text-center">
      <div className="text-3xl">🏀</div>
      <h1 className="mt-3 text-xl font-extrabold">{title}</h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/50">{body}</p>
      <a
        href={STORE_URL}
        target="_blank"
        rel="noreferrer"
        className="mt-5 rounded-xl bg-[var(--color-court)] px-4 py-2.5 text-sm font-extrabold text-white"
      >
        Get DimeSheet
      </a>
    </div>
  )
}

function Scoreboard({ snapshot, now }: { snapshot: LiveSnapshot; now: number }) {
  const { game, league, leaders, status } = snapshot
  const final = status === 'final'
  const live = !final

  return (
    <>
      <section className="rounded-3xl border border-white/10 bg-[#12151b] p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/40">
            {league.name}
          </span>
          <span
            className={
              'flex flex-none items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ' +
              (live
                ? 'bg-[#12b76a]/15 text-[#3ddc97]'
                : 'bg-white/10 text-white/60')
            }
          >
            {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#3ddc97]" />}
            {final ? 'Final' : 'Live'}
          </span>
        </div>

        <div className="mt-5 flex flex-col gap-4" aria-live="polite">
          <TeamRow team={game.home} leading={game.home.score > game.away.score} />
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-white/10" />
            <span className="tabular text-xs font-extrabold uppercase tracking-[0.25em] text-white/40">
              {game.period}
            </span>
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <TeamRow team={game.away} leading={game.away.score > game.home.score} />
        </div>
      </section>

      {leaders.length > 0 && (
        <section className="mt-3 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/35">
            Top scorers
          </div>
          <div className="mt-3 flex flex-col gap-4">
            {(['home', 'away'] as const).map((side) => {
              const list = leaders.filter((l) => l.side === side)
              if (list.length === 0) return null
              return (
                <div key={side}>
                  <div className="truncate text-[10px] font-bold uppercase tracking-wider text-white/30">
                    {side === 'home' ? game.home.name : game.away.name}
                  </div>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {list.map((leader, index) => (
                      <li
                        key={`${side}-${leader.jersey}-${index}`}
                        className="flex items-baseline justify-between gap-3 text-sm"
                      >
                        <span className="min-w-0 truncate">
                          <span className="tabular mr-1.5 font-bold text-white/40">
                            #{leader.jersey}
                          </span>
                          {leader.name ?? ''}
                        </span>
                        <span className="tabular flex-none font-extrabold">
                          {leader.pts}
                          <span className="ml-1 text-[10px] font-bold text-white/35">PTS</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <div className="mt-3 flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-wider text-white/30">
        <span>Updated {timeAgo(game.updatedAt, now)}</span>
        <span className="tabular">{final ? 'Final score' : 'Auto-updating'}</span>
      </div>
    </>
  )
}

function TeamRow({
  team,
  leading,
}: {
  team: { name: string; score: number; fouls: number; timeouts: number }
  leading: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {leading && (
            <span
              aria-label="Leading"
              className="h-1.5 w-1.5 flex-none rounded-full bg-[var(--color-court)]"
            />
          )}
          <span className="truncate text-lg font-extrabold uppercase tracking-wide">
            {team.name}
          </span>
        </div>
        <div className="mt-0.5 text-[11px] font-semibold text-white/35">
          {team.fouls} team fouls · {team.timeouts} TO
        </div>
      </div>
      <div className="tabular flex-none text-5xl font-black leading-none">
        {team.score}
      </div>
    </div>
  )
}
