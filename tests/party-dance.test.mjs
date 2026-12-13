import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import * as THREE from 'three'

const compiled = await build({
  stdin: { contents: `
    export * from './src/game/party-dance'
    export * from './src/game/critter-choreography'
    export * from './src/game/christmas-presents'
  `, resolveDir: process.cwd() },
  bundle: true, format: 'esm', platform: 'node', write: false,
})
const { ROCKIN_MS, SNOW_MS, TAKEDOWN_MS, HOW_ITS_DONE_MS, GOLDEN_MS, YOUR_IDOL_MS, FREE_MS,
  WHAT_IT_SOUNDS_LIKE_MS, SODA_POP_MS, PLAYLIST_MS, PARTY_TRACKS,
  partyPosition, songBeat, createDanceClock, updateDanceClock, giftsBusy, ENTRANCE, danceToy,
  DANCE_SLOTS, FLOOR_X, FLOOR_Z, PRESENTS, soloAmount } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64'))

test('recording cues follow the live tempo, the sax break and the final hit', () => {
  assert.equal(songBeat(0), 0)
  for (const [ms, beat] of [[525, 0], [7450, 16], [44895, 104], [62010, 144], [99680, 232], [122660, 286]]) {
    assert.equal(songBeat(ms), beat)
  }
  for (let ms = 50; ms <= 128800; ms += 50) assert.ok(songBeat(ms) >= songBeat(ms - 50))
})

test('playback, mute, late join and loop use one timeline without relaunching the toys', () => {
  const clock = createDanceClock(), start = 10000
  assert.equal(giftsBusy(clock), false)
  updateDanceClock(clock, start, start)
  assert.equal(giftsBusy(clock), true)
  updateDanceClock(clock, start + 62055, start, 62.01)
  assert.equal(clock.beat, 144)
  assert.equal(clock.pulse, 1)
  const late = createDanceClock()
  updateDanceClock(late, start + 62010, start)
  assert.equal(late.beat, clock.beat)
  assert.equal(late.entrance, ENTRANCE)
  updateDanceClock(clock, start + ROCKIN_MS + 8540, start)
  assert.equal(clock.beat, 16)
  assert.equal(clock.pulse, 1)
  updateDanceClock(late, start + ROCKIN_MS + 63400, start, (ROCKIN_MS + 63400) / 1000)
  assert.equal(late.beat, 140)
  assert.equal(late.entrance, ENTRANCE)
  updateDanceClock(clock, start + PLAYLIST_MS + 7450, start)
  assert.equal(clock.beat, 16)
  assert.equal(clock.entrance, ENTRANCE)
  updateDanceClock(clock, clock.lastFrame + 50)
  assert.ok(!clock.active && giftsBusy(clock))
  updateDanceClock(clock, clock.lastFrame + 1200)
  assert.equal(giftsBusy(clock), false)
})

test('the songs play in order and wrap at the exact decoded boundaries', () => {
  const third = ROCKIN_MS + SNOW_MS
  const fourth = third + TAKEDOWN_MS
  const fifth = fourth + HOW_ITS_DONE_MS
  const sixth = fifth + GOLDEN_MS
  const seventh = sixth + YOUR_IDOL_MS
  const eighth = seventh + FREE_MS
  const ninth = eighth + WHAT_IT_SOUNDS_LIKE_MS
  assert.equal(TAKEDOWN_MS, 181092)
  assert.equal(HOW_ITS_DONE_MS, 183832)
  assert.equal(GOLDEN_MS, 198832)
  assert.equal(YOUR_IDOL_MS, 119838)
  assert.equal(FREE_MS, 191983)
  assert.equal(WHAT_IT_SOUNDS_LIKE_MS, 152944)
  assert.equal(SODA_POP_MS, 170109)
  assert.equal(PLAYLIST_MS, ninth + SODA_POP_MS)
  for (const [elapsed, index, id, offset, remaining] of [
    [0, 0, 'rockin', 0, ROCKIN_MS],
    [ROCKIN_MS, 1, 'snow', 0, SNOW_MS],
    [third - 1, 1, 'snow', SNOW_MS - 1, 1],
    [third, 2, 'takedown', 0, TAKEDOWN_MS],
    [fourth - 1, 2, 'takedown', TAKEDOWN_MS - 1, 1],
    [fourth, 3, 'howItsDone', 0, HOW_ITS_DONE_MS],
    [fifth - 1, 3, 'howItsDone', HOW_ITS_DONE_MS - 1, 1],
    [fifth, 4, 'golden', 0, GOLDEN_MS],
    [sixth - 1, 4, 'golden', GOLDEN_MS - 1, 1],
    [sixth, 5, 'yourIdol', 0, YOUR_IDOL_MS],
    [seventh - 1, 5, 'yourIdol', YOUR_IDOL_MS - 1, 1],
    [seventh, 6, 'free', 0, FREE_MS],
    [eighth - 1, 6, 'free', FREE_MS - 1, 1],
    [eighth, 7, 'whatItSoundsLike', 0, WHAT_IT_SOUNDS_LIKE_MS],
    [ninth - 1, 7, 'whatItSoundsLike', WHAT_IT_SOUNDS_LIKE_MS - 1, 1],
    [ninth, 8, 'sodaPop', 0, SODA_POP_MS],
    [PLAYLIST_MS - 1, 8, 'sodaPop', SODA_POP_MS - 1, 1],
    [PLAYLIST_MS, 0, 'rockin', 0, ROCKIN_MS],
    [PLAYLIST_MS * 2 + third + 62000, 2, 'takedown', 62000, TAKEDOWN_MS - 62000],
  ]) {
    const pos = partyPosition(elapsed)
    assert.deepEqual([pos.index, pos.track.id, pos.offset, pos.remaining], [index, id, offset, remaining])
  }
})

