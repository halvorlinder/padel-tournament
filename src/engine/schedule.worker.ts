// Runs the scheduler off the main thread so the UI never janks while optimizing.
import { generateSchedule } from './scheduler'
import type { ScheduleConfig } from './types'

self.onmessage = (e: MessageEvent<ScheduleConfig>) => {
  const result = generateSchedule(e.data)
  self.postMessage(result)
}
