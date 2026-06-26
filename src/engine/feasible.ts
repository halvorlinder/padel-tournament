// Feasible match-count math. Answers: how many matches *can* we schedule, and what's a
// sensible "everyone plays everyone" default — the group-theory constraints in plain code.

import type { Mode, Player } from './types'

export interface Feasibility {
  /** Players per match: 2 for singles, 4 for doubles. */
  perMatch: number
  /** Max simultaneous matches per round, given courts and player/gender supply. */
  matchesPerRound: number
  /** How many players actually take the court each full round. */
  playingPerRound: number
  /** Minimum sensible total (one full round). */
  min: number
  /** "Everyone partners/plays everyone once" target. */
  full: number
  /** Upper bound we allow the slider to reach (≈ a double round-robin). */
  max: number
  /** Reason we can't field any match, if applicable. */
  problem?: string
}

export function genderCounts(players: Player[]): { men: number; women: number; unset: number } {
  let men = 0
  let women = 0
  let unset = 0
  for (const p of players) {
    if (p.gender === 'M') men++
    else if (p.gender === 'F') women++
    else unset++
  }
  return { men, women, unset }
}

export function computeFeasibility(
  players: Player[],
  mode: Mode,
  mixed: boolean,
  courts: number,
): Feasibility {
  const n = players.length
  const perMatch = mode === 'singles' ? 2 : 4

  let matchesPerRound: number
  let problem: string | undefined

  if (mode === 'doubles' && mixed) {
    // Each team is 1M+1F, so each match needs 2 men and 2 women.
    const { men, women } = genderCounts(players)
    matchesPerRound = Math.min(courts, Math.floor(men / 2), Math.floor(women / 2))
    if (matchesPerRound < 1) {
      problem = 'Mixed doubles needs at least 2 men and 2 women.'
    }
  } else {
    matchesPerRound = Math.min(courts, Math.floor(n / perMatch))
    if (matchesPerRound < 1) {
      problem = `Need at least ${perMatch} players for ${mode}.`
    }
  }

  matchesPerRound = Math.max(0, matchesPerRound)
  const playingPerRound = matchesPerRound * perMatch

  // "Everyone partners everyone once":
  //  - singles round-robin: C(n,2) matches.
  //  - doubles Whist-style: each of the C(n,2) pairs partners once → 2 partnerships/match → C(n,2)/2.
  let full: number
  if (mode === 'singles') {
    full = (n * (n - 1)) / 2
  } else if (mixed) {
    // Each man should partner each woman once: men*women partnerships, 2 per match.
    const { men, women } = genderCounts(players)
    full = Math.round((men * women) / 2)
  } else {
    full = Math.round((n * (n - 1)) / 4)
  }

  const min = matchesPerRound // one round
  // Round the default up to a whole number of rounds so the last round isn't lonely.
  full = matchesPerRound > 0 ? Math.max(min, Math.ceil(full / matchesPerRound) * matchesPerRound) : 0
  const max = Math.max(full, min) * 2

  return { perMatch, matchesPerRound, playingPerRound, min, full, max, problem }
}
