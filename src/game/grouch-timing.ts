// One shared clock for the switch, stolen boxes, route and late joiners.
export const GROUCH_ID = 'mountain-crank'
// Skip only the idle wait at the den. The leap onto the deck and full ride still play.
export const DEPART_MS = 3000
export const CUT_MS = 32_000
export const CLIMB_MS = 64_000
export const HOME_MS = 82_000
export const RESTORE_MS = 105_000
export const NEXT_VISIT_MS = 270_000
export const LOOT = [
  { gift: 5, at: 36_000 },
  { gift: 7, at: 39_000 },
  { gift: 11, at: 42_000 },
] as const

// If he's already escaping, save the parcel for his next descent.
export const ESCAPE_MS = 42000
export const AISLE_MS = 23400
export type Raid = {
  start: number; baitAt?: number; bedtime?: string; quiet?: boolean; again?: boolean; cut?: boolean; pausedMs?: number
  defeat?: { at: number; shark?: number; snared?: boolean; trapped?: boolean }
}

export function trapArrival(raid: Raid) {
  if (!raid.baitAt || raid.baitAt - raid.start >= ESCAPE_MS) return
  const turn = Math.max(AISLE_MS, raid.baitAt - raid.start)
  // Allow extra time to double back along the aisle if he was near the switch.
  return raid.start + turn + 3200 + Math.min(6300, turn - AISLE_MS)
}

export function readRaid(raid: Raid | undefined, now: number): Raid | undefined {
  if (!raid || !Number.isSafeInteger(raid.start) || raid.start <= 0 || raid.start > now + 5000) return
  const result: Raid = { start: raid.start }
  if (typeof raid.bedtime === 'string' && /^\d{1,16}\/\d{1,16}$/.test(raid.bedtime)) {
    result.bedtime = raid.bedtime
    if (raid.again === true) result.again = true
    if (raid.quiet === true) result.quiet = true
  }
  if (raid.baitAt !== undefined && Number.isSafeInteger(raid.baitAt) && raid.baitAt >= raid.start &&
      raid.baitAt < raid.start + HOME_MS && raid.baitAt <= now + 5000) result.baitAt = raid.baitAt
  if (raid.cut === true) result.cut = true
  if (raid.pausedMs !== undefined && Number.isSafeInteger(raid.pausedMs) && raid.pausedMs >= 0 && raid.pausedMs < now)
    result.pausedMs = raid.pausedMs
  const hit = raid.defeat
  if (hit && Number.isSafeInteger(hit.at) && hit.at >= raid.start && hit.at < raid.start + RESTORE_MS && hit.at <= now + 5000) {
    if (hit.trapped === true && hit.at === trapArrival(result)) result.defeat = { at: hit.at, trapped: true }
    else if (hit.shark === undefined) result.defeat = hit.snared === true ? { at: hit.at, snared: true } : { at: hit.at }
    else if (Number.isInteger(hit.shark) && hit.shark >= 0 && hit.shark < 4 && hit.at - raid.start >= 46_000 && hit.at - raid.start < 60_000)
      result.defeat = { at: hit.at, shark: hit.shark }
  }
  return result
}

export function lootCount(raid: Raid | undefined, now: number) {
  if (!raid || raid.defeat || trapArrival(raid) || now - raid.start >= RESTORE_MS) return 0
  let count = 0
  for (const item of LOOT) if (now - raid.start >= item.at) count++
  return count
}
