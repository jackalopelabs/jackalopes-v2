import type { Present } from './christmas-presents'

// Downbeats in milliseconds measured from the game's Brenda Lee MP3. Interpolate
// inside each bar so the steps stay with the live band through both pauses.
const BARS = [
  525, 2290, 4010, 5730, 7450, 9165, 10875, 12580, 14290, 15975, 17675, 19380,
  21065, 22740, 24445, 26130, 27840, 29555, 31265, 32960, 34675, 36390, 38095, 39780,
  41480, 43185, 44895, 46660, 48375, 50080, 51780, 53470, 55180, 56875, 58580, 60275,
  62010, 63730, 65465, 67200, 68915, 70635, 72355, 74065, 75775, 77495, 79220, 80925,
  82655, 84360, 86075, 87760, 89445, 91180, 92885, 94570, 96270, 97970, 99680, 101475,
  103180, 104880, 106585, 108300, 110010, 111720, 113420, 115150, 116830, 118565, 120270, 121895,
]
const FINAL_HIT = 122660
export const ROCKIN_MS = 128801
export const SNOW_MS = 116332
export const PLAYLIST_MS = ROCKIN_MS + SNOW_MS

// Four-beat downbeats measured from Dean Martin's recording, through the last accent.
const SNOW_BARS = [
  1355, 3175, 4900, 6720, 8540, 10275, 12045, 13815, 15575, 17325, 19095, 20850,
  22640, 24400, 26160, 27915, 29715, 31485, 33285, 35070, 36920, 38650, 40450, 42195,
  43965, 45730, 47490, 49240, 51070, 52800, 54575, 56320, 58100, 59860, 61640, 63400,
  65225, 67030, 68825, 70620, 72405, 74180, 75975, 77700, 79470, 81230, 82985, 84710,
  86465, 88250, 89965, 91740, 93525, 95255, 97020, 98810, 100590, 102330, 104090,
  105905, 107730, 109540, 111335, 113150,
]

export function songBeat(ms: number) {
  const snow = ms >= ROCKIN_MS
  const bars = snow ? SNOW_BARS : BARS
  if (snow) ms -= ROCKIN_MS
  if (ms < bars[0]) return 0
  const last = bars.length - 1
  if (snow && ms >= bars[last]) return 4 * last
  if (ms >= FINAL_HIT) return 286 + 2 * (ms - FINAL_HIT) / (ROCKIN_MS - FINAL_HIT)
  if (ms >= bars[last]) return 284 + 2 * (ms - bars[last]) / (FINAL_HIT - bars[last])
  let lo = 0, hi = last
  while (hi > lo + 1) {
    const mid = (lo + hi) >> 1
    if (ms < bars[mid]) hi = mid
    else lo = mid
  }
  return 4 * (lo + (ms - bars[lo]) / (bars[hi] - bars[lo]))
}

// The center gap in the front line is for the players. Slots run left to right.
export const DANCE_SLOTS: Record<Present['toy'], number> = {
  axolotl: 0, duck: 1, pig: 2, snowbunny: 3, pickle: 4, penguin: 5,
  octopus: 6, pancakes: 7, kittycorn: 8, dino: 9, banana: 10, saucer: 11,
}
export const FLOOR_X = -6.6
export const FLOOR_Z = -175.9
export const ENTRANCE = 2.29
export const slotX = (slot: number) => FLOOR_X + (slot % 6 - 2.5) * 2.3 + (slot < 6 ? 0 : slot < 9 ? -1.15 : 1.15)
export const slotZ = (slot: number) => FLOOR_Z + (slot < 6 ? -1.53 : 1.53)

export function giftsBusy(clock?: DanceClock) {
  return !!clock && (clock.active || clock.entrance > 0)
}

export function createDanceClock() {
  return {
    active: false, entrance: 0, beat: 0, pulse: 0, lastFrame: 0,
    // One x/z position and solo strength per performer, for the pools of light below them.
    marks: new Float32Array(Object.keys(DANCE_SLOTS).length * 3),
  }
}
export type DanceClock = ReturnType<typeof createDanceClock>

/** One clock drives all twelve toys, the floor and the lighting. Muted players
 * follow the same shared epoch. Joining late skips the one-time entrance. */
export function updateDanceClock(clock: DanceClock, now: number, start?: number, playhead?: number) {
  const delta = Math.max(0, now - clock.lastFrame) / 1000
  clock.lastFrame = now
  if (start === undefined) {
    clock.active = false
    clock.pulse = 0
    clock.entrance = Math.max(0, clock.entrance - delta * 2)
    return
  }
  const elapsed = Math.max(0, now - start)
  const ms = (playhead === undefined ? elapsed : playhead * 1000) % PLAYLIST_MS
  clock.active = true
  clock.entrance = Math.min(ENTRANCE, elapsed / 1000)
  clock.beat = songBeat(ms)
  const inSong = ms < ROCKIN_MS ? ms >= BARS[0] && ms <= FINAL_HIT + 450 :
    ms - ROCKIN_MS >= SNOW_BARS[0] && ms - ROCKIN_MS <= SNOW_BARS[SNOW_BARS.length - 1]
  clock.pulse = inSong ? (.5 + .5 * Math.cos(clock.beat * 2 * Math.PI)) ** 2 : 0
}
