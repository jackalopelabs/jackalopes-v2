import { caveFloorAt, caveLayout } from './adventure-caves'
import type { TerrainLevelDocument } from './terrain/level-document'
import type { SharkSwimmer } from './water-sharks'

export const SANTA_ID = 'sneaky-santa'
export const SANTA_LAP = 34000
export const SANTA_SPIN = 1650
export const SANTA_BREACH = 930

// Seconds, x, z. Repeated points are lookout stops. The two paths meet at
// the same spot beside the presents so all clients can join mid-lap.
type Stop = [number, number, number]
const start: Stop[] = [
  [0, -15.7, -179], [1.6, -15.7, -179], [3.6, -12.6, -171.95],
  [6.6, -1, -171.5], [8.7, 4.9, -177.6], [10.6, 4.9, -177.6],
  [12.6, 11, -175], [14, 11, -175], [16.5, 2, -169], [18, 0, -164],
]
const finish: Stop[] = [[30, -4, -171.5], [32.4, -12.6, -171.95], [34, -15.7, -179]]
const dry: Stop[] = [...start, [19.6, 0, -164], [22, -7, -171.5], [23.3, -7, -171.5],
  [26.4, 6, -173], [27.6, 6, -173], ...finish]
const swim: Stop[] = [...start, [21, 1, -153], [24, 7, -142], [27, -1, -155], ...finish]

export function santaRoute(level: TerrainLevelDocument, now: number) {
  const lap = Math.floor(now / SANTA_LAP), t = now % SANTA_LAP / 1000
  const path = lap % 2 ? swim : dry
  const i = path.findIndex(([at]) => at > t)
  const [from, x0, z0] = path[i - 1], [to, x1, z1] = path[i]
  const dx = x1 - x0, dz = z1 - z0
  const paused = dx === 0 && dz === 0
  const f = (t - from) / (to - from)
  const x = x0 + dx * f, z = z0 + dz * f
  const floor = caveFloorAt(level, x, z)!, water = caveLayout(level).waterLevel
  const swimming = floor < water - 1
  const y = Math.max(floor, water - 1)
  return { x, y, z, lap, t, paused, swimming, yaw: paused ? (x > 0 ? -.65 : .65) : Math.atan2(dx, dz) }
}

export type SantaCatch = { shark: number; at: number }
export type Santa = ReturnType<typeof createSanta>

export function createSanta(level: TerrainLevelDocument) {
  let caught: SantaCatch | undefined
  let taggedAt = -Infinity
  function catchAt(now: number) {
    return caught && Math.floor(caught.at / SANTA_LAP) === Math.floor(now / SANTA_LAP) ? caught : undefined
  }
  return {
    catchAt,
    get taggedAt() { return taggedAt },
    reset() { caught = undefined; taggedAt = -Infinity },
    available(now: number) { return !catchAt(now) && now - taggedAt >= SANTA_SPIN },
    tag(at: number) { taggedAt = at },
    swimmer(now: number): SharkSwimmer | undefined {
      if (catchAt(now)) return
      const { x, y, z, swimming } = santaRoute(level, now)
      if (swimming) return { x, y: y + .65, z, enabled: true, swimming, riding: false, immune: false }
    },
    // Snapshots repeat the catch until Santa returns. Only animate its first arrival.
    catchOnce(event: SantaCatch, now: number) {
      if (catchAt(now) || !Number.isSafeInteger(event.at) || event.at <= 0 || event.at > now + 1000 ||
        Math.floor(event.at / SANTA_LAP) !== Math.floor(now / SANTA_LAP) || !santaRoute(level, event.at).swimming) return false
      caught = { shark: event.shark, at: event.at }
      return true
    },
  }
}
