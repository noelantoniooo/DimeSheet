// Simple in-app help / how-to. Kept short and in plain English.

export const APP_VERSION = '1.2.1'

interface Step {
  n: number
  title: string
  body: string
}

const STEPS: Step[] = [
  {
    n: 1,
    title: 'Make a season',
    body: 'On the home screen, type a name (like "Season 6") and tap New Season.',
  },
  {
    n: 2,
    title: 'Add teams and players',
    body: 'Open the season → Teams tab. Add a team, then open it to add players (surname, first name, jersey #). In a hurry? Use “Template” to fill a CSV and “Import CSV”.',
  },
  {
    n: 3,
    title: 'Start a game',
    body: 'Games tab → New Game. Pick the two teams, uncheck anyone who is not playing today, then tap Start Game.',
  },
  {
    n: 4,
    title: 'Tally the game',
    body: 'Tap a player to select them, then tap a stat (2PT, 3PT, FT, REB, AST, STL, BLK, TO, FOUL, TECHNICAL). The score updates by itself.',
  },
  {
    n: 5,
    title: 'Fix a mistake',
    body: 'Tap Undo to remove the last tap, or tap ✕ on any line in the play-by-play. A short “Undo” bar lets you put it back.',
  },
  {
    n: 6,
    title: 'Timeouts and quarters',
    body: 'Tap a team’s Timeout button to use one. Use ‹ › to move between quarters. Team fouls reset each quarter and show BONUS at the limit.',
  },
  {
    n: 7,
    title: 'Finish and export',
    body: 'Tap Finish Game to lock it. You’ll see the box score and game leaders. Tap Export CSV or PDF (on a phone you choose where to save or share it).',
  },
  {
    n: 8,
    title: 'See leaders',
    body: 'Open the season → Leaders tab for the MVP ladder and category leaders, with totals and per-game averages.',
  },
  {
    n: 9,
    title: 'Back up your data',
    body: 'Settings → Backup & restore → Export all data saves everything to one file. Use Restore on another phone or laptop to move your whole league.',
  },
]

interface Faq {
  q: string
  a: string
}

const FAQS: Faq[] = [
  {
    q: 'Do I need internet?',
    a: 'No. Scoring, stats, and backups work fully offline. Live sharing and Pro purchases need a connection; everything else keeps working without one.',
  },
  {
    q: 'Where is my data kept?',
    a: 'On this device. There is no account and your league is never uploaded by default. If you use Share live (Pro), only the current scoreboard is sent to our live host — and player names only if you turn them on. Anyone with the link can view it until it expires.',
  },
  {
    q: 'Is DimeSheet free?',
    a: 'Yes. Live scoring, undo, teams and seasons, substitutions, bulk import, manual backup/restore, and CSV/PDF export are free. Pro is an optional upgrade.',
  },
  {
    q: 'What do I get with Pro?',
    a: 'Live share, advanced stats, standings, multi-page season report PDFs, automatic local snapshots, and an ad-free app. Everything you need to score a game stays free.',
  },
  {
    q: 'How do I share a live score?',
    a: 'Open a game and tap Share live under the action buttons. Copy the link or read the 6-character code to anyone. Viewers open it in a browser — no app, no account. The link updates automatically and expires after 24 hours. Turn on Require a PIN if you want to keep it private.',
  },
  {
    q: 'How much is Pro?',
    a: 'Choose monthly or annual; annual costs less per month. Google Play shows the exact price in your country before you pay. Cancel anytime in Google Play.',
  },
  {
    q: 'I paid for DimeSheet before it was free.',
    a: 'Thank you — your purchase is honoured. Open Settings → DimeSheet Pro → Restore purchases. If it does not appear, contact support and we will sort it out.',
  },
  {
    q: 'How do I move data to another device?',
    a: 'Settings → Backup & restore → Export all data, then Restore that file on the other device. Cloud sync is not available yet.',
  },
  {
    q: 'Does Pro sync across my phone and laptop?',
    a: 'Not yet. Each device keeps its own data, so use Export and Restore to move a league. Cloud sync is planned for a later Pro update.',
  },
  {
    q: 'What does BONUS mean?',
    a: 'A team hit its team-foul limit for the quarter, so the other team is in the penalty. Set the limit in Settings → Gameplay.',
  },
  {
    q: 'A player shows OUT?',
    a: 'They reached the foul-out limit. Change it in Settings → Gameplay (“Foul out at”).',
  },
  {
    q: 'Can I show only the 5 on court?',
    a: 'Yes. Turn on “Track who’s on the court” in Settings → Gameplay. Then use the Sub button during a game.',
  },
  {
    q: 'Light or dark mode?',
    a: 'Settings → General → Appearance. Choose System (follows your phone), Light, or Dark. You can also change the accent colour.',
  },
  {
    q: 'How do I start over?',
    a: 'Settings → Danger zone → Reset app data erases everything. Export a backup first if you might need it.',
  },
]

export function Help() {
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">How to use DimeSheet</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          A quick guide to running a game from start to finish.
        </p>
      </div>

      <ol className="flex flex-col gap-2">
        {STEPS.map((s) => (
          <li
            key={s.n}
            className="flex gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3 shadow-sm"
          >
            <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-[var(--color-court)] text-sm font-extrabold text-white">
              {s.n}
            </span>
            <div>
              <div className="text-sm font-bold">{s.title}</div>
              <p className="mt-0.5 text-sm text-[var(--color-muted)]">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div>
        <h2 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-[var(--color-muted)]">
          Questions
        </h2>
        <div className="flex flex-col gap-2">
          {FAQS.map((f) => (
            <details
              key={f.q}
              className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3"
            >
              <summary className="cursor-pointer text-sm font-bold">{f.q}</summary>
              <p className="mt-1.5 text-sm text-[var(--color-muted)]">{f.a}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="mt-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-center">
        <div className="text-sm font-extrabold">DimeSheet 🏀</div>
        <div className="mt-1 tabular text-xs text-[var(--color-muted)]">
          Version {APP_VERSION}
        </div>
        <div className="mt-2 text-xs text-[var(--color-muted)]">
          Developed by <span className="font-semibold text-[var(--color-ink)]">Noel Antonio</span>
        </div>
        <div className="text-xs text-[var(--color-muted)]">
          © {new Date().getFullYear()} Noel Antonio. All rights reserved.
        </div>
      </div>
    </section>
  )
}
