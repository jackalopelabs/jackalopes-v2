import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { Object3D } from 'three'
const result = await build({ stdin: { contents: `export * from './src/game/shark-dance';export * from './src/game/party-dance';export * from './src/game/water-sharks'; export * from './src/game/terrain/swim-speeds';export * from './src/game/adventure-caves';export * from './src/game/terrain/level-document'`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', write: false })
const { SHARK_SPEED, SHARK_EVENTS, SWIM_SPEED, SWIM_SPRINT_SPEED, createSharks, stepSharks, sharkHabitat, sharkCanChase,
  createSharkKissGate, createSharkPeer, caveLayout, normalizeTerrainLevel, danceShark, createDanceClock, caveFloorAt, caveCeilingAt, FLOOR_X } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))
const level = normalizeTerrainLevel(JSON.parse(readFileSync(new URL('./fixtures/adventure-valley.json', import.meta.url))))
const water = caveLayout(level).waterLevel
const swimmer = (x = 0, z = -120) => ({ x, y: water - .35, z, enabled: true, swimming: true, riding: false, immune: false })
const nearMouth = s => ({ ...swimmer(), x: s.x + Math.sin(s.heading) * 1.55, y: s.y + .45, z: s.z + Math.cos(s.heading) * 1.55 })

test('sharks use a shared swim speed and are slightly slower than sprint, faster than normal swim', () => {
  assert.equal(SWIM_SPRINT_SPEED, 6.5); assert.equal(SHARK_SPEED, 6.1)
  assert(SHARK_SPEED < SWIM_SPRINT_SPEED); assert(SHARK_SPEED > SWIM_SPEED)
})
test('bounded sharks spawn with whole-body water clearance in the actual cave and painted water', () => {
  const sharks = createSharks(level)
  assert(sharks.length >= 4 && sharks.length <= 6)
  assert.equal(sharks.filter(s => s.kind === 'cave').length, 4)
  assert.equal(sharks.filter(s => s.kind === 'cave' && s.z === -110).length, 2)
  for (const shark of sharks) assert(sharkHabitat(level, shark.x, shark.z, shark.kind))
})
test('both avatar appearances are eligible; shore, slide, disabled, immune and sky players are safe', () => {
  const shark = createSharks(level)[0]
  for (const avatar of ['jackalope', 'astronaut']) assert(sharkCanChase(level, shark, { ...nearMouth(shark), avatar }))
  for (const p of [{ ...nearMouth(shark), swimming: false }, { ...nearMouth(shark), riding: true },
    { ...nearMouth(shark), immune: true }, { ...nearMouth(shark), enabled: false },
    { ...nearMouth(shark), y: 3 }, { ...nearMouth(shark), x: 4, z: -87 }]) assert.equal(sharkCanChase(level, shark, p), false)
})
test('all pursuit displacement, including diving and boundary turns, obeys 6.1 speed cap', () => {
  const sharks = createSharks(level).filter(s => s.kind === 'cave')
  for (let i = 0; i < 2000; i++) {
    const previous = sharks.map(s => ({ ...s }))
    const p = { ...swimmer(Math.sin(i / 120) * 40, -125 + Math.cos(i / 120) * 14), y: water - 3 }
    stepSharks(level, sharks, new Map([['p', p]]), .05, i * .05)
    sharks.forEach((s, j) => {
      assert(Math.hypot(s.x - previous[j].x, s.y - previous[j].y, s.z - previous[j].z) <= SHARK_SPEED * .05 + 1e-8)
      const habitat = sharkHabitat(level, s.x, s.z, s.kind)
      assert(habitat); assert(s.y > habitat.bottom + .7); assert(s.y < habitat.surface - .5)
    })
  }
})
test('sprinting straight increases the gap while a normal swimmer can get a kiss', () => {
  for (const speed of [SWIM_SPEED, SWIM_SPRINT_SPEED]) {
    const sharks = [createSharks(level)[0]], s = sharks[0]
    s.x = -25; s.z = -122; s.heading = Math.PI / 2
    const p = swimmer(-19, -122), gate = createSharkKissGate(); gate.reset(-2000)
    let caught = false
    for (let i = 0; i < 150; i++) {
      p.x += speed * .05
      stepSharks(level, sharks, new Map([['p', p]]), .05, i * .05)
      if (gate.tryKiss(level, sharks, p, i * 50, true) !== null) caught = true
    }
    if (speed === SWIM_SPEED) assert(caught)
    else { assert.equal(caught, false); assert(p.x - s.x > 6) }
  }
})
test('kissing checks the real mouth proximity, fresh state and cooldown, then re-arms', () => {
  const sharks = createSharks(level), p = nearMouth(sharks[0]), gate = createSharkKissGate(); gate.reset(0)
  assert.equal(gate.tryKiss(level, sharks, p, 500, true), null)
  assert.equal(gate.tryKiss(level, sharks, p, 1000, false), null)
  assert.equal(gate.tryKiss(level, sharks, { ...p, x: p.x + 5 }, 1000, true), null)
  assert.equal(gate.tryKiss(level, sharks, p, 1000, true), sharks[0].id)
  assert.equal(gate.tryKiss(level, sharks, p, 2000, true), null)
  gate.protect(7000); assert.equal(gate.tryKiss(level, sharks, p, 11000, true), null)
  assert.equal(gate.tryKiss(level, sharks, p, 12500, true), sharks[0].id)
})
test('pause/large, negative and invalid deltas cannot advance sharks', () => {
  const sharks = createSharks(level), before = structuredClone(sharks)
  for (const dt of [10, -.05, NaN, Infinity, 0]) stepSharks(level, sharks, new Map([['p', swimmer()]]), dt, 100)
  assert.deepEqual(sharks, before)
})
test('a swimmer already overlapping the body gets a kiss, including stationary entry', () => {
  const sharks = createSharks(level), s = sharks[0], gate = createSharkKissGate(); gate.reset(0)
  assert.equal(gate.tryKiss(level, sharks, { ...swimmer(s.x, s.z), y: s.y + .45 }, 1000, true), s.id)
})
test('two peers elect one simulator, converge, reject echoes, and take over after its departure', () => {
  const qa = [], qb = []
  const a = createSharkPeer(level, 'a', event => qa.push(event)), b = createSharkPeer(level, 'b', event => qb.push(event))
  for (let now = 0; now < 3000; now += 50) {
    a.step(swimmer(-12), now, .05, true); b.step(swimmer(12), now, .05, true)
    while (qa.length) b.receive(qa.shift(), now)
    while (qb.length) a.receive(qb.shift(), now)
  }
  assert.equal(a.leader, 'a'); assert.equal(b.leader, 'a')
  assert(Math.hypot(a.sharks[0].x - b.sharks[0].x, a.sharks[0].z - b.sharks[0].z) < 1.3)
  assert(b.fresh(3000)); assert.equal(b.fresh(5000), false)
  for (let now = 3000; now < 6100; now += 50) b.step(swimmer(12), now, .05, true)
  assert.equal(b.leader, 'b'); assert(b.fresh(6100))
})
test('malformed/stale snapshots cannot relocate sharks; kiss messages never move a player', () => {
  const peer = createSharkPeer(level, 'b', () => {}), before = structuredClone(peer.sharks)
  peer.receive({ event_type: SHARK_EVENTS.state, actor: 'a', sequence: 1, sharks: [] }, 0)
  peer.receive({ event_type: SHARK_EVENTS.peer, actor: 'a', sequence: 1, swimmer: swimmer() }, 0)
  assert.equal(peer.receive({ event_type: SHARK_EVENTS.kiss, actor: 'a', sequence: 2, shark: 0 }, 1), 0)
  before[0].returnUntil = 6.001
  before[0].kissUntil = .651
  assert.equal(peer.receive({ event_type: SHARK_EVENTS.kiss, actor: 'a', sequence: 2, shark: 0 }, 2), null)
  peer.receive({ event_type: SHARK_EVENTS.state, actor: 'a', sequence: 3, sharks: before.map(s => ({ ...s, x: NaN })) }, 2)
  peer.receive({ event_type: SHARK_EVENTS.state, actor: 'a', sequence: 4, sharks: before.map(s => ({ ...s, y: 1000 })) }, 3)
  assert.deepEqual(peer.sharks, before)
})

test('a kiss sends the shark back to a visible surface patrol even if another swimmer remains', () => {
  const peer = createSharkPeer(level, 'a', () => {}), s = peer.sharks[0]
  s.x = s.homeX - 20; s.z = s.homeZ - 5; s.y = water - 5
  const p = swimmer(s.x, s.z)
  peer.kiss(0, 1000)
  for (let now = 1000; now < 6900; now += 50) peer.step(p, now, .05, true)
  assert(Math.hypot(s.x - s.homeX, s.z - s.homeZ) < 1)
  assert(Math.abs(s.y - (water - .75)) < .1)
  assert.equal(peer.sharks.length, createSharks(level).length)
})
test('losing or respawning a swimmer returns the whole flock without removing any sharks', () => {
  const peer = createSharkPeer(level, 'a', () => {})
  peer.sharks.filter(s => s.kind === 'cave').forEach(s => { s.x = s.homeX - 20; s.y = water - 5 })
  peer.reset()
  for (let now = 1000; now < 7000; now += 50) peer.step({ ...swimmer(4, -87), swimming: false }, now, .05, true)
  for (const s of peer.sharks.filter(s => s.kind === 'cave')) {
    assert(Math.hypot(s.x - s.homeX, s.z - s.homeZ) < 9)
    assert(s.y > water - 1.5)
  }
  assert.equal(peer.sharks.filter(s => s.kind === 'cave').length, 4)
})
test('a client with an older cached flock cannot become the new flock simulator', () => {
  const peer = createSharkPeer(level, 'new', () => {})
  peer.receive({ event_type: 'water_sharks_peer', actor: 'aaa-old', sequence: 1, swimmer: swimmer() }, 0)
  peer.step(swimmer(), 10, .05, true)
  assert.equal(peer.leader, 'new')
})
test('a diver at the pool edge cannot pull a shark away from its home patrol indefinitely', () => {
  const s = createSharks(level)[0]
  const p = { ...swimmer(s.homeX - 29, s.homeZ), y: water - 4 }
  assert.equal(sharkCanChase(level, s, p), false)
})
test('a follower can get repeated kisses without losing the shared flock on respawn', () => {
  const qa = [], qb = []
  const a = createSharkPeer(level, 'a', e => qa.push(e)), b = createSharkPeer(level, 'b', e => qb.push(e))
  const shore = { ...swimmer(4, -87), swimming: false }
  const relay = now => {
    while (qa.length) b.receive(qa.shift(), now)
    while (qb.length) a.receive(qb.shift(), now)
  }
  for (let now = 0; now < 1000; now += 50) { a.step(shore, now, .05, true); b.step(shore, now, .05, true); relay(now) }
  for (let round = 0; round < 3; round++) {
    const start = 1000 + round * 9000
    const s = a.sharks[0]; s.x = s.homeX - 20; s.y = water - 4
    b.kiss(0, start); relay(start); b.reset()
    for (let now = start; now < start + 8000; now += 50) {
      a.step(shore, now, .05, true); b.step(shore, now, .05, true); relay(now)
    }
    assert.equal(a.leader, 'a'); assert.equal(b.leader, 'a')
    assert.equal(a.sharks.filter(s => s.kind === 'cave').length, 4)
    assert.equal(b.sharks.filter(s => s.kind === 'cave').length, 4)
    for (const s of a.sharks.filter(s => s.kind === 'cave')) assert(s.y > water - 1.5)
    assert(Math.hypot(a.sharks[0].x-b.sharks[0].x,a.sharks[0].z-b.sharks[0].z)<1.3)
  }
})

test('the cave flock breaches the shore, leaves the dance aisle clear and dives back without phantom kisses', () => {
  const peer = createSharkPeer(level, 'a', () => {})
  const cave = peer.sharks.filter(s => s.kind === 'cave')
  const meshes = cave.map(() => new Object3D())
  const clock = createDanceClock()
  const gate = createSharkKissGate()
  gate.reset(-2000)
  let now = 0
  const step = active => {
    now += 25
    peer.step(swimmer(), now, .025, true, now, active)
    clock.beat = now / 500
    for (const s of peer.sharks) {
      if (s.kind === 'surface') { assert.equal(s.party, 0); continue }
      assert(sharkHabitat(level, s.x, s.z, s.kind))
      if (!s.party) continue
      const mesh = meshes[s.id]
      const previous = mesh.position.clone()
      danceShark(mesh, s, water, clock, false, .025, !active)
      const { x, y, z } = mesh.position
      const floor = caveFloorAt(level, x, z), roof = caveCeilingAt(level, x, z)
      assert(floor !== null && roof !== null && y > floor + .45 && y < roof - 1.5)
      if (previous.z) assert(previous.distanceTo(mesh.position) < 1, 'no teleport on a switch reversal')
      assert.equal(gate.tryKiss(level, [s], nearMouth(s), now, true), null)
    }
  }
  for (let i = 0; i < 110; i++) step(true)
  assert(cave.some(s => meshes[s.id].position.y > water + 1))
  for (let i = 0; i < 24; i++) step(false)
  for (let i = 0; i < 160; i++) step(true)
  for (const s of cave) {
    assert.equal(s.party, 1)
    const { x, z } = meshes[s.id].position
    assert(z <= -170 && z > -179 && Math.abs(x - FLOOR_X) > 2.8)
  }
  for (let i = 0; i < 160; i++) step(false)
  assert(cave.every(s => s.party === 0))
  assert.equal(gate.tryKiss(level, cave, nearMouth(cave[0]), now, true), 0)
})

test('sharks land on shared beats, hop between them and hold still with reduced motion', () => {
  const s = createSharks(level)[0], clock = createDanceClock()
  s.party = 1
  function pose(beat, still = false) {
    clock.beat = beat
    const mesh = new Object3D()
    danceShark(mesh, { ...s }, water, clock, still, .016, false)
    mesh.updateMatrix()
    return mesh
  }
  assert(pose(4.5).position.y > pose(4).position.y + .4)
  assert.deepEqual(pose(1, true).matrix.elements, pose(15.5, true).matrix.elements)
  assert.notDeepEqual(pose(1).matrix.elements, pose(15.5).matrix.elements)
})

test('both peers send living cave sharks to the party and keep valid swim snapshots', () => {
  const events = []
  const a = createSharkPeer(level, 'a', e => events.push(e)), b = createSharkPeer(level, 'b', () => {})
  for (const p of [a, b]) p.sharks[1].dead = true
  for (let now = 0; now < 6000; now += 50) {
    a.step(swimmer(), now, .05, true, now, true)
    b.step(swimmer(), now, .05, true, now, true)
    while (events.length) b.receive(events.shift(), now, now)
  }
  assert.equal(b.leader, 'a')
  assert(b.fresh(6000))
  for (const p of [a, b]) assert.deepEqual(p.sharks.slice(0, 4).map(s => s.party), [1, 0, 1, 1])
})
