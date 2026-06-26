// App state: a persisted collection of tournaments plus which one is open. Everything lives in
// localStorage so a refresh (or relaunch from the home screen) never loses anything. A small
// snapshot stack powers undo for the active tournament, used instead of confirm dialogs.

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
  tournaments: Tournament[]
  activeId: string | null
  savedPlayers: Player[]
  undoStack: string[] // JSON snapshots of the active tournament

  startTournament: (t: Tournament) => void
  openTournament: (id: string) => void
  closeActive: () => void
  deleteTournament: (id: string) => void
  renameTournament: (id: string, name: string) => void

  setResult: (matchId: string, result: MatchResult | undefined) => void
  setKnockoutResult: (matchId: string, result: MatchResult | undefined) => void
  appendRound: (round: Round) => void

  rememberRoster: (players: Player[]) => void
  loadTournament: (t: Tournament) => void
  undo: () => void
}

const UNDO_LIMIT = 50

/** Update the active tournament in place, snapshotting first for undo. */
function mutateActive(
  s: AppState,
  fn: (t: Tournament) => Tournament,
): Partial<AppState> {
  const active = s.tournaments.find((t) => t.id === s.activeId)
  if (!active) return s
  const undoStack = [...s.undoStack, JSON.stringify(active)].slice(-UNDO_LIMIT)
  const next = fn(active)
  return {
    tournaments: s.tournaments.map((t) => (t.id === next.id ? next : t)),
    undoStack,
  }
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      tournaments: [],
      activeId: null,
      savedPlayers: [],
      undoStack: [],

      startTournament: (t) =>
        set((s) => ({ tournaments: [t, ...s.tournaments], activeId: t.id, undoStack: [] })),

      openTournament: (id) => set({ activeId: id, undoStack: [] }),

      closeActive: () => set({ activeId: null, undoStack: [] }),

      deleteTournament: (id) =>
        set((s) => ({
          tournaments: s.tournaments.filter((t) => t.id !== id),
          activeId: s.activeId === id ? null : s.activeId,
          undoStack: s.activeId === id ? [] : s.undoStack,
        })),

      renameTournament: (id, name) =>
        set((s) => ({
          tournaments: s.tournaments.map((t) => (t.id === id ? { ...t, name } : t)),
        })),

      setResult: (matchId, result) =>
        set((s) =>
          mutateActive(s, (t) => ({
            ...t,
            rounds: t.rounds.map((r) => ({
              ...r,
              matches: r.matches.map((m) => (m.id === matchId ? { ...m, result } : m)),
            })),
          })),
        ),

      setKnockoutResult: (matchId, result) =>
        set((s) =>
          mutateActive(s, (t) => {
            if (!t.knockout) return t
            const ko: Knockout = {
              ...t.knockout,
              matches: t.knockout.matches.map((m) => (m.id === matchId ? { ...m, result } : m)),
            }
            recomputeKnockout(ko)
            return { ...t, knockout: ko }
          }),
        ),

      appendRound: (round) =>
        set((s) => mutateActive(s, (t) => ({ ...t, rounds: [...t.rounds, round] }))),

      rememberRoster: (players) => set({ savedPlayers: players }),

      loadTournament: (t) =>
        set((s) => {
          // Replace if an import with the same id already exists, else prepend.
          const exists = s.tournaments.some((x) => x.id === t.id)
          return {
            tournaments: exists
              ? s.tournaments.map((x) => (x.id === t.id ? t : x))
              : [t, ...s.tournaments],
            activeId: t.id,
            undoStack: [],
          }
        }),

      undo: () =>
        set((s) => {
          if (s.undoStack.length === 0) return s
          const prev = JSON.parse(s.undoStack[s.undoStack.length - 1]) as Tournament
          return {
            tournaments: s.tournaments.map((t) => (t.id === prev.id ? prev : t)),
            undoStack: s.undoStack.slice(0, -1),
          }
        }),
    }),
    {
      name: 'padel-tournament',
      version: 1,
      partialize: (s) => ({
        tournaments: s.tournaments,
        activeId: s.activeId,
        savedPlayers: s.savedPlayers,
      }),
      // v0 stored a single `tournament`; fold it into the new collection.
      migrate: (persisted: unknown, version: number) => {
        const p = (persisted ?? {}) as Record<string, unknown>
        if (version === 0) {
          const old = p.tournament as Tournament | null | undefined
          return {
            tournaments: old ? [old] : [],
            activeId: old?.id ?? null,
            savedPlayers: (p.savedPlayers as Player[]) ?? [],
          }
        }
        return p
      },
    },
  ),
)

/** The currently open tournament, or null on the home list. */
export function useActiveTournament(): Tournament | null {
  return useStore((s) => s.tournaments.find((t) => t.id === s.activeId) ?? null)
}
