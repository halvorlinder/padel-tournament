import { useEffect, useState } from 'react'
import { Live } from './components/Live'
import { Setup } from './components/Setup'
import { TournamentList } from './components/TournamentList'
import { useActiveTournament, useStore } from './store'

export default function App() {
  const active = useActiveTournament()
  const count = useStore((s) => s.tournaments.length)
  const [creating, setCreating] = useState(false)

  // Once a tournament is open (created or resumed), leave the "new" flow so closing it
  // returns to the list rather than the setup screen.
  useEffect(() => {
    if (active) setCreating(false)
  }, [active])

  let screen
  if (active) {
    screen = <Live />
  } else if (creating || count === 0) {
    screen = <Setup onClose={count > 0 ? () => setCreating(false) : undefined} />
  } else {
    screen = <TournamentList onNew={() => setCreating(true)} />
  }

  return <div className="mx-auto max-w-2xl min-h-full">{screen}</div>
}
