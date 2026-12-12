import { caveFloorAt, CAVE_MOUTH } from './adventure-caves'
import { CHARACTER_SKIN, JACKALOPE_FEET } from './character-physics'
import { isInRabbitHoleFootprint } from './rabbit-hole-opening'
import type { TerrainLevelDocument } from './terrain/level-document'
import { terrainHeightAt } from './terrain/water-physics'

type Point = { x: number; y: number; z: number }

// Preserve Rapier's normal clearance across triangle seams. Ignore millimetre
// rounding so the regular contact solver still handles slopes, jumps and props.
export function missedLandingY(level: TerrainLevelDocument, from: Point, to: Point): number | null {
  const height = terrainHeightAt(level, to.x, to.z)
  if (height === null) return null // off the map
  const surface = height - .02
  const clearance = JACKALOPE_FEET + CHARACTER_SKIN
  const bottom = to.y - clearance + .001
  if (bottom >= surface) return null

  const mouth = Math.abs(to.x) < CAVE_MOUTH.halfWidth &&
    to.z > CAVE_MOUTH.backZ && to.z < CAVE_MOUTH.frontZ
  // Use the previous feet to distinguish a surface landing from a player
  // already underground, even if a single step crosses the entire roof.
  const previousSurface = terrainHeightAt(level, from.x, from.z)
  if (previousSurface === null) return null
  const underground = from.y - JACKALOPE_FEET < previousSurface - .02 - CHARACTER_SKIN &&
    caveFloorAt(level, from.x, from.z) !== null
  if (underground || mouth || isInRabbitHoleFootprint(to.x, to.z)) {
    const cave = caveFloorAt(level, to.x, to.z)
    return cave !== null && bottom < cave ? cave + clearance : null
  }
  return surface + clearance
}
