import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
const result = await build({ stdin: { contents: `
  export * from './src/game/bedside-lamps'
  export * from './src/game/mountain-grouch'
  export * from './src/game/grouch-timing'
  export * from './src/game/cave-rabbit-hole'
  export * from './src/game/cave-party-state'
  export * from './src/game/water-sharks'
  export * from './src/game/adventure-destructibles'
  export * from './src/game/adventure-caves'
  export * from './src/game/terrain/level-document'
  export * from './src/game/christmas-presents'
`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', write: false })
const { createBedtime, createCaveSwitchPeer, DEPART_MS, createGrouch, createSpiralWaterslide, createCavePartyPeer, createSharkPeer, normalizeTerrainLevel,
  registerAdventureDestructible, destroyAdventureObject, getAdventureDestructionState, caveFloorAt, GROUCH_ID,
  PRESENTS, CUT_MS, LOOT, HOME_MS, RESTORE_MS, NEXT_VISIT_MS, lootCount } = await import('data:text/javascript;base64,' +
    Buffer.from(result.outputFiles[0].text).toString('base64'))
const level = normalizeTerrainLevel(JSON.parse(readFileSync(new URL('./fixtures/adventure-valley.json', import.meta.url))))
const shore = { x: 0, y: -20, z: -170, swimming: false, enabled: true, riding: false, immune: false }

function game(t) {
  const start = Date.now()
  let now = start
  t.mock.method(Date, 'now', () => now)
  const queue = []
  function join(id) {
    const peer = createCavePartyPeer(id, event => queue.push({ ...event, player: id }), () => id, () => {})
    const grouch = createGrouch(level)
    grouch.bind(peer)
    return { peer, grouch }
  }
  const { peer, grouch } = join('one')
  peer.set(true)
  const jump = ms => { now = start + ms; peer.tickRaid(now) }
  return { peer, grouch, jump, start, join, queue }
}

test('Crank travels from his den down the actual spiral, to each present and back up the entire spiral', () => {
  const grouch = createGrouch(level), slide = createSpiralWaterslide(level)
  let last
  for (let i = 0; i <= HOME_MS; i += 25) {
    const p = grouch.route(i)
    if (last) assert(Math.hypot(last.x - p.x, last.y - p.y, last.z - p.z) < .4, 'discontinuity at ' + i)
    if (i >= 21000 && i < 63000) assert.notEqual(caveFloorAt(level, p.x, p.z), null)
    if ((i >= 4000 && i <= 20000) || (i >= 64000 && i <= 81000)) {
      const track = slide.curve.getPointAt(i < 21000 ? (i - 4000) / 16000 : (81000 - i) / 17000)
      assert(Math.hypot(p.x - track.x, p.y - track.y, p.z - track.z) < .001)
    }
    last = p
  }
  assert.deepEqual(last, grouch.route(0))
  for (const { gift, at } of LOOT) {
    const p = grouch.route(at), box = PRESENTS[gift]
    assert(Math.hypot(box.x - p.x, box.z - p.z) < 1)
  }
})

test('he cuts the party once, steals one box at a time and gets away safely in silence', t => {
  const { peer, grouch, jump, start } = game(t)
  jump(CUT_MS - 1)
  assert(peer.state.on)
  jump(CUT_MS)
  assert(!peer.state.on)
  for (const [i, { gift, at }] of LOOT.entries()) {
    jump(at - 1)
    assert(!grouch.stolen(gift, Date.now()))
    jump(at)
    assert(grouch.stolen(gift, Date.now()))
    assert.equal(lootCount(grouch.raid, Date.now()), i + 1)
  }
  jump(52000)
  assert(!grouch.swimmer(Date.now()))
  jump(HOME_MS)
  assert.equal(lootCount(grouch.raid, Date.now()), 3)
  jump(RESTORE_MS)
  assert.equal(lootCount(grouch.raid, Date.now()), 0)
  assert(!grouch.raid.defeat)
  assert.equal(grouch.raid.start, start)
})

test('restarting music resumes the track and lets a live patrol shark catch only the thief in the lake', t => {
  const { peer, grouch, jump, start } = game(t)
  const patrol = createSharkPeer(level, 'a', () => {}, undefined, grouch)
  jump(CUT_MS)
  jump(CUT_MS + 500)
  peer.set(true)
  jump(CUT_MS + 800)
  assert(peer.state.on)
  assert.equal(peer.state.startedAt, start + 500)
  assert.equal(grouch.raid.start, start)
  for (let ms = CUT_MS + 800; ms < 60000 && !grouch.raid.defeat; ms += 25) {
    jump(ms)
    const p = grouch.route(ms)
    patrol.step({ ...shore, x: p.x, y: p.y + .4, z: p.z, swimming: p.swimming }, ms, .025, true, Date.now(), peer.state.on)
    if (ms === 40000) assert.deepEqual(patrol.sharks.slice(0, 4).map(s => s.party), [1, 1, 1, 1])
    if (ms === 45000) assert.deepEqual(patrol.sharks.slice(0, 4).map(s => s.party), [1, 1, 0, 0])
  }
  const hit = grouch.raid.defeat
  assert(hit)
  assert(grouch.route(hit.at - start).swimming)
  assert.equal(patrol.sharks[hit.shark].kind, 'cave')
  assert.equal(lootCount(grouch.raid, Date.now()), 0)
  assert(peer.state.on)
  jump(NEXT_VISIT_MS)
  assert.equal(grouch.raid.start, Date.now())
  assert(!grouch.raid.defeat)
})

test('no live lake sharks means no automatic defeat, even with the music playing', t => {
  const { peer, grouch, jump } = game(t)
  const patrol = createSharkPeer(level, 'a', () => {}, undefined, grouch)
  patrol.sharks.forEach(s => { if (s.kind === 'cave') s.dead = true })
  jump(CUT_MS)
  peer.set(true)
  for (let ms = 45000; ms < 60000; ms += 50) {
    jump(ms)
    patrol.step(shore, ms, .05, true, Date.now())
  }
  assert(!grouch.raid.defeat)
  assert.equal(lootCount(grouch.raid, Date.now()), 3)
})

test('one hit saves the boxes for both players and late arrivals, without permanent destruction', t => {
  const { peer, grouch, jump, join, queue } = game(t)
  const b = join('two')
  jump(CUT_MS)
  jump(41000)
  queue.splice(0).forEach(e => b.peer.receive(e))
  assert.equal(lootCount(b.grouch.raid, Date.now()), 2)
  const unregister = registerAdventureDestructible(GROUCH_ID, { radius: .88, position: () => grouch.home, destroy: grouch.defeat })
  t.after(unregister)
  assert(!destroyAdventureObject(GROUCH_ID, Date.now() - 10000))
  assert(destroyAdventureObject(GROUCH_ID, Date.now()))
  b.peer.set(true)
  for (const event of queue.splice(0)) { peer.receive(event); b.peer.receive(event) }
  assert.deepEqual(b.peer.state, peer.state)
  assert.equal(lootCount(b.grouch.raid, Date.now()), 0)
  assert(!getAdventureDestructionState().ids.includes(GROUCH_ID))
  const late = join('late')
  late.peer.request()
  peer.receive(queue.shift())
  late.peer.receive(queue.shift())
  assert.deepEqual(late.peer.state, peer.state)
  assert(late.grouch.raid.defeat)
})

test('a hit before the switch keeps the music playing', t => {
  const { peer, grouch, jump } = game(t)
  jump(26000)
  grouch.defeat(Date.now())
  jump(CUT_MS)
  assert(peer.state.on)
  jump(54000)
  assert(!grouch.swimmer(Date.now()))
  assert.equal(lootCount(grouch.raid, Date.now()), 0)
})

function bedroom(id, queue = []) {
  const bedtime = createBedtime()
  const peers = ['everly_lamp', 'daddy_lamp', 'cave_party'].map(channel =>
    createCaveSwitchPeer(channel, id, event => queue.push({ ...event, player: id }), () => id, () => {}, bedtime))
  const [everly, daddy, party] = peers
  const grouch = createGrouch(level)
  grouch.bind(party)
  return { everly, daddy, party, grouch, peers, receive: event => peers.forEach(peer => peer.receive(event)) }
}

test('lights out sends Crank from his den down the whole slide, even during cooldown with music off', t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const { everly, daddy, party, grouch } = bedroom('solo')
  daddy.set(false)
  party.tickRaid(now)
  assert.equal(grouch.raid, undefined)
  everly.set(false)
  party.tickRaid(now)
  assert.equal(now - grouch.raid.start, DEPART_MS)
  assert.equal(party.state.on, false)
  assert.match(grouch.hint(now), /spiral slide/)
  const slide = createSpiralWaterslide(level)
  let last = grouch.route(DEPART_MS)
  assert.deepEqual(last, grouch.route(0))
  for (let ms = DEPART_MS + 25; ms <= LOOT[0].at; ms += 25) {
    const pos = grouch.route(ms)
    assert(Math.hypot(pos.x - last.x, pos.y - last.y, pos.z - last.z) < .4, 'jump at ' + ms)
    if (ms >= 4000 && ms <= 20000) {
      const point = slide.curve.getPointAt((ms - 4000) / 16000)
      assert(pos.riding)
      assert(Math.hypot(pos.x - point.x, pos.y - point.y, pos.z - point.z) < .001)
    }
    assert(pos.x > -16, 'skip the switch when the room is quiet')
    last = pos
  }
  now += LOOT[0].at - DEPART_MS + 100
  assert(grouch.stolen(LOOT[0].gift, now))
  grouch.defeat(now)
  const hit = grouch.raid
  now += 1500
  party.tickRaid(now)
  assert.equal(grouch.raid, hit, 'staying dark does not respawn him')
  daddy.set(true)
  party.tickRaid(now)
  assert.equal(grouch.raid, hit)
  daddy.set(false)
  party.tickRaid(now)
  assert(!grouch.raid.defeat)
  assert.equal(grouch.raid.start, now - DEPART_MS)
  party.set(true)
  now += CUT_MS - DEPART_MS
  party.tickRaid(now)
  assert(party.state.on, 'the newly started music can call the sharks')
})

test('lights out during music skips only the wait at the den and still visits the switch', t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const { everly, daddy, party, grouch } = bedroom('music')
  party.set(true)
  assert.equal(grouch.raid.start, now)
  everly.set(false)
  daddy.set(false)
  party.tickRaid(now)
  assert.equal(now - grouch.raid.start, DEPART_MS)
  assert.deepEqual(grouch.route(DEPART_MS), grouch.route(0))
  assert(grouch.route(DEPART_MS + 1000).riding)
  assert(party.state.on)
  now += CUT_MS - DEPART_MS
  party.tickRaid(now)
  assert(!party.state.on)
  assert(grouch.raid.cut)
})

test('two players switching off separate lamps, echoes and a late join produce a single synchronized visit', () => {
  const queue = [], a = bedroom('a', queue), b = bedroom('b', queue)
  const relay = (...clients) => {
    while (queue.length) {
      const event = queue.shift()
      for (const c of clients) c.receive(event)
    }
  }
  const now = Date.now()
  a.everly.set(false)
  b.daddy.set(false)
  relay(a, b)
  a.party.tickRaid(now)
  b.party.tickRaid(now + 50)
  relay(a, b)
  assert.deepEqual(a.party.state, b.party.state)
  assert.equal(a.grouch.raid.bedtime, '1/1')
  const first = a.grouch.raid
  const late = bedroom('late', queue)
  for (const peer of late.peers) peer.request()
  relay(a, b, late)
  for (const c of [a, b, late]) {
    c.party.tickRaid(now + 5000)
    assert.deepEqual(c.grouch.raid, first)
    assert(!c.everly.state.on && !c.daddy.state.on)
  }
  assert.equal(queue.length, 0)
  late.everly.set(true)
  late.everly.set(false)
  late.party.tickRaid(now + 6000)
  queue.reverse()
  relay(a, b, late)
  a.party.tickRaid(now + 6500)
  assert.deepEqual(a.grouch.raid, late.grouch.raid)
  assert.equal(a.grouch.raid.bedtime, '3/1')
  assert.equal(a.grouch.raid.start, first.start, 'a second press cannot rewind a ride')
  assert.equal(queue.length, 0)
})

test('lights out during escape lets Crank climb to the den before he rides down again', t => {
  const { everly, daddy, party, grouch } = bedroom('return')
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  party.set(true)
  const start = grouch.raid.start
  everly.set(false)
  daddy.set(false)
  now = start + 70000
  party.tickRaid(now)
  assert.equal(grouch.raid.start, start)
  assert(grouch.raid.again)
  assert.equal(lootCount(grouch.raid, start + 70000), 3)
  now = start + HOME_MS
  party.tickRaid(now)
  assert.equal(grouch.raid.start, start + HOME_MS - DEPART_MS)
  assert.equal(grouch.raid.again, undefined)
  assert.deepEqual(grouch.route(DEPART_MS), grouch.route(HOME_MS))
  assert(grouch.route(DEPART_MS + 1000).riding)
})
