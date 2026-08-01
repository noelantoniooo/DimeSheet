import { create } from 'zustand'

// Ephemeral UI state for the live stat screen. The actual game data lives in
// the database (event-sourced); this only tracks which player is "armed" so the
// next stat tap knows who it applies to.
interface LiveGameState {
  selectedPlayerId: string | null
  selectPlayer: (id: string | null) => void
  reset: () => void
}

export const useLiveGame = create<LiveGameState>((set) => ({
  selectedPlayerId: null,
  selectPlayer: (id) => set({ selectedPlayerId: id }),
  reset: () => set({ selectedPlayerId: null }),
}))
