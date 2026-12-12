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
const { ROCKIN_MS, PLAYLIST_MS, songBeat, createDanceClock, updateDanceClock, giftsBusy, ENTRANCE, danceToy,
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
