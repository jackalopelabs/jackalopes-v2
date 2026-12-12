// One shared clock for the switch, stolen boxes, route and late joiners.
export const GROUCH_ID = 'mountain-crank'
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

export type Raid = { start: number; cut?: boolean; pausedMs?: number; defeat?: { at: number; shark?: number } }

export function readRaid(raid: Raid | undefined, now: number): Raid | undefined {
  if (!raid || !Number.isSafeInteger(raid.start) || raid.start <= 0 || raid.start > now + 5000) return
  const result: Raid = { start: raid.start }
  if (raid.cut === true) result.cut = true
  if (raid.pausedMs !== undefined && Number.isSafeInteger(raid.pausedMs) && raid.pausedMs >= 0 && raid.pausedMs < now)
    result.pausedMs = raid.pausedMs
  const hit = raid.defeat
  if (hit && Number.isSafeInteger(hit.at) && hit.at >= raid.start && hit.at < raid.start + RESTORE_MS && hit.at <= now + 5000) {
    if (hit.shark === undefined) result.defeat = { at: hit.at }
    else if (Number.isInteger(hit.shark) && hit.shark >= 0 && hit.shark < 4 && hit.at - raid.start >= 46_000 && hit.at - raid.start < 60_000)
      result.defeat = { at: hit.at, shark: hit.shark }
  }
  return result
}

export function lootCount(raid: Raid | undefined, now: number) {
  if (!raid || raid.defeat || now - raid.start >= RESTORE_MS) return 0
  let count = 0
  for (const item of LOOT) if (now - raid.start >= item.at) count++
  return count
}
