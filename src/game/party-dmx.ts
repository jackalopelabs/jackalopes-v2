import * as THREE from 'three'
import { FLOOR_X, FLOOR_Z } from './party-dance'

export const SCENES = ['Auto', 'Prism', 'Orbit', 'Aurora', 'Gold'] as const
export type Scene = typeof SCENES[number]
export const CHANNELS = ['master', 'lasers', 'spots', 'mirror'] as const
export type Mix = { scene: Scene } & Record<typeof CHANNELS[number], number>
export type Desk = Mix & { revision: number; actor: string }
export const DEFAULT_MIX: Mix = { scene: 'Auto', master: 226, lasers: 235, spots: 208, mirror: 220 }

// A separate revision lets a light cue and a song skip arrive in either order.
export function readDesk(current: Desk, candidate: unknown): Desk {
  if (!candidate || typeof candidate !== 'object') return current
  const next = candidate as Desk
  if (!Number.isSafeInteger(next.revision) || next.revision < 1 || next.revision < current.revision ||
      typeof next.actor !== 'string' || !next.actor || next.actor.length > 120 ||
      (next.revision === current.revision && next.actor <= current.actor) || !SCENES.includes(next.scene) ||
      CHANNELS.some(key => !Number.isInteger(next[key]) || next[key] < 0 || next[key] > 255)) return current
  const { scene, master, lasers, spots, mirror, revision, actor } = next
  return { scene, master, lasers, spots, mirror, revision, actor }
}

const palettes = {
  Prism: ['#00fbff', '#7960ff', '#ff28bf', '#ff8434', '#ffee51', '#39ff92'],
  Orbit: ['#9072ff', '#e637ff', '#ff358d', '#78deff', '#4b62ff', '#bb68ff'],
  Aurora: ['#02f9ae', '#83ff9b', '#13ffec', '#41caff', '#677aff', '#00efcc'],
  Gold: ['#ff8430', '#ffce28', '#fff6bd', '#ffb529', '#ff5670', '#ff9c40'],
}
const looks = ['Prism', 'Orbit', 'Aurora', 'Gold'] as const
export function activeLook(scene: Scene, beat: number) {
  return scene === 'Auto' ? looks[Math.floor(beat / 16) % looks.length] : scene
}
export function createShow() {
  return {
    beat: 0, pulse: 0, master: 0, lasers: 0, spots: 0, mirror: 0, projecting: false,
    fade: 1, previous: activeLook('Auto', 0), target: new THREE.Vector3(),
    look: activeLook('Auto', 0), colors: palettes.Prism.map(c => new THREE.Color(c)),
  }
}
export type Show = ReturnType<typeof createShow>
const swatches = looks.map(look => palettes[look].map(c => new THREE.Color(c)))
export function cueShow(show: Show, desk: Mix, beat: number, pulse: number, blend: number, still: boolean) {
  show.beat = still ? 0 : beat
  show.pulse = still ? 0 : pulse
  show.look = activeLook(desk.scene, show.beat)
  show.master = blend * desk.master / 255
  for (const key of ['lasers', 'spots', 'mirror'] as const) show[key] = show.master * desk[key] / 255
  const index = looks.indexOf(show.look)
  // Crossfade over the first two beats of the new phrase, including for late joins.
  const fade = desk.scene === 'Auto' && show.beat >= 16 ? THREE.MathUtils.smoothstep(show.beat % 16, 0, 2) : 1
  const previous = (index + looks.length - 1) % looks.length
  show.previous = looks[previous]
  show.fade = fade
  for (let i = 0; i < show.colors.length; i++) {
    show.colors[i].copy(swatches[(index + looks.length - 1) % looks.length][i]).lerp(swatches[index][i], fade)
  }
}

// Two low projectors at the back and two overhead at the front of the dance floor.
export const PROJECTORS = [
  [-8.8, 3.4, -181.3], [8.8, 3.4, -181.3], [-6.9, 7.4, -173.2], [6.9, 7.4, -173.2],
] as const

/** Write a ray target in world space. All motion is a function of the shared beat. */
export function aimLaser(to: THREE.Vector3, show: Show, floor: number, bank: number, fan: number) {
  laserTarget(to, show, floor, bank, fan, show.look)
  if (show.fade < 1) to.lerp(laserTarget(show.target, show, floor, bank, fan, show.previous), 1 - show.fade)
  // Fan out to the wings so the lyrics remain clear in every scene.
  if (show.projecting) to.x = FLOOR_X + (bank % 2 ? 1 : -1) * (10 + Math.abs(to.x - FLOOR_X) * .75)
  return to
}

function laserTarget(to: THREE.Vector3, show: Show, floor: number, bank: number, fan: number, look: Show['look']) {
  const side = bank % 2 ? 1 : -1, high = bank >= 2
  const t = show.beat * Math.PI / 8 + (high ? Math.PI / 2 : 0)
  let x: number, y: number
  switch (look) {
    case 'Prism':
      x = -side * (4 + 4 * Math.sin(t) + fan * 9)
      y = 5.2 + fan * (3 + Math.sin(t)) + 1.5 * Math.cos(t + side)
      break
    case 'Orbit': {
      const angle = fan * 2.72 + t * side
      x = 7.2 * Math.cos(angle) + side * 2
      y = 5.3 + 3.5 * Math.sin(angle)
      break
    }
    case 'Aurora':
      x = fan * 12 - side * 3
      y = 5.6 + 2.7 * Math.sin(fan * 3.7 + side * t) + (high ? 1 : -1)
      break
    case 'Gold':
      x = -side * (4 + Math.sin(t) * 3) + Math.cos(fan * 2.5 + t) * 8
      y = 5.4 + Math.sin(fan * 2.5 + t) * (2.4 + show.pulse * .8)
      break
  }
  return to.set(FLOOR_X + x, floor + Math.max(2.5, y), high ? -190 : -172.2)
}

export function aimSpot(to: THREE.Vector3, show: Show, floor: number, i: number, count: number) {
  const t = show.beat * Math.PI / 8
  const u = (i + .5) / count
  const a = t + u * 2 * Math.PI
  const orbit = show.look === 'Orbit' ? show.fade : show.previous === 'Orbit' ? 1 - show.fade : 0
  const x = THREE.MathUtils.lerp((u - .5) * 13 + Math.sin(a * 2) * 1.8, 6.6 * Math.sin(a), orbit)
  const z = THREE.MathUtils.lerp(2.1 * Math.sin(a + t), 2.2 * Math.cos(a), orbit)
  return to.set(FLOOR_X + x, floor + .047, FLOOR_Z + z)
}
