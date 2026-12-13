import { HATCH } from './bait-trap'
import { caveFloorAt, caveLayout } from './adventure-caves'
import { createSpiralWaterslide } from './cave-rabbit-hole'
import { terrainHeightAt } from './terrain/water-physics'
import { PARTY_SWITCH } from './cave-party-room'
import { SNARE_RADIUS, SWITCH_STOP, POP_MS, type Snare } from './ribbon-snare'
import { PRESENTS } from './christmas-presents'
import { AISLE_MS, trapArrival, DEPART_MS, CLIMB_MS, CUT_MS, HOME_MS, LOOT, RESTORE_MS, lootCount, type Raid } from './grouch-timing'
import type { TerrainLevelDocument } from './terrain/level-document'
import type { createCavePartyPeer } from './cave-party-state'
import type { SharkSwimmer } from './water-sharks'

const [first, second, third] = LOOT.map(({ gift }) => PRESENTS[gift])
const { x: switchX, z: switchZ } = SWITCH_STOP
// Seconds, x, z. Cross the dance aisle, reach over each box, then take
// a victory lap through the lake before doubling back past the sauna.
const theftAndEscape = [
  [35, first.x - .84, first.z], [36.25, first.x - .84, first.z],
  [38, second.x, second.z + .84], [39.25, second.x, second.z + .84],
  [41, third.x, third.z + .84], [42.35, third.x, third.z + .84],
  [44.6, 0, -168], [48, 3, -151], [51, 9, -141], [54, 9, -141],
  [57.5, 3, -153], [60.4, 4.9, -171], [63, 4.9, -188.4],
]

const landingPath = [[21, 4.9, -188.4], [23.4, 4.9, -175.9]]
const trip = [
  ...landingPath, [27.8, -18, -175.9],
  [30.5, switchX, switchZ], [32.75, switchX, switchZ],
  ...theftAndEscape,
]
// With the music already off, sneak from the dance aisle to the first
// parcel. Rejoin the regular route for the theft, lake and return climb.
const quietTrip = [
  ...landingPath, [30, -14.9, -177.8],
  ...theftAndEscape,
]

