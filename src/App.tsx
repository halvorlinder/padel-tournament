import { Live } from './components/Live'
import { Setup } from './components/Setup'
import { useStore } from './store'

export default function App() {
  const tournament = useStore((s) => s.tournament)
  return (
    <div className="mx-auto max-w-2xl min-h-full">{tournament ? <Live /> : <Setup />}</div>
  )
}
