import { PARTY_TRACKS, partyPosition, type PartyTrack } from './party-dance'
import * as THREE from 'three'
import { caveAirWeight } from './cave-atmosphere'
import { PARTY_FRONT_Z, type PartyPoint } from './cave-party-room'
import type { TerrainLevelDocument } from './terrain/level-document'

type Volume = { masterVolume: number; musicVolume: number; muteAll: boolean }
const clamp = (value: number) => Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0, 1) : 0

export function partyMusicGain(level: TerrainLevelDocument, player: PartyPoint | undefined, settings: Volume) {
  if (!player || settings.muteAll || player.z >= PARTY_FRONT_Z + 16) return 0
  const distance = THREE.MathUtils.smoothstep(PARTY_FRONT_Z + 16 - player.z, 0, 16)
  return .46 * clamp(settings.masterVolume) * clamp(settings.musicVolume) * distance * caveAirWeight(level, player)
}

export function partyMusicOffset(startedAt: number, now: number, duration: number) {
  return Math.max(0, now - startedAt) / 1000 % duration
}

/** Share the game's audio context and load the loop only when someone can hear it. */
export function createPartyMusic(urls: Record<PartyTrack, string>) {
  let settings: Volume = { masterVolume: 1, musicVolume: .7, muteAll: false }
  try {
    settings = { ...settings, ...window.__soundManager?.getSettings(), ...JSON.parse(localStorage.getItem('audioSettings') || '{}') }
  } catch { /* Storage may be disabled. */ }
  let context: AudioContext | undefined
  const tracks = PARTY_TRACKS.map(({ id }) => ({ url: urls[id], buffer: undefined as AudioBuffer | undefined, loading: false, retryAt: 0 }))
  let playing: { source: AudioBufferSourceNode; gain: GainNode; startedAt: number; volume: number; origin: number; track: number } | undefined
  const abort = new AbortController()
  const unlock = () => {
    try {
      context ??= THREE.AudioContext.getContext()
      if (context.state === 'suspended') void context.resume().catch(() => {})
    } catch { /* Allow the lights to work without audio support. */ }
  }
  const load = async (ctx: AudioContext, track: typeof tracks[number]) => {
    if (track.loading || track.buffer || performance.now() < track.retryAt) return
    track.loading = true
    try {
      const response = await fetch(track.url, { signal: abort.signal })
      if (!response.ok) throw new Error('Party music unavailable')
      track.buffer = await ctx.decodeAudioData(await response.arrayBuffer())
    } catch {
      track.retryAt = performance.now() + 15000
    } finally {
      track.loading = false
    }
  }
  const stop = (): undefined => {
    if (!playing) return
    const { gain, source } = playing
    playing = undefined
    const now = gain.context.currentTime
    gain.gain.setTargetAtTime(0, now, .035)
    source.stop(now + .18)
  }
  const changed = (event: Event) => {
    settings = { ...settings, ...(event as CustomEvent<Partial<Volume>>).detail }
    if (settings.muteAll || !settings.masterVolume || !settings.musicVolume) stop()
  }
  const visibility = () => { if (document.hidden) stop() }
  const gestures = ['pointerdown', 'keydown', 'touchend']
  for (const event of gestures) window.addEventListener(event, unlock)
  if (navigator.userActivation?.hasBeenActive) unlock()
  window.addEventListener('audioSettingsChanged', changed)
  document.addEventListener('visibilitychange', visibility)
  return {
    update(level: TerrainLevelDocument, player: PartyPoint | undefined, startedAt: number | undefined) {
      if (!startedAt || document.hidden || !context || context.state !== 'running') return stop()
      const volume = partyMusicGain(level, player, settings)
      if (!volume) return stop()
      // Resolve the song from the shared party epoch, including on unmute and late join.
      const { index, ms, offset, remaining } = partyPosition(Date.now() - startedAt)
      const track = tracks[index]
      const next = tracks[(index + 1) % tracks.length]
      if (remaining < 20000) void load(context, next)
      if (playing?.startedAt !== startedAt || playing.track !== index) {
        stop()
        if (!track.buffer) { void load(context, track); return }
        // Keep at most the current song and its successor decoded.
        for (const other of tracks) {
          if (other !== track && other !== next) other.buffer = undefined
        }
        const gain = context.createGain(), source = context.createBufferSource()
        gain.gain.value = 0
        source.buffer = track.buffer
        source.connect(gain).connect(context.destination)
        source.onended = () => { source.disconnect(); gain.disconnect() }
        const when = context.currentTime
        source.start(when, offset / 1000, remaining / 1000)
        playing = { source, gain, startedAt, volume: 0, origin: when - ms / 1000, track: index }
      }
      if (playing.volume !== volume) {
        playing.gain.gain.setTargetAtTime(volume, context.currentTime, .09)
        playing.volume = volume
      }
      // Follow the audible playhead within the full playlist.
      const audible = context.getOutputTimestamp?.().contextTime || context.currentTime
      return Math.max(0, audible - playing.origin)
    },
    dispose() {
      stop()
      abort.abort()
      for (const event of gestures) window.removeEventListener(event, unlock)
      window.removeEventListener('audioSettingsChanged', changed)
      document.removeEventListener('visibilitychange', visibility)
    },
  }
}
