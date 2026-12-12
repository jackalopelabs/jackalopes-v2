import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { Vector3 } from 'three'

const result = await build({ stdin: { contents: `
  export * from './src/game/sneaky-santa'
  export * from './src/game/water-sharks'
  export * from './src/game/adventure-destructibles'
  export * from './src/game/adventure-caves'
  export * from './src/game/terrain/level-document'
`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', write: false })
const { SANTA_ID, SANTA_LAP, SANTA_SPIN, SANTA_BREACH, createSanta, santaRoute, caveFloorAt, caveLayout, createSharkPeer,
  normalizeTerrainLevel, registerAdventureDestructible, destroyAdventureObject, getAdventureDestructionState,
  applyDestroyedAdventureObjectIds, isAdventureObjectDestroyed } = await import('data:text/javascript;base64,' +
    Buffer.from(result.outputFiles[0].text).toString('base64'))
const level = normalizeTerrainLevel(JSON.parse(readFileSync(new URL('./fixtures/adventure-valley.json', import.meta.url))))
const water = caveLayout(level).waterLevel
const shore = { x: 0, y: water + 4, z: -170, enabled: true, swimming: false, riding: false, immune: false }

test('Santa stays on the floor or afloat and only swims on alternate laps', () => {
  let last, wet = 0
  for (let ms = 0; ms <= 2 * SANTA_LAP; ms += 25) {
    const p = santaRoute(level, ms)
    const ground = caveFloorAt(level, p.x, p.z)
    assert.notEqual(ground, null)
    assert.equal(p.y, Math.max(ground, water - 1))
    if (last) assert(Math.hypot(p.x - last.x, p.z - last.z) < .16)
    if (ms < SANTA_LAP) assert(ground > water)
    if (p.swimming) wet++
    last = p
  }
  assert(wet > 150)
})

test('Santa spins once per tag, is available again and is never replayed as destroyed', () => {
  const santa = createSanta(level)
  const remove = registerAdventureDestructible(SANTA_ID, { radius: .87,
    position: () => santa.available(Date.now()) ? new Vector3() : null, destroy: santa.tag })
  try {
    assert.equal(destroyAdventureObject(SANTA_ID, Date.now() - SANTA_SPIN), false)
    assert.equal(destroyAdventureObject(SANTA_ID, Infinity), false)
    assert(destroyAdventureObject(SANTA_ID))
    assert.equal(destroyAdventureObject(SANTA_ID), false)
    assert(santa.available(santa.taggedAt + SANTA_SPIN))
    applyDestroyedAdventureObjectIds([SANTA_ID])
    assert(!isAdventureObjectDestroyed(SANTA_ID))
    assert.deepEqual(getAdventureDestructionState(), { ids: [], sharkDeaths: [] })
    santa.reset()
    assert(destroyAdventureObject(SANTA_ID))
  } finally { remove() }
})

test('a real cave shark catches Santa once, peers and late arrivals agree, and he returns next lap', () => {
  const a = createSanta(level), b = createSanta(level)
  const events = [], first = createSharkPeer(level, 'a', event => events.push(event), a)
  const next = createSharkPeer(level, 'b', () => {}, b)
  let lastState, caught, pose
  for (let ms = 0; ms < SANTA_LAP * 2; ms += 50) {
    first.step(shore, ms, .05, true, ms)
    const bite = a.catchAt(ms)
    if (bite) {
      const { x, z, heading } = first.sharks[bite.shark]
      if (!caught) { caught = bite; pose = { x, z, heading } }
      assert.equal(bite, caught)
      if (ms - bite.at < SANTA_BREACH) assert.deepEqual({ x, z, heading }, pose)
    }
    for (const event of events.splice(0)) {
      if (event.sharks) lastState = event
      assert.equal(next.receive(event, ms, ms), null)
    }
    next.step(shore, ms, .05, true, ms)
    assert.deepEqual(b.catchAt(ms), a.catchAt(ms))
    if (ms < SANTA_LAP) assert.equal(a.catchAt(ms), undefined)
  }
  assert(caught)
  assert.equal(first.sharks[caught.shark].kind, 'cave')
  const end = SANTA_LAP * 2 - 1
  const late = createSanta(level)
  assert(late.catchOnce(lastState.santaCatch, end))
  assert(!late.available(end))
  assert.equal(late.swimmer(end), undefined)
  assert(late.available(end + 1))
  assert(!late.catchOnce(lastState.santaCatch, end + 1))
  assert(!late.catchOnce({ at: 1500, shark: 2 }, 1550))
})

test('Santa can escape when the sharks are gone or chasing a player', () => {
  for (const dead of [true, false]) {
    const santa = createSanta(level), peer = createSharkPeer(level, 'a', () => {}, santa)
    for (const shark of peer.sharks) shark.dead = dead
    const player = { ...shore, swimming: true, y: water - .4, x: 0, z: -128 }
    for (let t = 0; t < SANTA_LAP; t += 50) {
      peer.step(dead ? shore : player, t, .05, true, t + SANTA_LAP)
    }
    assert.equal(santa.catchAt(SANTA_LAP * 2 - 1), undefined)
  }
})