test('Takedown follows 140 BPM past the old finale and bows only on the outro', () => {
  const clock = createDanceClock(), late = createDanceClock(), start = 12345
  const third = ROCKIN_MS + SNOW_MS
  for (const [offset, beat] of [[1063, 0], [7063, 14], [61063, 140], [151063, 350], [169063, 392]]) {
    const ms = third + offset
    updateDanceClock(clock, start + ms + 60, start, ms / 1000)
    updateDanceClock(late, start + ms, start)
    assert.equal(clock.beat, beat)
    assert.equal(clock.beat, late.beat)
    assert.equal(clock.pulse, 1)
    assert.equal(clock.bow, 0)
    assert.equal(clock.entrance, ENTRANCE)
  }
  updateDanceClock(clock, start + third + 177600, start)
  assert.equal(clock.beat, 404)
  assert.equal(clock.pulse, 0)
  assert.ok(clock.bow > .99)
  updateDanceClock(clock, start + third + TAKEDOWN_MS, start)
  assert.equal(clock.beat, 0)
  assert.equal(clock.bow, 0)
  assert.equal(clock.entrance, ENTRANCE)
})

test('How It’s Done holds through dialogue and resumes at 160 BPM for listeners and late joins', () => {
  const fourth = ROCKIN_MS + SNOW_MS + TAKEDOWN_MS
  const clock = createDanceClock(), start = 12345
  for (const [offset, beat, pulse] of [
    [9000, 0, 0], [10875, 0, 1], [18375, 20, 1], [79500, 183, 1],
    [79875, 184, 0], [84000, 184, 0], [85875, 184, 1], [87000, 187, 1], [176625, 426, 1],
  ]) {
    const ms = fourth + offset, late = createDanceClock()
    updateDanceClock(clock, start + ms + 60, start, ms / 1000)
    updateDanceClock(late, start + ms, start)
    for (const c of [clock, late]) {
      assert.equal(c.beat, beat)
      assert.equal(c.pulse, pulse)
      assert.equal(c.bow, 0)
      assert.equal(c.entrance, ENTRANCE)
    }
  }
  updateDanceClock(clock, start + fourth + 180200, start)
  assert.equal(clock.beat, 426)
  assert.equal(clock.pulse, 0)
  assert.ok(clock.bow > .99)
})

test('Golden follows the piano bridge and returns to the chorus in sync for late joins', () => {
  const fifth = PARTY_TRACKS[4].start, start = 12345
  const clock = createDanceClock(), late = createDanceClock()
  updateDanceClock(clock, start + fifth + 2000, start)
  assert.equal(clock.pulse, 0)
  assert.equal(clock.beat, 0)
  for (const [offset, beat] of [
    [3450, 0], [19060, 32], [65890, 128], [97110, 192], [103300, 204],
    [119200, 236], [131383, 260], [162602, 324], [191870, 384],
  ]) {
    const ms = fifth + offset
    updateDanceClock(clock, start + ms + 60, start, ms / 1000)
    updateDanceClock(late, start + ms, start)
    assert.ok(Math.abs(clock.beat - beat) < .01)
    assert.ok(Math.abs(clock.beat - late.beat) < .001)
    assert.ok(clock.pulse > .99)
    assert.equal(clock.bow, 0)
    assert.equal(late.entrance, ENTRANCE)
  }
  updateDanceClock(clock, start + fifth + 195350, start)
  assert.equal(clock.beat, 384)
  assert.equal(clock.pulse, 0)
  assert.ok(clock.bow > .99)
})

