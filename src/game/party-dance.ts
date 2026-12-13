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
export const TAKEDOWN_MS = 181092
export const HOW_ITS_DONE_MS = 183832
export const GOLDEN_MS = 198832
export const YOUR_IDOL_MS = 119838
export const FREE_MS = 191983
export const WHAT_IT_SOUNDS_LIKE_MS = 152944
export const SODA_POP_MS = 170109
const TAKEDOWN_START = ROCKIN_MS + SNOW_MS
const HOW_ITS_DONE_START = TAKEDOWN_START + TAKEDOWN_MS
const GOLDEN_START = HOW_ITS_DONE_START + HOW_ITS_DONE_MS
const YOUR_IDOL_START = GOLDEN_START + GOLDEN_MS
const FREE_START = YOUR_IDOL_START + YOUR_IDOL_MS
const WHAT_IT_SOUNDS_LIKE_START = FREE_START + FREE_MS
const SODA_POP_START = WHAT_IT_SOUNDS_LIKE_START + WHAT_IT_SOUNDS_LIKE_MS
export const PLAYLIST_MS = SODA_POP_START + SODA_POP_MS

// [recording ms, beat] — Golden's piano bridge slows between two 123 BPM sections.
const GOLDEN_CUES = [
  [3450, 0], [97110, 192], [99235, 196], [101350, 200], [103300, 204],
  [105180, 208], [107250, 212], [109000, 216], [111215, 220], [113270, 224],
  [115200, 228], [123200, 244], [129200, 256], [131383, 260], [191870, 384],
] as const

// Your Idol holds through the choir intro, then runs at 90 BPM until a slightly early final hit.
const YOUR_IDOL_CUES = [[14450, 0], [110450, 144], [111015, 145]] as const

// Free's piano and drums follow 140 BPM with a shorter lead-in to the first chorus.
const FREE_CUES = [[10450, 0], [37879, 64], [44190, 80], [181333, 400]] as const

// The film clip builds from 106 BPM through a faster bridge to a 120 BPM finale.
const WHAT_IT_SOUNDS_LIKE_CUES = [
  [5855, 0], [55660, 88], [56790, 90], [61575, 98], [68350, 110], [70620, 114],
  [72685, 118], [77130, 126], [81480, 134], [86530, 144], [90605, 152],
  [96195, 163], [111970, 194], [116035, 202], [118040, 206], [149540, 269], [150000, 270],
] as const

// Soda Pop keeps its 126 BPM pulse under the dialogue, then stops before the end card.
const SODA_POP_CUES = [[2210, 0], [9810, 16], [161715, 335]] as const

function cueBeat(ms: number, cues: readonly (readonly [number, number])[]) {
  if (ms <= cues[0][0]) return 0
  for (let i = 1; i < cues.length; i++) {
    const [end, beat] = cues[i]
    if (ms > end) continue
    const [start, previous] = cues[i - 1]
    return previous + (beat - previous) * (ms - start) / (end - start)
  }
  return cues[cues.length - 1][1]
}

// The lyric video has a spoken intro and a four-bar break on the 160 BPM grid.
const HOW_ITS_DONE_FIRST = 10875
const HOW_ITS_DONE_BREAK = 79875
const HOW_ITS_DONE_RESUME = 85875
const HOW_ITS_DONE_LAST = 176625

// The recorded kick stays at 140 BPM from the first downbeat to the closing hit.
const TAKEDOWN_FIRST = 1063
const TAKEDOWN_BEAT_MS = 60000 / 140
const TAKEDOWN_BEATS = 404
const TAKEDOWN_LAST = TAKEDOWN_FIRST + TAKEDOWN_BEATS * TAKEDOWN_BEAT_MS

// Four-beat downbeats measured from Dean Martin's recording, through the last accent.
const SNOW_BARS = [
  1355, 3175, 4900, 6720, 8540, 10275, 12045, 13815, 15575, 17325, 19095, 20850,
  22640, 24400, 26160, 27915, 29715, 31485, 33285, 35070, 36920, 38650, 40450, 42195,
  43965, 45730, 47490, 49240, 51070, 52800, 54575, 56320, 58100, 59860, 61640, 63400,
  65225, 67030, 68825, 70620, 72405, 74180, 75975, 77700, 79470, 81230, 82985, 84710,
  86465, 88250, 89965, 91740, 93525, 95255, 97020, 98810, 100590, 102330, 104090,
  105905, 107730, 109540, 111335, 113150,
]

