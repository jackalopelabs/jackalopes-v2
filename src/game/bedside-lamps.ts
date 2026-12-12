export const BEDS = {
  everly: { x: -16, z: -188.2, lampX: 1.76, lampZ: -1.06, shadeY: 1.3 },
  daddy: { x: 16, z: -184.6, lampX: -2.05, lampZ: -1.22, shadeY: 1.44 },
} as const
export type BedOwner = keyof typeof BEDS

export const LAMP_REACH = 2.25

/** Reach from the nightstand or the pillows without extending into the sauna door controls. */
export function canUseBedsideLamp(owner: BedOwner, floor: number, player?: { x: number; y: number; z: number }) {
  const bed = BEDS[owner]
  if (!player || !(player.y >= floor + .4 && player.y <= floor + 4.2)) return false
  const x = player.x - bed.x, z = player.z - bed.z
  const byPillows = Math.abs(x) <= 1.15 && z >= -1.6 && z <= .1
  return byPillows || Math.hypot(x - bed.lampX, z - bed.lampZ) < LAMP_REACH
}

/** A live press that puts both lamps out starts one visit. Restoring the room
 * from snapshots on join only establishes the current light levels. */
export function createBedtime() {
  const dark = { everly_lamp: 0, daddy_lamp: 0 }
  let pending: string | undefined
  return {
    update(lamp: keyof typeof dark, state: { on: boolean; revision: number }, snapshot: boolean) {
      const wasLit = !dark[lamp]
      dark[lamp] = state.on ? 0 : state.revision
      if (state.on) pending = undefined
      else if (wasLit && !snapshot && dark.everly_lamp && dark.daddy_lamp)
        pending = dark.everly_lamp + '/' + dark.daddy_lamp
    },
    consume() {
      const visit = pending
      pending = undefined
      return visit
    },
  }
}
