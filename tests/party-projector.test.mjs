import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import { Vector3 } from 'three'

const result = await build({
  stdin: { contents: `
    export * from './src/game/party-projector'
    export * from './src/game/party-dance'
    export * from './src/game/party-dmx'
  `, resolveDir: process.cwd() },
  bundle: true, platform: 'node', format: 'esm', write: false,
})
const { projectorTime, syncProjector, createDanceClock, updateDanceClock, PARTY_TRACKS, PLAYLIST_MS,
  createShow, cueShow, aimLaser, FLOOR_X, DEFAULT_MIX, SCENES, PROJECTORS } =
  await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'))

test('projector uses audible Takedown time, or the shared time for muted and late players', () => {
  const clock = createDanceClock(), start = 3000
  const { start: third, end } = PARTY_TRACKS[2]
  for (const elapsed of [0, third - 1, end, PLAYLIST_MS]) {
    updateDanceClock(clock, start + elapsed, start)
    assert.equal(projectorTime(clock, true), undefined)
  }
  updateDanceClock(clock, start + PLAYLIST_MS + third + 82000, start)
  assert.equal(projectorTime(clock, true), 82)
  assert.equal(projectorTime(clock, false), undefined)
  updateDanceClock(clock, start + third + 84500, start, (third + 84320) / 1000)
  assert.equal(projectorTime(clock, true), 84.32)
  updateDanceClock(clock, start + third + 85000)
  assert.equal(projectorTime(clock, true), undefined)
})

test('the video seeks on late entry, corrects small drift smoothly and pauses on exit', () => {
  const video = {
    readyState: 0, currentTime: 0, duration: 181.083, paused: true, seeking: false, playbackRate: 1,
    async play() { this.paused = false },
    pause() { this.paused = true },
  }
  const sync = time => syncProjector(video, time, assert.fail)
  assert.equal(sync(82), false)
  assert(video.paused)
  video.readyState = 3
  assert.equal(sync(82), false)
  assert.equal(video.currentTime, 82)
  assert(!video.paused)
  video.seeking = true
  assert.equal(sync(82.5), false)
  assert.equal(video.currentTime, 82)
  video.seeking = false
  assert(sync(82.08))
  assert.equal(video.currentTime, 82)
  assert(video.playbackRate > 1)
  assert(sync(81.91))
  assert(video.playbackRate < 1)
  assert(sync(82.01))
  assert.equal(video.playbackRate, 1)
  assert.equal(sync(undefined), false)
  assert(video.paused)
  sync(0)
  assert.equal(video.currentTime, 0)
  assert(!video.paused)
  sync(181.09)
  assert(video.currentTime < video.duration)
})

test('all DMX scenes steer the laser fans toward the wings during the movie', () => {
  const show = createShow(), to = new Vector3()
  show.projecting = true
  for (const scene of SCENES) {
    for (let beat = 0; beat < 64; beat += .5) {
      cueShow(show, { ...DEFAULT_MIX, scene }, beat, .8, 1, false)
      PROJECTORS.forEach(([x], bank) => {
        for (const fan of [-1, -.5, 0, .5, 1]) {
          aimLaser(to, show, 0, bank, fan)
          assert((to.x - FLOOR_X) * Math.sign(x) > 9)
        }
      })
    }
  }
})
