// Client-side helper that runs the scheduler in a Web Worker, with a synchronous fallback.
import { generateSchedule } from './scheduler'
import type { GeneratedSchedule, ScheduleConfig } from './types'

export function generateScheduleAsync(config: ScheduleConfig): Promise<GeneratedSchedule> {
  // Workers may be unavailable (tests / old webviews) — fall back to inline generation.
  if (typeof Worker === 'undefined') {
    return Promise.resolve(generateSchedule(config))
  }
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./schedule.worker.ts', import.meta.url), { type: 'module' })
    const done = (result: GeneratedSchedule) => {
      worker.terminate()
      resolve(result)
    }
    worker.onmessage = (e: MessageEvent<GeneratedSchedule>) => done(e.data)
    worker.onerror = () => done(generateSchedule(config)) // fallback if the worker fails
    worker.postMessage(config)
  })
}
