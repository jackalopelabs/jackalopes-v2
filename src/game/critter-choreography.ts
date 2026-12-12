import * as THREE from 'three'
import type { Present } from './christmas-presents'
import { DANCE_SLOTS, slotX, slotZ, type DanceClock } from './party-dance'

const { smoothstep, lerp } = THREE.MathUtils
const turn = Math.PI * 2
const feet: Record<Present['toy'], number> = {
  duck: .57, pig: 1.24, snowbunny: .65, pickle: .68, axolotl: .63, octopus: .54,
  pancakes: .54, kittycorn: .65, penguin: 1.21, saucer: 1.22, banana: .71, dino: .7,
}

/** One bar per soloist during the sax break, with a beat to step forward and back. */
export function soloAmount(beat: number, slot: number) {
  const count = beat - 144 - slot * 4
  return smoothstep(count, 0, 1) * (1 - smoothstep(count, 3, 4))
}

/** Interpolate in gift-local space. All motion comes from the playhead, never the frame rate. */
export function danceToy(gift: Present, friend: THREE.Mesh, prop: THREE.Mesh | null, camera: THREE.Vector3,
  entrance: number, clock: DanceClock, still: boolean) {
  const { toy, x, z } = gift
  const slot = DANCE_SLOTS[toy]
  const flight = still ? 1 : smoothstep(entrance, .48, slot < 6 ? 1.84 : 1.52)
  const planted = smoothstep(flight, .8, 1)
  const b = still ? 0 : clock.beat
  const solo = soloAmount(b, slot)
  const count = b % 16
  const side = slot % 2 ? -1 : 1
  const step = Math.sin(b * Math.PI / 2)
  const rock = Math.sin(Math.PI * b)
  const lift = Math.abs(rock)
  const phase = b % 1
  const jump = 4 * phase * (1 - phase)
  const wing = slot < 6 ? 1 : -1
  const flying = toy === 'penguin' || toy === 'saucer' || toy === 'pig'
  const travel = (.24 + .12 * solo) * (count < 8 ? step : side * step)
  const roll = smoothstep(count, 11 + (slot % 6) * .5, 13 + (slot % 6) * .5)
  const spin = side * turn * (roll + smoothstep(b - 144 - slot * 4, 1, 3))
  const leap = (.16 + .34 * solo + (toy === 'snowbunny' ? .21 : 0)) * jump
  const hover = flying ? .27 * step + .12 * lift : 0
  const base = feet[toy] + hover + leap
  const size = 1 + .21 * solo

  friend.position.x = (slotX(slot) - x + travel) * flight
  friend.position.z = lerp(friend.position.z, slotZ(slot) - z + wing * (.25 * rock + .68 * solo), flight)
  friend.position.y = lerp(friend.position.y, base * size, flight) + (slot < 6 ? 6 : 3.5) * flight * (1 - flight)
  clock.marks[slot * 3] = x + friend.position.x
  clock.marks[slot * 3 + 1] = z + friend.position.z
  clock.marks[slot * 3 + 2] = solo
  friend.scale.multiplyScalar(size)
  const squash = planted * .105 * (lift - .5)
  friend.scale.y *= 1 + squash
  friend.scale.x *= 1 - squash * .65
  const facing = Math.atan2(camera.x - x - friend.position.x, camera.z - z - friend.position.z)
  const bow = b > 286 ? Math.sin((b - 286) * Math.PI / 2) : 0
  friend.rotation.set(planted * (.12 * lift + .64 * bow), facing + planted * .28 * step + spin,
    planted * rock * (toy === 'pickle' ? .42 : .21) * side, 'YXZ')
  if (!prop) return
  // Accessories have their own musical subdivisions, relative to the moving body.
  prop.rotation.set(0, 0, 0)
  prop.scale.setScalar(1)
  switch (toy) {
    case 'axolotl':
      prop.position.y = .523 + .38 * lift
      prop.rotation.y = turn * b / 8
      prop.rotation.z = .21 * rock
      break
    case 'octopus': {
      const toss = (b % 4) / 4
      prop.position.set(-.801, .112 + 4.6 * toss * (1 - toss), .382)
      prop.rotation.x = .4 + turn * smoothstep(toss, .08, .92)
      prop.rotation.y = b * Math.PI / 2
      break
    }
    case 'pancakes':
      prop.position.y = .462 + Math.abs(step) * .38
      prop.rotation.z = Math.PI * smoothstep(b % 2, .2, 1.8)
      prop.rotation.y = .37
      break
    case 'kittycorn':
      friend.rotation.z += turn * smoothstep(b % 8, 4, 6)
      prop.rotation.set(.34, b * Math.PI / 2, 0)
      break
    case 'penguin':
      prop.position.y = -.46
      prop.scale.y = .79 + .33 * rock + .11 * Math.sin(b * turn * 2)
      break
    case 'saucer':
    case 'banana':
      prop.rotation.y = b * Math.PI
      break
    case 'dino':
      prop.rotation.y = -b * Math.PI / 2
      prop.scale.x = prop.scale.z = 1 + .17 * lift
      break
  }
}
