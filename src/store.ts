// App state: the active tournament plus a saved roster, persisted to localStorage so a refresh
// (or app relaunch from the home screen) never loses anything. A small snapshot stack powers undo,
// which we use instead of confirm dialogs.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Knockout } from './engine/bracket'
import { recomputeKnockout } from './engine/bracket'
import type { Format, MatchResult, Mode, Player, Round, ScheduleMetrics } from './engine/types'

export interface Tournament {
  id: string
  name: string
  createdAt: number
  format: Format
  mode: Mode
  mixed: boolean
  pointsPerMatch: number
  courts: number
  seed: number
  players: Player[]
  rounds: Round[] // americano / mexicano / matches
  knockout?: Knockout // knockout only
  metrics?: ScheduleMetrics
  targetRounds?: number // mexicano progress target
}

interface AppState {
  tournament: Tournament | null
  savedPlayers: Player[]
  undoStack: string[] // JSON snapshots of `tournament`
  startTournament: (t: Tournament) => void
  setResult: (matchId: string, result: MatchResult | undefined) => void
  setKnockoutResult: (matchId: string, result: MatchResult | undefined) => void
  appendRound: (round: Round) => void
  rememberRoster: (players: Player[]) => void
  endTournament: () => void
  loadTournament: (t: Tournament) => void
  canUndo: () => boolean
  undo: () => void
}

const UNDO_LIMIT = 50

function snapshot(state: AppState): string[] {
  if (!state.tournament) return state.undoStack
  const next = [...state.undoStack, JSON.stringify(state.tournament)]
  return next.slice(-UNDO_LIMIT)
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      tournament: null,
      savedPlayers: [],
      undoStack: [],

      startTournament: (t) => set({ tournament: t, undoStack: [] }),

      setResult: (matchId, result) =>
        set((s) => {
          if (!s.tournament) return s
          const undoStack = snapshot(s)
          const rounds = s.tournament.rounds.map((r) => ({
            ...r,
            matches: r.matches.map((m) => (m.id === matchId ? { ...m, result } : m)),
          }))
          return { tournament: { ...s.tournament, rounds }, undoStack }
        }),

      setKnockoutResult: (matchId, result) =>
        set((s) => {
          if (!s.tournament?.knockout) return s
          const undoStack = snapshot(s)
          const ko: Knockout = {
            ...s.tournament.knockout,
            matches: s.tournament.knockout.matches.map((m) =>
              m.id === matchId ? { ...m, result } : m,
            ),
          }
          recomputeKnockout(ko)
          return { tournament: { ...s.tournament, knockout: ko }, undoStack }
        }),

      appendRound: (round) =>
        set((s) => {
          if (!s.tournament) return s
          const undoStack = snapshot(s)
          return {
            tournament: { ...s.tournament, rounds: [...s.tournament.rounds, round] },
            undoStack,
          }
        }),

      rememberRoster: (players) => set({ savedPlayers: players }),

      endTournament: () => set({ tournament: null, undoStack: [] }),

      loadTournament: (t) => set({ tournament: t, undoStack: [] }),

      canUndo: () => get().undoStack.length > 0,

      undo: () =>
        set((s) => {
          if (s.undoStack.length === 0) return s
          const prev = s.undoStack[s.undoStack.length - 1]
          return {
            tournament: JSON.parse(prev) as Tournament,
            undoStack: s.undoStack.slice(0, -1),
          }
        }),
    }),
    {
      name: 'padel-tournament',
      partialize: (s) => ({ tournament: s.tournament, savedPlayers: s.savedPlayers }),
    },
  ),
)