export type Grouch = ReturnType<typeof createGrouch>
export function createGrouch(level: TerrainLevelDocument) {
  const slide = createSpiralWaterslide(level)
  const home = slide.start.clone()
  home.x -= 3.1
  home.z -= .55
  home.y = terrainHeightAt(level, home.x, home.z)!
  const water = caveLayout(level).waterLevel
  const landing = caveFloorAt(level, trip[0][1], trip[0][2])!
  let peer: ReturnType<typeof createCavePartyPeer> | undefined
  function route(ms: number, raid = peer?.state.raid) {
    const arrival = raid && trapArrival(raid)
    if (raid && raid.baitAt && arrival) {
      const turn = Math.max(AISLE_MS, raid.baitAt - raid.start)
      if (ms >= turn) {
        // Retrace the walk to the clear aisle, then head across to the gift.
        // Use the original interpolated position, even for a last-second lure.
        const origin = normalRoute(turn, raid.quiet)
        const aisleX = Math.max(-18, origin.x)
        const dx = aisleX - origin.x, dz = HATCH.z - origin.z
        const first = Math.hypot(dx, dz)
        const progress = Math.min(1, (ms - turn) / (arrival - raid.start - turn))
        const distance = progress * (first + HATCH.x - aisleX)
        const returning = distance < first
        return { x: returning ? origin.x + dx * distance / first : aisleX + distance - first,
          z: returning ? origin.z + dz * distance / first : HATCH.z,
          y: landing, yaw: returning ? Math.atan2(dx, dz) : Math.PI / 2,
          idle: progress === 1, swimming: false, riding: false }
      }
    }
    return normalRoute(ms, raid?.quiet)
  }
  function normalRoute(ms: number, quiet = false) {
    const up = ms >= CLIMB_MS - 1000
    const t = ms / 1000
    if (ms < 4000 || ms >= HOME_MS - 1000) {
      const f = Math.min(1, Math.max(0, up ? 82 - t : t - DEPART_MS / 1000))
      const p = home.clone().lerp(slide.start, f)
      p.y += 4 * f * (1 - f)
      return { x: p.x, y: p.y, z: p.z, yaw: f ? (up ? -1.75 : 1.39) : .52,
        idle: !f, swimming: false, riding: false }
    }
    if (ms < 21000 || up) {
      const jump = Math.max(0, up ? 64 - t : t - 20)
      const f = Math.min(1, up ? (81 - t) / 17 : (t - 4) / 16)
      const p = slide.curve.getPointAt(f)
      const tangent = slide.curve.getTangentAt(f)
      const dx = trip[0][1] - slide.end.x, dz = trip[0][2] - slide.end.z
      const yaw = (jump ? Math.atan2(dx, dz) : Math.atan2(tangent.x, tangent.z)) + (up ? Math.PI : 0)
      return { x: p.x + dx * jump, z: p.z + dz * jump, yaw, idle: false, swimming: false, riding: true,
        y: p.y + (landing - p.y) * jump + 7.6 * jump * (1 - jump) }
    }
    const path = quiet ? quietTrip : trip
    const i = path.findIndex(([time]) => time > t)
    const [a, x0, z0] = path[i - 1], [b, x1, z1] = path[i]
    const f = (t - a) / (b - a)
    const x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f
    const floor = caveFloorAt(level, x, z)!
    const idle = x0 === x1 && z0 === z1
    const yaw = !idle ? Math.atan2(x1 - x0, z1 - z0) : t < 33 ? PARTY_SWITCH.yaw + Math.PI :
      t < 37 ? Math.PI / 2 : t < 43 ? Math.PI : -.2
    return { x, z, y: Math.max(floor, water - .77), yaw, idle, swimming: floor < water - .77, riding: false }
  }
  // Search the shared route once per placement or trip, independent of frame
  // rate. Never test the slide overhead against a ribbon on the cave floor.
  let cached: { snare: Snare; raid: Raid; at?: number } | undefined
  function catchTime(snare: Snare, raid: Raid) {
    if (cached?.snare === snare && cached.raid === raid) return cached.at
    cached = { snare, raid }
    const from = Math.max(DEPART_MS, snare.at - raid.start)
    for (const [start, end] of [[DEPART_MS, 3999], [21000, 62999], [81000, HOME_MS]]) {
      for (let ms = Math.max(from, start); ms <= end; ms += 40) {
        const p = route(ms, raid)
        if (!p.swimming && !p.riding && Math.abs(p.y - snare.y) < .8 &&
            Math.hypot(p.x - snare.x, p.z - snare.z) <= SNARE_RADIUS) {
          cached.at = raid.start + ms
          return cached.at
        }
      }
    }
  }
  return {
    home, route, catchTime,
    bind(value: typeof peer) { peer = value },
    get raid() { return peer?.state.raid },
    stolen(index: number, now: number) {
      const count = lootCount(peer?.state.raid, now)
      return LOOT.some((item, i) => i < count && item.gift === index)
    },
    defeat(at: number, shark?: number) { peer?.defeat(at, shark) },
    swimmer(now: number): SharkSwimmer | undefined {
      const raid = peer?.state.raid
      if (!peer?.state.on || !raid || raid.defeat) return
      const age = now - raid.start
      if (age < 46000 || age >= 60000) return
      const p = route(age)
      if (p.swimming) return { x: p.x, y: p.y + .45, z: p.z, swimming: true, enabled: true, immune: false, riding: false }
    },
    hint(now: number) {
      const raid = peer?.state.raid
      if (!raid) return ''
      const age = now - raid.start
      if (age >= RESTORE_MS) return ''
      if (raid.defeat?.trapped) return now - raid.defeat.at < 4300 ? '🎁 GOTCHA! Crank fell for it!' : ''
      if (raid.defeat?.snared) {
        const elapsed = now - raid.defeat.at
        if (elapsed < POP_MS) return '🎀 Gotcha! Crank is upside down!'
        return elapsed < POP_MS + 2200 ? '✨ POOF! Presents saved!' : ''
      }
      if (raid.defeat) return now - raid.defeat.at > 3800 ? '' : raid.defeat.shark === undefined
        ? '💥 You stopped Crank! Presents safe!' : '🦈 GULP! The sharks saved Christmas!'
      if (raid.baitAt) {
        if (!trapArrival(raid)) return '🎁 Bait ready for his next slide ride!'
        return age < 21000 ? '🎁 Crank spotted the bait! Here he comes!' : '🦝 He’s running for the trapdoor!'
      }
      if (raid.bedtime && age < 20000) return '🤫 Lights out! Crank is coming down the spiral slide!'
      if (raid.bedtime && age < 23500) return '🦝 There he is! By the hot tub!'
      if (raid.again && age >= 60000 && age < HOME_MS) return '🦝 Crank is climbing up for another ride!'
      if (age >= 17000 && age < 21000) return '🦝 Crank is coming down the slide!'
      if (raid.quiet && age < 36000) return '🦝 He’s sneaking up on the presents!'
      if (age >= 26000 && age < CUT_MS) return '🦝 Crank is after the music switch!'
      if (age >= 36000 && age < 44000) return '🎁 Crank stole ' + lootCount(raid, now) + ' of 3 presents!'
      if (age >= CUT_MS && age < 57000 && !peer?.state.on) return '🎵 Turn the music back on to call the sharks!'
      if (age >= 46000 && age < 56500) return '🦈 Crank is in the lake!'
      if (age >= 58000 && age < 65000) return '🦝 Catch him before he climbs the slide!'
      if (age >= HOME_MS && age < HOME_MS + 4500) return '🎁 Crank hid the presents on the mountain!'
      return ''
    },
  }
}
