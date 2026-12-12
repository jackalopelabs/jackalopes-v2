import type { RapierCollider, RapierContext, RapierRigidBody } from '@react-three/rapier'

// Movement uses the same compact capsule for local and remote characters.
// Larger combat hit volumes remain sensors and are excluded from movement queries.
export const CHARACTER_CAPSULE = { halfHeight: 0.85, radius: 0.35 } as const
export const JACKALOPE_CAPSULE_Y = -0.65
export const JACKALOPE_FEET = CHARACTER_CAPSULE.halfHeight + CHARACTER_CAPSULE.radius - JACKALOPE_CAPSULE_Y
export const CHARACTER_SKIN = 0.1

// The render loop can run twice before Rapier consumes the next kinematic pose.
// Sweep from the same position that will receive the movement, even after a teleport.
export function syncJackalopeCollider(world: RapierContext['world'], body: RapierRigidBody,
  collider: RapierCollider, position: { x: number; y: number; z: number }) {
  const center = collider.translation()
  // Ignore single-precision rounding across the 800m map.
  if (Math.abs(center.x - position.x) < .00005 &&
      Math.abs(center.y - position.y - JACKALOPE_CAPSULE_Y) < .00005 &&
      Math.abs(center.z - position.z) < .00005) return
  body.setTranslation(position, true)
  world.propagateModifiedBodyPositionsToColliders()
}
