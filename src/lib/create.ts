// Turns a setup draft into a live Tournament for each format.
import { createKnockout, makeEntrants } from '../engine/bracket'
import { computeFeasibility } from '../engine/feasible'
import { generateScheduleAsync } from '../engine/generate'
import { nextMexicanoRound } from '../engine/mexicano'
import type { Format, Mode, Player } from '../engine/types'
import type { Tournament } from '../store'
import { makeId } from './util'

export interface Draft {
  name: string
  format: Format
  mode: Mode
  mixed: boolean
  players: Player[]
  courts: number
  pointsPerMatch: number
  rounds: number // target rounds (round-robin formats)
  randomSeed: boolean // knockout seeding
  seed: number
}

function defaultName(format: Format): string {
  const d = new Date()
  const date = `${d.getDate()}/${d.getMonth() + 1}`
  const label = { americano: 'Americano', mexicano: 'Mexicano', matches: 'Matches', knockout: 'Knockout' }[
    format
  ]
  return `${label} ${date}`
}

export async function buildTournament(draft: Draft): Promise<Tournament> {
  const base: Omit<Tournament, 'rounds' | 'knockout' | 'metrics'> = {
    id: makeId('t'),
    name: draft.name.trim() || defaultName(draft.format),
    createdAt: Date.now(),
    format: draft.format,
    mode: draft.mode,
    mixed: draft.mode === 'doubles' && draft.mixed,
    pointsPerMatch: draft.pointsPerMatch,
    courts: draft.courts,
    seed: draft.seed,
    players: draft.players,
  }

  if (draft.format === 'knockout') {
    const entrants = makeEntrants(draft.players, draft.mode, base.mixed, draft.seed)
    const knockout = createKnockout(entrants, draft.randomSeed, draft.seed)
    return { ...base, rounds: [], knockout }
  }

  if (draft.format === 'mexicano') {
    const r0 = nextMexicanoRound(
      { players: draft.players, mode: draft.mode, mixed: base.mixed, courts: draft.courts, seed: draft.seed },
      [],
    )
    return { ...base, rounds: r0 ? [r0] : [], targetRounds: draft.rounds }
  }

  // americano / matches
  const feas = computeFeasibility(draft.players, draft.mode, base.mixed, draft.courts)
  const targetMatches = Math.max(feas.matchesPerRound, draft.rounds * feas.matchesPerRound)
  const generated = await generateScheduleAsync({
    format: draft.format,
    mode: draft.mode,
    mixed: base.mixed,
    players: draft.players,
    courts: draft.courts,
    targetMatches,
    pointsPerMatch: draft.pointsPerMatch,
    seed: draft.seed,
  })
  return { ...base, rounds: generated.rounds, metrics: generated.metrics }
}
