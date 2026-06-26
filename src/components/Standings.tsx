import { computeStandings } from '../engine/standings'
import type { Format, Match, Player } from '../engine/types'
import { cx } from '../lib/util'

export function Standings({
  players,
  matches,
  format,
}: {
  players: Player[]
  matches: Match[]
  format: Format
}) {
  const rows = computeStandings(players, matches, format)
  const pointsBased = format === 'americano' || format === 'mexicano'
  const medal = ['🥇', '🥈', '🥉']

  return (
    <div className="px-safe">
      <div className="grid grid-cols-[2rem_1fr_3rem_3rem_3.5rem] gap-1 px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-line/40">
        <span>#</span>
        <span>Player</span>
        <span className="text-right">P</span>
        <span className="text-right">{pointsBased ? 'W' : 'W'}</span>
        <span className="text-right">{pointsBased ? 'Pts' : 'Diff'}</span>
      </div>
      <div className="flex flex-col gap-1">
        {rows.map((r, i) => (
          <div
            key={r.playerId}
            className={cx(
              'grid grid-cols-[2rem_1fr_3rem_3rem_3.5rem] gap-1 items-center px-2 py-2.5 rounded-xl',
              i < 3 ? 'bg-white/10' : 'bg-white/5',
            )}
          >
            <span className="font-bold tabular-nums">{medal[i] ?? i + 1}</span>
            <span className="font-semibold truncate">{r.name}</span>
            <span className="text-right tabular-nums text-line/70">{r.played}</span>
            <span className="text-right tabular-nums text-line/70">{r.wins}</span>
            <span className="text-right tabular-nums font-bold text-[var(--color-ball)]">
              {pointsBased ? r.pointsFor : (r.diff > 0 ? `+${r.diff}` : r.diff)}
            </span>
          </div>
        ))}
      </div>
      {rows.every((r) => r.played === 0) && (
        <p className="text-center text-line/40 text-sm mt-6">No results yet — enter scores to rank players.</p>
      )}
    </div>
  )
}
