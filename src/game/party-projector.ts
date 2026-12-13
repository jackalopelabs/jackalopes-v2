import { PARTY_TRACKS, type DanceClock, type PartyTrack } from './party-dance'

export const VIDEO_TRACKS = ['takedown', 'howItsDone', 'yourIdol', 'free', 'whatItSoundsLike', 'sodaPop'] as const
export type VideoTrack = typeof VIDEO_TRACKS[number]
const upcoming = new Map<PartyTrack, VideoTrack>()
for (const id of VIDEO_TRACKS) {
  const index = PARTY_TRACKS.findIndex(track => track.id === id)
  upcoming.set(PARTY_TRACKS[(index + PARTY_TRACKS.length - 1) % PARTY_TRACKS.length].id, id)
}

export function hasVideo(track: PartyTrack | undefined): track is VideoTrack {
  return VIDEO_TRACKS.some(id => id === track)
}

// The silent videos follow the playlist MP3 timeline. Takedown's intro is
// shorter by 2.91 s and its dialogue break longer by 1.165 s than the upload.
export function projectorCue(clock: DanceClock | undefined, visible: boolean) {
  if (!visible || !clock?.track) return
  const track = hasVideo(clock.track) ? clock.track : undefined
  return { track, seconds: clock.offsetMs / 1000, preload: upcoming.get(clock.track) }
}

/** Follow audible output (or the shared clock when muted). Don't seek on every
 * animation frame: that would keep the decoder busy and the screen frozen. */
export function syncProjector(video: HTMLVideoElement, seconds: number | undefined, onBlocked: () => void) {
  if (seconds === undefined) {
    if (!video.paused) video.pause()
    return false
  }
  if (video.readyState < 1 || video.seeking || !Number.isFinite(video.duration)) return false
  const target = Math.min(seconds, Math.max(0, video.duration - 1 / 24))
  const drift = target - video.currentTime
  const jump = Math.abs(drift) > .2 || (video.paused && Math.abs(drift) > .05)
  if (jump) {
    video.currentTime = target
  }
  const rate = jump || Math.abs(drift) < .035 ? 1 : drift > 0 ? 1.04 : .96
  if (video.playbackRate !== rate) video.playbackRate = rate
  // Start even if the first seek takes longer than one frame to decode.
  if (video.paused && (jump || !video.ended)) void video.play().catch(onBlocked)
  return !jump && !video.paused && video.readyState >= 2
}
