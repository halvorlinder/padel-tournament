// Compact progress summary for a tournament, shown on the home list cards.
import { knockoutChampion } from '../engine/bracket'
import { computeStandings } from '../engine/standings'
import type { Tournament } from '../store'

export interface TournamentSummary {
  played: number
  total: number
  done: boolean
  /** Short status line, e.g. "Finished · 🏆 Ana" or "3 / 10 matches". */
  status: string
  /** Current leader / champion name, if any. */
  leader?: string
}

export function summarize(t: Tournament): TournamentSummary {
  if (t.format === 'knockout' && t.knockout) {
    const real = t.knockout.matches.filter((m) => m.aId != null && m.bId != null)
    const played = real.filter((m) => m.result).length
    const champ = knockoutChampion(t.knockout)
    return {
      played,
      total: real.length,
      done: !!champ,
      status: champ ? `Finished · 🏆 ${champ.label}` : `${played} / ${real.length} matches`,
      leader: champ?.label,
    }
  }

  const matches = t.rounds.flatMap((r) => r.matches)
  const played = matches.filter((m) => m.result).length
  const total = matches.length
  const done = total > 0 && played === total
  const leader = played > 0 ? computeStandings(t.players, matches, t.format)[0]?.name : undefined
  return {
    played,
    total,
    done,
    status: done ? `Finished · 🥇 ${leader}` : `${played} / ${total} matches`,
    leader,
  }
}

export function formatLabel(t: Tournament): string {
  const f = { americano: 'Americano', mexicano: 'Mexicano', matches: 'Matches', knockout: 'Knockout' }[
    t.format
  ]
  return `${f} · ${t.mixed ? 'Mixed ' : ''}${t.mode === 'singles' ? 'Singles' : 'Doubles'}`
}

export function relativeDate(ms: number, now: number): string {
  const days = Math.floor((now - ms) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  const d = new Date(ms)
  return `${d.getDate()}/${d.getMonth() + 1}`
}