// Audio, dancing and lights all use the same boundaries, including on late joins.
export const PARTY_TRACKS = [
  { id: 'rockin', title: 'Rockin’ Around the Christmas Tree', artist: 'Brenda Lee',
    start: 0, end: ROCKIN_MS, first: BARS[0], last: FINAL_HIT + 450 },
  { id: 'snow', title: 'Let It Snow! Let It Snow! Let It Snow!', artist: 'Dean Martin',
    start: ROCKIN_MS, end: TAKEDOWN_START, first: SNOW_BARS[0], last: SNOW_BARS[SNOW_BARS.length - 1] },
  { id: 'takedown', title: 'Takedown', artist: 'HUNTR/X',
    start: TAKEDOWN_START, end: HOW_ITS_DONE_START, first: TAKEDOWN_FIRST, last: TAKEDOWN_LAST },
  { id: 'howItsDone', title: 'How It’s Done', artist: 'HUNTR/X',
    start: HOW_ITS_DONE_START, end: GOLDEN_START, first: HOW_ITS_DONE_FIRST, last: HOW_ITS_DONE_LAST },
  { id: 'golden', title: 'Golden', artist: 'HUNTR/X',
    start: GOLDEN_START, end: YOUR_IDOL_START, first: GOLDEN_CUES[0][0], last: GOLDEN_CUES[GOLDEN_CUES.length - 1][0] },
  { id: 'yourIdol', title: 'Your Idol', artist: 'Saja Boys',
    start: YOUR_IDOL_START, end: FREE_START, first: YOUR_IDOL_CUES[0][0], last: YOUR_IDOL_CUES[YOUR_IDOL_CUES.length - 1][0] },
  { id: 'free', title: 'Free', artist: 'Rumi & Jinu',
    start: FREE_START, end: WHAT_IT_SOUNDS_LIKE_START, first: FREE_CUES[0][0], last: FREE_CUES[FREE_CUES.length - 1][0] },
  { id: 'whatItSoundsLike', title: 'What It Sounds Like', artist: 'HUNTR/X',
    start: WHAT_IT_SOUNDS_LIKE_START, end: SODA_POP_START,
    first: WHAT_IT_SOUNDS_LIKE_CUES[0][0], last: WHAT_IT_SOUNDS_LIKE_CUES[WHAT_IT_SOUNDS_LIKE_CUES.length - 1][0] },
  { id: 'sodaPop', title: 'Soda Pop', artist: 'Saja Boys',
    start: SODA_POP_START, end: PLAYLIST_MS, first: SODA_POP_CUES[0][0], last: SODA_POP_CUES[SODA_POP_CUES.length - 1][0] },
] as const
export type PartyTrack = typeof PARTY_TRACKS[number]['id']

export function partyPosition(elapsedMs: number) {
  const ms = Math.max(0, elapsedMs) % PLAYLIST_MS
  const index = PARTY_TRACKS.findIndex(track => ms < track.end)
  const track = PARTY_TRACKS[index]
  return { index, track, ms, offset: ms - track.start, remaining: track.end - ms }
}

export function songBeat(ms: number) {
  const { track, offset } = partyPosition(ms)
  return trackBeat(track.id, offset)
}

function trackBeat(id: PartyTrack, ms: number) {
  if (id === 'golden') return cueBeat(ms, GOLDEN_CUES)
  if (id === 'yourIdol') return cueBeat(ms, YOUR_IDOL_CUES)
  if (id === 'free') return cueBeat(ms, FREE_CUES)
  if (id === 'whatItSoundsLike') return cueBeat(ms, WHAT_IT_SOUNDS_LIKE_CUES)
  if (id === 'sodaPop') return cueBeat(ms, SODA_POP_CUES)
  if (id === 'howItsDone') {
    const before = Math.max(0, Math.min(ms, HOW_ITS_DONE_BREAK) - HOW_ITS_DONE_FIRST)
    const after = Math.max(0, Math.min(ms, HOW_ITS_DONE_LAST) - HOW_ITS_DONE_RESUME)
    return (before + after) / (60000 / 160)
  }
  if (id === 'takedown') return Math.min(TAKEDOWN_BEATS, Math.max(0, (ms - TAKEDOWN_FIRST) / TAKEDOWN_BEAT_MS))
  const snow = id === 'snow'
  const bars = snow ? SNOW_BARS : BARS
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
    active: false, entrance: 0, beat: 0, pulse: 0, bow: 0, lastFrame: 0,
    track: undefined as PartyTrack | undefined, offsetMs: 0,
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
    clock.track = undefined
    clock.offsetMs = 0
    clock.pulse = clock.bow = 0
    clock.entrance = Math.max(0, clock.entrance - delta * 2)
    return
  }
  const elapsed = Math.max(0, now - start)
  const { track, offset } = partyPosition(playhead === undefined ? elapsed : playhead * 1000)
  clock.active = true
  clock.track = track.id
  clock.offsetMs = offset
  clock.entrance = Math.min(ENTRANCE, elapsed / 1000)
  clock.beat = trackBeat(track.id, offset)
  const onBreak = track.id === 'howItsDone' && offset >= HOW_ITS_DONE_BREAK && offset < HOW_ITS_DONE_RESUME
  const inSong = offset >= track.first && offset <= track.last && !onBreak
  const ending = track.id === 'rockin' ? FINAL_HIT : track.last
  clock.bow = offset > ending ? Math.sin(Math.PI * (offset - ending) / (track.end - track.start - ending)) : 0
  clock.pulse = inSong ? (.5 + .5 * Math.cos(clock.beat * 2 * Math.PI)) ** 2 : 0
}
