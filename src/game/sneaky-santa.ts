import { caveFloorAt, caveLayout } from './adventure-caves'
import { createSpiralWaterslide } from './cave-rabbit-hole'
import { INITIAL_CAVE_PARTY, type CavePartyState } from './cave-party-state'
import { FLOOR_X, FLOOR_Z } from './party-dance'
import { SANTA_ARRIVAL, SANTA_LAP, SANTA_RIDE, santaTime } from './santa-timing'
import type { TerrainLevelDocument } from './terrain/level-document'
import type { SharkSwimmer } from './water-sharks'

export { SANTA_LAP, SANTA_RIDE, SANTA_ARRIVAL } from './santa-timing'
export const SANTA_ID = 'sneaky-santa'
export const SANTA_SPIN = 1650
export const SANTA_BREACH = 930

// Seconds after the slide, x, z. The gap alongside the sauna leads straight
// into the aisle between the two rows of dancing critters.
const path: [number, number, number][] = [
  [1, 4.9, -188.4], [3.5, 4.9, FLOOR_Z], [(SANTA_ARRIVAL - SANTA_RIDE) / 1000, FLOOR_X, FLOOR_Z],
  [8.3, -15.7, -179], [9.6, -15.7, -179], [11.3, -12.6, -171.95],
  [13.3, -4, -171.5], [15.4, 0, -164], [16.3, 0, -164],
  [19.3, 1, -153], [22.3, 7, -142], [24.4, 7, -142],
  [27.4, -1, -155], [30, -3, -168],
]

export function santaRoute(level: TerrainLevelDocument, now: number, party = INITIAL_CAVE_PARTY) {
  const time = santaTime(now, party)
  const t = (time - SANTA_RIDE) / 1000
  const dancing = party.on && time === SANTA_ARRIVAL
  if (t < 1) {
    const slide = createSpiralWaterslide(level)
    const progress = Math.min(1, time / SANTA_RIDE)
    const point = slide.curve.getPointAt(progress)
    const tangent = slide.curve.getTangentAt(progress)
    const riding = t < 0
    const jump = Math.max(0, t)
    const [, landingX, landingZ] = path[0]
    const dx = landingX - slide.end.x, dz = landingZ - slide.end.z
    // The root is at boot level. Lower it to seat him in the channel, then
    // launch over the stone lip and land on the dry floor beside the tub.
    const seat = -.28 + .34 * Math.max(0, -tangent.y)
    const floor = caveFloorAt(level, landingX, landingZ)!
    const y = (point.y + seat) * (1 - jump) + floor * jump + 7.6 * jump * (1 - jump)
    return { x: point.x + dx * jump, y, z: point.z + dz * jump, t, riding, dancing,
      swimming: false, paused: false, yaw: riding ? Math.atan2(tangent.x, tangent.z) : Math.atan2(dx, dz) }
  }
  const i = path.findIndex(([at]) => at > t)
  const [from, x0, z0] = path[i - 1], [to, x1, z1] = path[i]
  const dx = x1 - x0, dz = z1 - z0
  const paused = dx === 0 && dz === 0
  const f = (t - from) / (to - from)
  const x = x0 + dx * f, z = z0 + dz * f
  const floor = caveFloorAt(level, x, z)!, water = caveLayout(level).waterLevel
  const swimming = floor < water - 1
  const y = Math.max(floor, water - 1)
  return { x, y, z, t, riding: false, dancing, paused, swimming,
    yaw: dancing ? 0 : paused ? (x > 0 ? -.65 : .65) : Math.atan2(dx, dz) }
}

export type SantaCatch = { shark: number; at: number }
export type Santa = ReturnType<typeof createSanta>

export function createSanta(level: TerrainLevelDocument) {
  let party = INITIAL_CAVE_PARTY
  let caught: SantaCatch | undefined
  let taggedAt = -Infinity
  const trip = (now: number) => Math.floor((now - (party.santaStart ?? 0)) / SANTA_LAP)
  const route = (now: number) => santaRoute(level, now, party)
  function catchAt(now: number) {
    return caught && trip(caught.at) === trip(now) ? caught : undefined
  }
  return {
    catchAt, route,
    syncParty(state: CavePartyState) {
      if (state === party) return
      party = state
      if (party.on) caught = undefined
    },
    get taggedAt() { return taggedAt },
    reset() { caught = undefined; taggedAt = -Infinity },
    available(now: number) { return !catchAt(now) && now - taggedAt >= SANTA_SPIN },
    tag(at: number) { taggedAt = at },
    swimmer(now: number): SharkSwimmer | undefined {
      if (party.on || catchAt(now) || santaTime(now, party) < SANTA_ARRIVAL) return
      const { x, y, z, swimming } = route(now)
      if (swimming) return { x, y: y + .65, z, enabled: true, swimming, riding: false, immune: false }
    },
    // Snapshots repeat the catch until Santa returns. Only animate its first arrival.
    catchOnce(event: SantaCatch, now: number) {
      if (party.on || catchAt(now) || !Number.isSafeInteger(event.at) || event.at <= 0 || event.at > now + 1000 ||
        trip(event.at) !== trip(now) || !route(event.at).swimming) return false
      caught = { shark: event.shark, at: event.at }
      return true
    },
  }
}
