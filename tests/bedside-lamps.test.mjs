import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const compiled = await build({
  stdin: { contents: `
    export * from './src/game/bedside-lamps'
    export * from './src/game/cave-party-state'
    export * from './src/game/christmas-presents'
  `, resolveDir: process.cwd() },
  bundle: true, format: 'esm', platform: 'node', write: false,
})
const { BEDS, LAMP_REACH, canUseBedsideLamp, createCaveSwitchPeer, PRESENTS } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64'))

test('lamp is reachable from its nightstand and mattress, but never from another activity or above the cave', () => {
  const floor = -22
  for (const [owner, bed] of Object.entries(BEDS)) {
    const x = bed.x + bed.lampX, z = bed.z + bed.lampZ
    assert.ok(canUseBedsideLamp(owner, floor, { x, y: floor + 1.9, z: z + 1.65 }))
    assert.ok(canUseBedsideLamp(owner, floor, { x: bed.x, y: floor + 3, z: bed.z }))
    assert.ok(canUseBedsideLamp(owner, floor, { x: bed.x, y: floor + 3, z: bed.z - 1 }))
    assert.equal(canUseBedsideLamp(owner, floor, { x, y: 20, z }), false)
    assert.equal(canUseBedsideLamp(owner, floor), false)
    for (const gift of PRESENTS) assert.ok(Math.hypot(x - gift.x, z - gift.z) >= LAMP_REACH + 2.45)
    assert.ok(Math.hypot(x + 22.8, z + 187.75) >= LAMP_REACH + 2.8)
    assert.ok(Math.hypot(x - 8.5, z + 184.69) >= LAMP_REACH + 3.2)
    assert.equal(canUseBedsideLamp(owner, floor, { x: 11.56, y: floor + 1.9, z: -185.32 }), false)
  }
})

test('lamps sync independently of party mode through echoes, late join and simultaneous changes', () => {
  const queue = [], peers = []
  function join(id) {
    const switches = ['everly_lamp', 'daddy_lamp', 'cave_party'].map(channel =>
      createCaveSwitchPeer(channel, id, event => queue.push({ ...event, player: id }), () => id, () => {}))
    peers.push(...switches)
    return switches
  }
  function deliver() {
    for (let event; (event = queue.shift());) for (const peer of peers) peer.receive(event)
  }
  const states = switches => switches.map(peer => peer.state.on)
  const a = join('a')
  assert.deepEqual(states(a), [true, true, false])
  a[0].set(false)
  deliver()
  const b = join('b')
  b.forEach(peer => peer.request())
  deliver()
  assert.deepEqual(states(b), [false, true, false])
  b[1].set(false)
  a[0].set(true)
  a[2].set(true)
  queue.reverse()
  deliver()
  assert.deepEqual(states(b), [true, false, true])
  assert.deepEqual(states(a), states(b))
  assert.equal(a[0].state.startedAt, undefined)
  assert.equal(a[2].state.startedAt, b[2].state.startedAt)
  assert.ok(a[2].state.startedAt)
})
