import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { Vector3 } from 'three'

const result = await build({ stdin: { contents: `
  export * from './src/game/sneaky-santa'
  export * from './src/game/cave-rabbit-hole'
  export * from './src/game/cave-party-state'
  export * from './src/game/santa-timing'
  export * from './src/game/party-dance'
  export * from './src/game/water-sharks'
  export * from './src/game/adventure-destructibles'
  export * from './src/game/adventure-caves'
  export * from './src/game/terrain/level-document'
`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', write: false })
const { SANTA_RIDE, SANTA_ARRIVAL, createSpiralWaterslide, FLOOR_X, FLOOR_Z, santaStartForSwitch, applyCavePartyState, INITIAL_CAVE_PARTY,
  SANTA_ID, SANTA_LAP, SANTA_SPIN, KISS_PAUSE_MS, createSanta, santaRoute, caveFloorAt, caveLayout, createSharkPeer,
  normalizeTerrainLevel, registerAdventureDestructible, destroyAdventureObject, getAdventureDestructionState,
  applyDestroyedAdventureObjectIds, isAdventureObjectDestroyed } = await import('data:text/javascript;base64,' +
    Buffer.from(result.outputFiles[0].text).toString('base64'))
const level = normalizeTerrainLevel(JSON.parse(readFileSync(new URL('./fixtures/adventure-valley.json', import.meta.url))))
const water = caveLayout(level).waterLevel
const shore = { x: 0, y: water + 4, z: -170, enabled: true, swimming: false, riding: false, immune: false }

test('every trip follows the real spiral from boarding deck to dry landing, then the floor and lake', () => {
  const slide = createSpiralWaterslide(level)
  for (let lap = 0; lap < 2; lap++) {
    let last, wet = 0
    for (let ms = 0; ms < SANTA_LAP; ms += 25) {
      const p = santaRoute(level, lap * SANTA_LAP + ms)
      if (last) assert(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < .35)
      last = p
      if (ms < SANTA_RIDE) {
        const track = slide.curve.getPointAt(ms / SANTA_RIDE)
        assert(p.riding && !p.swimming)
        assert.equal(p.x, track.x)
        assert.equal(p.z, track.z)
        assert(Math.abs(p.y - track.y) < .35)
      } else if (ms < SANTA_RIDE + 1000) {
        assert(!p.riding)
        if (ms === SANTA_RIDE + 500) assert(p.y > slide.end.y + 1.3)
      } else {
        const ground = caveFloorAt(level, p.x, p.z)
        assert.notEqual(ground, null)
        assert.equal(p.y, Math.max(ground, water - 1))
        if (p.swimming) wet++
      }
    }
    assert(wet > 150)
  }
})

test('party lets the current ride finish, holds Santa on beat for multiple laps and releases him to the lake', () => {
  const santa = createSanta(level), late = createSanta(level)
  const start = SANTA_LAP * 4, music = start + 5200
  const on = { on: true, startedAt: music, actor: 'a', revision: 1, santaStart: santaStartForSwitch(music, INITIAL_CAVE_PARTY) }
  const before = santa.route(music)
  santa.syncParty(on)
  assert(before.riding)
  assert.deepEqual(santa.route(music), before)
  assert(!santa.route(start + SANTA_ARRIVAL - 1).dancing)
  late.syncParty(applyCavePartyState(INITIAL_CAVE_PARTY, on))
  const stop = start + 4 * SANTA_LAP + 15000
  for (let ms = start + SANTA_ARRIVAL; ms < stop; ms += 500) {
    const p = santa.route(ms)
    assert(p.dancing && !p.swimming && !p.riding)
    assert.equal(p.x, FLOOR_X)
    assert.equal(p.z, FLOOR_Z)
    assert.equal(santa.swimmer(ms), undefined)
    assert.deepEqual(late.route(ms), p)
    assert(!santa.kissOnce({ at: ms, shark: 2 }, ms))
  }
  const off = { on: false, actor: 'b', revision: 2, santaStart: santaStartForSwitch(stop, on) }
  santa.syncParty(off)
  late.syncParty(applyCavePartyState(on, off))
  assert.equal(santa.route(stop).x, FLOOR_X)
  assert(!santa.route(stop).dancing)
  const swim = stop + 14000
  assert(santa.swimmer(swim))
  assert.deepEqual(santa.route(swim), late.route(swim))
  assert(santa.kissOnce({ at: swim, shark: 2 }, swim))
  const rescue = { ...on, revision: 3, startedAt: swim + 250, santaStart: santaStartForSwitch(swim + 250, off) }
  santa.syncParty(rescue)
  assert(santa.route(swim + 250).dancing)
  assert(santa.available(swim + 250))
  assert(!santa.kissOnce({ at: swim, shark: 2 }, swim + 250))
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

test('a cave shark kisses Santa once per lap and he stays available to all players', () => {
  const a = createSanta(level), b = createSanta(level)
  const events = [], first = createSharkPeer(level, 'a', event => events.push(event), a)
  const next = createSharkPeer(level, 'b', () => {}, b)
  let lastState, greeted, pose
  for (let ms = 0; ms < SANTA_LAP * 2; ms += 50) {
    first.step(shore, ms, .05, true, ms)
    const kiss = a.kissAt(ms)
    if (kiss) {
      const { x, z, heading } = first.sharks[kiss.shark]
      if (!greeted) { greeted = kiss; pose = { x, z, heading } }
      assert.equal(kiss, greeted)
      assert(a.available(ms))
      assert(!a.route(ms).riding)
      if (ms - kiss.at < KISS_PAUSE_MS) assert.deepEqual({ x, z, heading }, pose)
    }
    for (const event of events.splice(0)) {
      if (event.sharks) lastState = event
      assert.equal(next.receive(event, ms, ms), null)
    }
    next.step(shore, ms, .05, true, ms)
    assert.deepEqual(b.kissAt(ms), a.kissAt(ms))
    if (ms === SANTA_LAP - 50) { assert(greeted); greeted = undefined }
  }
  assert(greeted)
  assert.equal(first.sharks[greeted.shark].kind, 'cave')
  const end = SANTA_LAP * 2 - 1
  const late = createSanta(level)
  assert(late.kissOnce(lastState.santaKiss, end))
  assert(late.available(end))
  assert.equal(late.swimmer(end), undefined)
  assert(late.available(end + 1))
  assert(!late.kissOnce(lastState.santaKiss, end + 1))
  assert(!late.kissOnce({ at: 1500, shark: 2 }, 1550))
})

test('Santa only gets kisses when a shark is free', () => {
  for (const dead of [true, false]) {
    const santa = createSanta(level), peer = createSharkPeer(level, 'a', () => {}, santa)
    for (const shark of peer.sharks) shark.dead = dead
    const player = { ...shore, swimming: true, y: water - .4, x: 0, z: -128 }
    for (let t = 0; t < SANTA_LAP; t += 50) {
      peer.step(dead ? shore : player, t, .05, true, t + SANTA_LAP)
    }
    assert.equal(santa.kissAt(SANTA_LAP * 2 - 1), undefined)
  }
})
