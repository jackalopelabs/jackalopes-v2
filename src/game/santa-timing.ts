// All times in ms. The switch carries the current trip's origin for late joiners.
export const SANTA_RIDE = 16000
export const SANTA_ARRIVAL = SANTA_RIDE + 6000
export const SANTA_LAP = SANTA_RIDE + 30000

type Party = { on: boolean; santaStart?: number }

export function santaTime(now: number, party: Party) {
  const elapsed = Math.max(0, now - (party.santaStart ?? 0))
  return party.on ? Math.min(elapsed, SANTA_ARRIVAL) : elapsed % SANTA_LAP
}

// Finish the slide if already riding. Otherwise music summons Santa to the
// floor and switching it off starts his trip to the lake from that same spot.
export function santaStartForSwitch(now: number, previous: Party) {
  return now - Math.min(santaTime(now, previous), SANTA_ARRIVAL)
}
