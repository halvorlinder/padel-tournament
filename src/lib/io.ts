// JSON export/import — the way tournament data moves between your devices (no backend).
import type { Tournament } from '../store'

export function exportTournament(t: Tournament): void {
  const blob = new Blob([JSON.stringify(t, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const safe = t.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  a.href = url
  a.download = `padel-${safe || 'tournament'}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function importTournament(file: File): Promise<Tournament> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as Tournament
        if (!data || !data.id || !data.format || !Array.isArray(data.players)) {
          throw new Error('Not a valid tournament file')
        }
        resolve(data)
      } catch (e) {
        reject(e)
      }
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}
