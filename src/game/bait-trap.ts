// A dry pocket on the bedroom side of the grotto. The lake is 3 m below the rim.
export const HATCH = { x: 15, z: -175.9, half: 2, depth: 2.5 } as const
export const BAIT_STAND = { x: 9.5, z: -177.3 } as const
export function overHatch(x: number, z: number, inset = 0) {
  return Math.max(Math.abs(x - HATCH.x), Math.abs(z - HATCH.z)) < HATCH.half - inset
}
