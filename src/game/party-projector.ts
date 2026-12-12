import type { DanceClock } from './party-dance'

// The silent edit has the same timeline as the playlist MP3. Its intro is
// shorter by 2.91 s and its dialogue break longer by 1.165 s than the upload.
export function projectorTime(clock: DanceClock | undefined, visible: boolean) {
  return visible && clock?.track === 'takedown' ? clock.offsetMs / 1000 : undefined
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
