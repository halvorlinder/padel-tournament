import { useState } from 'react'
import { cx } from '../lib/util'
import { formatLabel, relativeDate, summarize } from '../lib/summary'
import { useStore, type Tournament } from '../store'
import { Button } from './primitives'

export function TournamentList({ onNew }: { onNew: () => void }) {
  const tournaments = useStore((s) => s.tournaments)
  const open = useStore((s) => s.openTournament)
  const del = useStore((s) => s.deleteTournament)
  const now = Date.now()
  const sorted = [...tournaments].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <div className="min-h-full flex flex-col">
      <header className="pt-safe px-safe pb-2">
        <h1 className="text-3xl font-extrabold tracking-tight mt-2">
          <span className="text-[var(--color-ball)]">Padel</span> Tournament
        </h1>
        <p className="text-line/60 text-sm">
          {tournaments.length} saved {tournaments.length === 1 ? 'tournament' : 'tournaments'}
        </p>
      </header>

      <main className="px-safe flex-1 pb-32 flex flex-col gap-2 mt-2">
        {sorted.map((t) => (
          <TournamentCard
            key={t.id}
            t={t}
            now={now}
            onOpen={() => open(t.id)}
            onDelete={() => del(t.id)}
          />
        ))}
        {tournaments.length === 0 && (
          <div className="text-center text-line/50 mt-20">
            <div className="text-5xl mb-3">🎾</div>
            <p className="font-semibold">No tournaments yet</p>
            <p className="text-sm">Tap “New tournament” to set one up.</p>
          </div>
        )}
      </main>

      <div className="fixed bottom-0 left-0 right-0 px-safe pb-safe pt-8 pointer-events-none bg-gradient-to-t from-court from-60% to-transparent">
        <div className="pointer-events-auto max-w-2xl mx-auto">
          <Button onClick={onNew} className="w-full text-lg">
            + New tournament
          </Button>
        </div>
      </div>
    </div>
  )
}

function TournamentCard({
  t,
  now,
  onOpen,
  onDelete,
}: {
  t: Tournament
  now: number
  onOpen: () => void
  onDelete: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  const s = summarize(t)
  const pct = s.total > 0 ? Math.round((s.played / s.total) * 100) : 0

  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
      <button type="button" onClick={onOpen} className="w-full text-left p-4 active:bg-white/5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-bold text-lg truncate">{t.name}</h2>
            <p className="text-line/60 text-xs">{formatLabel(t)} · {t.players.length} players</p>
          </div>
          <span className="text-line/40 text-xs flex-shrink-0 mt-1">{relativeDate(t.createdAt, now)}</span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={cx('h-full rounded-full', s.done ? 'bg-[var(--color-ball)]' : 'bg-[var(--color-ball)]/60')}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className={cx('text-xs font-semibold', s.done ? 'text-[var(--color-ball)]' : 'text-line/60')}>
            {s.status}
          </span>
        </div>
      </button>

      <div className="border-t border-white/5 flex">
        {!confirm ? (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="flex-1 py-2.5 text-sm font-semibold text-line/40 active:text-line/70"
          >
            Delete
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirm(false)}
              className="flex-1 py-2.5 text-sm font-semibold text-line/70"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="flex-1 py-2.5 text-sm font-bold text-red-300 bg-red-500/10 active:bg-red-500/20"
            >
              Delete for good
            </button>
          </>
        )}
      </div>
    </div>
  )
}
