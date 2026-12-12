import { MathUtils, type Object3D } from 'three'
import { FLOOR_X, FLOOR_Z, type DanceClock } from './party-dance'
import type { Shark } from './water-sharks'
import type { Raid } from './grouch-timing'

const { clamp, lerp, smoothstep } = MathUtils
const outerPair = (s: Shark) => s.homeZ < -120

// Keep the networked swim position as the return point. Both peers move the
// same four meshes along this reversible route without sending dry swim data.
export function stepSharkParty(s: Shark, active: boolean, dt: number, now: number, wallTime: number, raid?: Raid) {
  if (s.kind !== 'cave' || s.dead || !Number.isFinite(dt) || dt <= 0 || dt > .25) return
  const age = raid ? wallTime - raid.start : 0
  // Send the two closest to the escape route back before Crank reaches the lake.
  const guard = outerPair(s) && age >= 41000 && age < 60000 && !raid?.defeat
  const ready = now >= Math.max(s.kissUntil ?? 0, s.gulpUntil ?? 0) * 1000
  const duration = outerPair(s) ? 3.7 : 4.8
  s.party = clamp(s.party + dt / duration * (active && ready && !guard ? 1 : -1.25), 0, 1)
}

const arc = (t: number) => 4 * t * (1 - t)
const turn = Math.PI * 2

/** Swim in lanes, breach over the sloping shore, then hop to the sides of the floor. */
export function danceShark(mesh: Object3D, s: Shark, water: number, clock: DanceClock, still: boolean, dt: number, returning: boolean) {
  const outer = outerPair(s), side = Math.sign(s.homeX)
  const t = s.party
  const swim = clamp(t / .48, 0, 1)
  const leap = clamp((t - .48) / .32, 0, 1)
  const hop = clamp((t - .8) / .2, 0, 1)
  const land = smoothstep(t, .85, 1)
  const lane = side * (outer ? 5.6 : 1.8)
  const bank = outer ? (side < 0 ? -8.4 : 3.6) : (side < 0 ? -7 : -.5)
  const x = FLOOR_X + side * (outer ? 9.9 : 3.3)
  const z = FLOOR_Z + (outer ? -.3 : 4.3)
  const beat = still ? 0 : clock.beat
  const wave = Math.sin(beat * Math.PI * .5)
  const rock = Math.sin(beat * Math.PI)
  const bounce = arc(beat % 1)
  const bow = still ? 0 : clock.bow
  const spin = smoothstep(beat % 16, outer ? 12 : 14, outer ? 14 : 16)
  const step = side * .34 * wave
  const pitch = -.38 - .15 * bounce + .4 * bow
  // The bottom tail tip lands on the beat. Lift the whole body as the nose tips up.
  const size = lerp(1, outer ? .81 : .68, smoothstep(t, .48, .8))
  const height = size * (.85 * Math.cos(pitch) - 2.75 * Math.sin(pitch)) + .09 + .4 * bounce
  const runX = lerp(s.x, lane, smoothstep(swim, 0, .94))
  const runY = lerp(s.y, water - .75, smoothstep(swim, 0, .65))
  const jump = still ? 0 : 3.7 * arc(leap) + 1.35 * arc(hop)
  mesh.position.set(
    lerp(lerp(runX, bank, leap), x + step, hop),
    lerp(lerp(runY, water + 4.45, leap), water + 3 + height, hop) + jump,
    lerp(lerp(lerp(s.z, -153, swim), -169.8, leap), z, hop),
  )
  let yaw = swim < 1 ? Math.atan2(lane - s.x, -153 - s.z) :
    leap < 1 ? Math.atan2(bank - lane, -16.8) : Math.atan2(x - bank, z + 169.8)
  if (returning) yaw += Math.PI
  const facing = -side * (outer ? 1.17 : 1.39) + .32 * wave
  const delta = yaw - s.heading
  s.heading += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-12 * dt))
  yaw = s.heading
  const finish = facing + side * turn * spin - yaw
  yaw += land * Math.atan2(Math.sin(finish), Math.cos(finish))
  const tilt = still ? 0 : (returning ? 1 : -1) * lerp(.68 - .99 * leap, .46 - .74 * hop, smoothstep(t, .77, .84))
  mesh.rotation.set(lerp(smoothstep(t, .4, .52) * tilt, pitch, land), yaw, side * .37 * rock * land, 'YXZ')
  mesh.scale.setScalar(size)
}
