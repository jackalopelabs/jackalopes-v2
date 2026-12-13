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
const { projectorCue, syncProjector, createDanceClock, updateDanceClock, PARTY_TRACKS, PLAYLIST_MS,
  createShow, cueShow, aimLaser, FLOOR_X, DEFAULT_MIX, SCENES, PROJECTORS } =
  await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'))

test('projector uses audible Takedown time, or the shared time for muted and late players', () => {
  const clock = createDanceClock(), start = 3000
  const third = PARTY_TRACKS[2].start
  for (const elapsed of [0, third - 1, PARTY_TRACKS[4].start, PLAYLIST_MS]) {
    updateDanceClock(clock, start + elapsed, start)
    assert.equal(projectorCue(clock, true)?.track, undefined)
  }
  updateDanceClock(clock, start + PLAYLIST_MS + third + 82000, start)
  assert.deepEqual(projectorCue(clock, true), { track: 'takedown', seconds: 82, preload: 'howItsDone' })
  assert.equal(projectorCue(clock, false), undefined)
  updateDanceClock(clock, start + third + 84500, start, (third + 84320) / 1000)
  assert.equal(projectorCue(clock, true).seconds, 84.32)
  updateDanceClock(clock, start + third + 85000)
  assert.equal(projectorCue(clock, true), undefined)
})

test('How It’s Done replaces Takedown at the boundary, follows dialogue and clears for Golden', () => {
  const clock = createDanceClock(), start = 3000
  const { start: fourth, end } = PARTY_TRACKS[3]
  function cue(ms, playhead) {
    updateDanceClock(clock, start + ms, start, playhead)
    return projectorCue(clock, true)
  }
  assert.equal(cue(PARTY_TRACKS[1].start).preload, 'takedown')
  assert.equal(cue(fourth - 1).track, 'takedown')
  assert.deepEqual(cue(fourth), { track: 'howItsDone', seconds: 0, preload: undefined })
  assert.equal(cue(fourth + 82200, (fourth + 82000) / 1000).seconds, 82)
  assert.equal(clock.pulse, 0)
  assert.equal(cue(PLAYLIST_MS + fourth + 85875).seconds, 85.875)
  assert.equal(cue(end - 1).track, 'howItsDone')
  assert.equal(cue(end).track, undefined)
  assert.equal(cue(fourth).seconds, 0)
  assert.equal(cue(PARTY_TRACKS[2].start).track, 'takedown')
})

test('Your Idol preloads during Golden, plays through the choir and hands off to Free', () => {
  const clock = createDanceClock(), start = 3000
  const { start: sixth, end } = PARTY_TRACKS[5]
  const cue = (ms, playhead) => {
    updateDanceClock(clock, start + ms, start, playhead)
    return projectorCue(clock, true)
  }
  assert.equal(cue(sixth - 1).preload, 'yourIdol')
  assert.deepEqual(cue(sixth), { track: 'yourIdol', seconds: 0, preload: 'free' })
  assert.equal(cue(sixth + 12000).seconds, 12)
  assert.equal(clock.pulse, 0)
  assert.equal(cue(sixth + 14550, (sixth + 14450) / 1000).seconds, 14.45)
  assert.equal(clock.pulse, 1)
  assert.equal(cue(end - 1).track, 'yourIdol')
  assert.deepEqual(cue(end), { track: 'free', seconds: 0, preload: 'whatItSoundsLike' })
  assert.equal(cue(PLAYLIST_MS + sixth + 91783).seconds, 91.783)
})

test('Free follows the audible playhead and preloads What It Sounds Like on late entry', () => {
  const clock = createDanceClock(), start = 3000, seventh = PARTY_TRACKS[6].start
  updateDanceClock(clock, start + seventh + 44400, start, (seventh + 44190) / 1000)
  assert.equal(projectorCue(clock, true).seconds, 44.19)
  updateDanceClock(clock, start + PLAYLIST_MS + seventh + 139500, start)
  assert.deepEqual(projectorCue(clock, true), { track: 'free', seconds: 139.5, preload: 'whatItSoundsLike' })
})

test('What It Sounds Like takes over from Free and preloads Soda Pop', () => {
  const clock = createDanceClock(), start = 3000, eighth = PARTY_TRACKS[7].start
  updateDanceClock(clock, start + eighth - 1, start)
  assert.equal(projectorCue(clock, true).track, 'free')
  updateDanceClock(clock, start + eighth, start)
  assert.deepEqual(projectorCue(clock, true), { track: 'whatItSoundsLike', seconds: 0, preload: 'sodaPop' })
  updateDanceClock(clock, start + eighth + 96200, start, (eighth + 96195) / 1000)
  assert.equal(projectorCue(clock, true).seconds, 96.195)
  updateDanceClock(clock, start + PLAYLIST_MS + eighth + 134040, start)
  assert.equal(projectorCue(clock, true).seconds, 134.04)
})

test('Soda Pop syncs on transition and late entry and clears on wrap', () => {
  const clock = createDanceClock(), start = 3000, ninth = PARTY_TRACKS[8].start
  updateDanceClock(clock, start + ninth - 1, start)
  assert.equal(projectorCue(clock, true).track, 'whatItSoundsLike')
  updateDanceClock(clock, start + ninth, start)
  assert.deepEqual(projectorCue(clock, true), { track: 'sodaPop', seconds: 0, preload: undefined })
  updateDanceClock(clock, start + ninth + 71000, start, (ninth + 70765) / 1000)
  assert.equal(projectorCue(clock, true).seconds, 70.765)
  updateDanceClock(clock, start + PLAYLIST_MS + ninth + 98860, start)
  assert.equal(projectorCue(clock, true).seconds, 98.86)
  updateDanceClock(clock, start + 2 * PLAYLIST_MS - 1, start)
  assert.equal(projectorCue(clock, true).track, 'sodaPop')
  updateDanceClock(clock, start + 2 * PLAYLIST_MS, start)
  assert.equal(projectorCue(clock, true).track, undefined)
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
