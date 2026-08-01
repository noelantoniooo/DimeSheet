import { useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/schema";
import { createSeason } from "../db/repo";

// Home / Season picker (wireframe screen 1).
export function Home() {
  const [name, setName] = useState("");
  const seasons = useLiveQuery(
    () => db.seasons.orderBy("createdAt").reverse().toArray(),
    [],
  );

  async function addSeason(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createSeason(name);
    setName("");
  }

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">Seasons</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Pick a season or start a new one — everything is saved on this device,
          offline.
        </p>
      </div>

      <form onSubmit={addSeason} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter season or tournament name"
          className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
        />
        <button
          type="submit"
          className="rounded-lg bg-[var(--color-court)] px-4 py-2 text-sm font-bold text-white transition hover:brightness-110 active:brightness-95"
        >
          + New Season
        </button>
      </form>

      <ul className="flex flex-col gap-2">
        {seasons?.length === 0 && (
          <li className="rounded-lg border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
            No seasons yet. Create your first one above.
          </li>
        )}
        {seasons?.map((s) => (
          <li key={s.id}>
            <Link
              to={`/season/${s.id}`}
              className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-3 shadow-sm transition hover:border-[var(--color-court)]"
            >
              <div>
                <div className="font-bold">{s.name}</div>
                <div className="text-xs text-[var(--color-muted)]">
                  Created {new Date(s.createdAt).toLocaleDateString()}
                </div>
              </div>
              <span className="rounded-full bg-[var(--color-court)]/10 px-3 py-1 text-xs font-bold text-[var(--color-court)]">
                Open →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
