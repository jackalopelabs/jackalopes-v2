import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const compiled = await build({
  entryPoints: ['src/game/christmas-presents.ts'],
  bundle: true, format: 'esm', platform: 'node', write: false,
})
const { closestPresent, createPresentState, PRESENTS, REWRAP_MS, UNWRAP_EVENT } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64'))

const floor = -22
const player = { x: PRESENTS[1].x, y: floor + 1.9, z: PRESENTS[1].z + 1.65 }
const unwrap = (gift, id) => ({ event_type: UNWRAP_EVENT, gift, id })

test('overlapping boxes highlight the nearest wrapped gift and rewrap independently', () => {
  const { opened, receive } = createPresentState()
  const target = now => closestPresent(player, floor, opened, now)
  assert.equal(target(0), 1)
  assert.ok(receive(unwrap(1, 'a'), 0))
  assert.equal(target(100), 2)
  assert.ok(receive(unwrap(2, 'b'), 100))
  assert.equal(target(REWRAP_MS - 1), -1)
  assert.equal(target(REWRAP_MS), 1)
  assert.ok(receive(unwrap(1, 'c'), REWRAP_MS))
  assert.equal(target(REWRAP_MS + 100), 2)
})

test('each gift is reachable from the room, never from the surface or far away', () => {
  const { opened } = createPresentState()
  PRESENTS.forEach(({ x, z }, i) => {
    assert.equal(closestPresent({ x, y: player.y, z: z + 1.65 }, floor, opened, 0), i)
  })
  for (const position of [undefined, { ...player, x: 50 }, { ...player, y: 10 }, { ...player, y: floor - 1 }])
    assert.equal(closestPresent(position, floor, opened, 0), -1)
})

test('echoes and simultaneous opens cannot restart the toy, even after rewrapping', () => {
  const { opened, receive } = createPresentState()
  const first = unwrap(0, 'first'), second = unwrap(0, 'second')
  assert.ok(receive(first, 0))
  assert.equal(receive({ ...first, player: 'self' }, 20), false)
  assert.equal(receive(second, 30), false)
  assert.equal(opened[0], 0)
  assert.equal(receive(first, REWRAP_MS), false)
  assert.equal(receive(second, REWRAP_MS), false)
  assert.ok(receive(unwrap(0, 'third'), REWRAP_MS))
})

test('other actions and malformed events leave every gift wrapped', () => {
  const { opened, receive } = createPresentState()
  for (const event of [null, {}, { ...unwrap(1, 'a'), event_type: 'sauna_door' },
    unwrap(-1, 'a'), unwrap(PRESENTS.length, 'a'), unwrap(1.5, 'a'), unwrap('1', 'a'),
    unwrap(1, ''), unwrap(1, 'a'.repeat(121)), unwrap(1, undefined)])
    assert.equal(receive(event, 0), false)
  assert.ok(opened.every(time => time === -Infinity))
  assert.ok(receive(unwrap(1, 'a'), 0))
})

test('all twelve toys have distinct gifts and valid geometry, including the moving props', async () => {
  const models = await build({
    entryPoints: ['src/game/present-models.ts'],
    bundle: true, format: 'esm', platform: 'node', write: false,
  })
  const { surpriseToy } = await import('data:text/javascript;base64,' + Buffer.from(models.outputFiles[0].contents).toString('base64'))
  assert.equal(new Set(PRESENTS.map(p => p.toy)).size, PRESENTS.length)
  assert.ok(PRESENTS.length >= 12)
  for (const { toy } of PRESENTS) {
    const { body, accessory } = surpriseToy(toy)
    for (const mesh of accessory ? [body, accessory] : [body]) {
      mesh.computeBoundingSphere()
      assert.ok(mesh.boundingSphere.radius > 0 && mesh.boundingSphere.radius < 2, toy)
      assert.equal(mesh.attributes.position.count, mesh.attributes.color.count)
      mesh.dispose()
    }
  }
})
