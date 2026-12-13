import { caveFloorAt, caveLayout, containsCave } from './adventure-caves'
import { canUsePartySwitch, PARTY_SWITCH, type PartyPoint } from './cave-party-room'
import { terrainHeightAt, waterSurfaceAt } from './terrain/water-physics'
import type { TerrainLevelDocument } from './terrain/level-document'
import { TERRAIN_SIZE } from './terrain/level-document'
import type { GuardMotion } from './cave-lifeguard'
import { CHARACTER_SKIN, JACKALOPE_FEET } from './character-physics'
import { CAVE_HOT_TUB_POSITION } from './cave-hot-tub'

export const SWITCH_STOP = { x: PARTY_SWITCH.x + .55, z: PARTY_SWITCH.z + .67 }
export const SNARE_RADIUS = 1.25
export const HOLD_MS = 1500
export const POP_MS = 3600
export type Snare = PartyPoint & { at: number; revision: number; actor: string; spent: boolean }

export function readSnare(current: Snare | undefined, value: unknown, now: number) {
  if (!value || typeof value !== 'object') return current
  const { x, y, z, at, actor, revision, spent } = value as Snare
  if (![x, y, z].every(Number.isFinite) || Math.max(Math.abs(x), Math.abs(z)) > TERRAIN_SIZE / 2 ||
    Math.abs(y) > TERRAIN_SIZE || !Number.isSafeInteger(at) || at <= 0 || at > now + 5000 ||
    typeof actor !== 'string' || !actor || actor.length > 120 || typeof spent !== 'boolean' ||
    !Number.isSafeInteger(revision) || revision < 1) return current
  if (current) {
    if (revision < current.revision || (revision === current.revision && actor < current.actor)) return current
    // A delayed placement or snapshot must never re-arm a used ribbon.
    if (revision === current.revision && actor === current.actor)
      return spent && !current.spent ? { ...current, spent: true } : current
  }
  return { x, y, z, at, actor, revision, spent }
}

export function snareSpot(level: TerrainLevelDocument, p: GuardMotion): PartyPoint | undefined {
  if (!p.enabled || p.riding || p.swimming) return
  const { x, y, z } = p
  const cave = containsCave(level, x, y, z)
  const ground = cave ? caveFloorAt(level, x, z) : terrainHeightAt(level, x, z)
  // Rapier's contact flag can flicker while the bunny is standing still.
  if (ground === null || !Number.isFinite(y) ||
      Math.abs(y - ground - JACKALOPE_FEET - CHARACTER_SKIN) > (p.grounded ? .65 : .2)) return
  if (cave && Math.hypot((x - CAVE_HOT_TUB_POSITION.x) / 3.3, (z - CAVE_HOT_TUB_POSITION.z) / 2.5) < 1) return
  if (cave ? ground < caveLayout(level).waterLevel : waterSurfaceAt(level, x, z) !== null) return
  if (cave && canUsePartySwitch(ground, p)) return { ...SWITCH_STOP, y: ground }
  return { x, y: ground, z }
}

// One continuous hold per placement. Movement restarts the countdown.
export function createSnareHold() {
  let start = 0, origin: PartyPoint | undefined, latched = false
  return (down: boolean, spot: PartyPoint | undefined, now: number) => {
    if (!down) latched = false
    if (!down || !spot || latched) {
      origin = undefined
      return 0
    }
    if (!origin || Math.hypot(spot.x - origin.x, spot.y - origin.y, spot.z - origin.z) > .48) {
      origin = spot
      start = now
    }
    latched = now - start >= HOLD_MS
    return latched ? 1 : (now - start) / HOLD_MS
  }
}
