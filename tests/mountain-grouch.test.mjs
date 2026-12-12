import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
const result = await build({ stdin: { contents: `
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
const { createGrouch, createSpiralWaterslide, createCavePartyPeer, createSharkPeer, normalizeTerrainLevel,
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
  for (let ms = 42000; ms < 60000 && !grouch.raid.defeat; ms += 25) {
    jump(ms)
    const p = grouch.route(ms)
    patrol.step({ ...shore, x: p.x, y: p.y + .4, z: p.z, swimming: p.swimming }, ms, .025, true, Date.now())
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