test('Your Idol waits for the choir, keeps 90 BPM for late joins and bows on the closing hit', () => {
  const sixth = PARTY_TRACKS[5].start, start = 12345
  const clock = createDanceClock(), late = createDanceClock()
  for (const [offset, beat, pulse] of [
    [14449, 0, 0], [14450, 0, 1], [46450, 48, 1], [91783, 116, 1], [111015, 145, 1],
  ]) {
    const ms = sixth + offset
    updateDanceClock(clock, start + ms + 60, start, ms / 1000)
    updateDanceClock(late, start + ms, start)
    for (const c of [clock, late]) {
      assert.ok(Math.abs(c.beat - beat) < .01)
      assert.ok(Math.abs(c.pulse - pulse) < .01)
      assert.equal(c.bow, 0)
      assert.equal(c.entrance, ENTRANCE)
    }
  }
  updateDanceClock(clock, start + sixth + 115425, start)
  assert.equal(clock.beat, 145)
  assert.equal(clock.pulse, 0)
  assert.ok(clock.bow > .99)
})

test('Free waits for the piano, follows the 140 BPM chorus and bows during the outro', () => {
  const seventh = PARTY_TRACKS[6].start, clock = createDanceClock()
  for (const [offset, beat, pulse] of [
    [10449, 0, 0], [10450, 0, 1], [20736, 24, 1], [44190, 80, 1],
    [92190, 192, 1], [164190, 360, 1], [181333, 400, 1], [186658, 400, 0],
  ]) {
    updateDanceClock(clock, 1000 + seventh + offset, 1000)
    assert.ok(Math.abs(clock.beat - beat) < .01)
    assert.ok(Math.abs(clock.pulse - pulse) < .01)
  }
  assert.ok(clock.bow > .99)
})

test('What It Sounds Like follows the changing tempo and bows after the last hit', () => {
  const eighth = PARTY_TRACKS[7].start, clock = createDanceClock()
  for (const [offset, beat, pulse] of [
    [5854, 0, 0], [10383, 8, 1], [61575, 98, 1], [86530, 144, 1],
    [103820, 178, 1], [118040, 206, 1], [134040, 238, 1], [150000, 270, 1], [151472, 270, 0],
  ]) {
    updateDanceClock(clock, 1000 + eighth + offset, 1000)
    assert.ok(Math.abs(clock.beat - beat) < .02)
    assert.ok(Math.abs(clock.pulse - pulse) < .01)
  }
  assert.ok(clock.bow > .99)
})

test('Soda Pop keeps the dancers in time through the dialogue and bows during the end card', () => {
  const ninth = PARTY_TRACKS[8].start, clock = createDanceClock()
  for (const [offset, beat, pulse] of [
    [2209, 0, 0], [2210, 0, 1], [9810, 16, 1], [70765, 144, 1],
    [98860, 203, 1], [153620, 318, 1], [161715, 335, 1], [165912, 335, 0],
  ]) {
    updateDanceClock(clock, 1000 + ninth + offset, 1000)
    assert.ok(Math.abs(clock.beat - beat) < .01)
    assert.ok(Math.abs(clock.pulse - pulse) < .01)
  }
  assert.ok(clock.bow > .99)
})

const camera = new THREE.Vector3(-6, 3, -167)
function pose(gift, beat, still = false) {
  const clock = createDanceClock()
  clock.beat = beat
  const body = new THREE.Object3D(), prop = new THREE.Object3D()
  danceToy(gift, body, prop, camera, ENTRANCE, clock, still)
  const i = DANCE_SLOTS[gift.toy] * 3
  assert.ok(Math.abs(clock.marks[i] - body.position.x - gift.x) < .0001)
  assert.ok(Math.abs(clock.marks[i + 1] - body.position.z - gift.z) < .0001)
  body.updateMatrix()
  prop.updateMatrix()
  return { x: body.position.x + gift.x, y: body.position.y, z: body.position.z + gift.z,
    transforms: [...body.matrix.elements, ...prop.matrix.elements] }
}

test('all twelve dancers stay on the floor, leave a central aisle and take turns soloing', () => {
  const slots = PRESENTS.map(g => DANCE_SLOTS[g.toy])
  assert.equal(new Set(slots).size, 12)
  for (const slot of slots) {
    const beat = 146 + slot * 4
    assert.deepEqual(slots.filter(i => soloAmount(beat, i) > 0), [slot])
  }
  for (let beat = 144; beat < 192; beat += .25) {
    const dancers = PRESENTS.map(gift => pose(gift, beat))
    dancers.forEach(({ x, y, z, transforms }, i) => {
      assert.ok(transforms.every(Number.isFinite) && y > 0)
      assert.ok(Math.abs(x - FLOOR_X) < 8 && Math.abs(z - FLOOR_Z) < 3)
      if (z > FLOOR_Z) assert.ok(Math.abs(x - FLOOR_X) > 1.8)
      for (const other of dancers.slice(i + 1)) assert.ok(Math.hypot(other.x - x, other.z - z) > 1.5)
    })
  }
})

test('toys land on the beat and reduced motion keeps the whole cast still', () => {
  for (const gift of PRESENTS) {
    assert.ok(pose(gift, 8.5).y > pose(gift, 8).y)
    assert.deepEqual(pose(gift, 0, true), pose(gift, 177.5, true))
  }
})
