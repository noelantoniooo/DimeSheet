import { useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/schema";
import { createSeason, deleteSeason, renameSeason } from "../db/repo";

// Home / Season picker (wireframe screen 1).
export function Home() {
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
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

  function startEdit(id: string, currentName: string) {
    setEditingId(id);
    setEditName(currentName);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;
    await renameSeason(editingId, editName);
    cancelEdit();
  }

  async function onDelete(id: string, seasonName: string) {
    if (
      confirm(
        `Delete "${seasonName}"?\n\nThis permanently removes every team, player, game, and stat in this season. This can't be undone.`,
      )
    ) {
      await deleteSeason(id);
    }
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
          <li
            key={s.id}
            className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-sm transition hover:border-[var(--color-court)]"
          >
            {editingId === s.id ? (
              <form
                onSubmit={saveEdit}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center"
              >
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Season or tournament name"
                  className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-[var(--color-good)] px-3 py-2 text-sm font-bold text-white transition hover:brightness-110 sm:flex-none"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="flex-1 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)] sm:flex-none"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center gap-1 py-1.5 pr-2">
                <Link
                  to={`/season/${s.id}`}
                  className="flex flex-1 items-center justify-between px-3 py-1.5"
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
                <button
                  type="button"
                  onClick={() => startEdit(s.id, s.name)}
                  aria-label={`Edit ${s.name}`}
                  className="rounded-lg px-2.5 py-1 text-xs font-bold text-[var(--color-muted)] transition hover:text-[var(--color-court)]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(s.id, s.name)}
                  aria-label={`Delete ${s.name}`}
                  className="grid h-8 w-8 flex-none place-items-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-bad)]/10 hover:text-[var(--color-bad)]"
                >
                  ✕
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
