import { AudioContext as GameAudio } from 'three'

// Short glissandos use the same audio output and volume preferences as the room.
const notes = {
  ready: [[0, 660, 660, .16], [.09, 990, 990, .26]],
  spring: [[0, 155, 1220, .46], [.18, 300, 1600, .4]],
  pop: [[0, 440, 65, .17], [.04, 784, 784, .24], [.11, 988, 988, .25], [.18, 1175, 1175, .32]],
}

export function snareChime(cue: keyof typeof notes) {
  if (document.hidden || !navigator.userActivation?.hasBeenActive) return
  try {
    const settings = { masterVolume: 1, sfxVolume: 1, muteAll: false,
      ...window.__soundManager?.getSettings(), ...JSON.parse(localStorage.getItem('audioSettings') || '{}') }
    if (settings.muteAll) return
    const ctx = GameAudio.getContext()
    if (ctx.state !== 'running') return
    const volume = .11 * Math.min(1, settings.masterVolume * settings.sfxVolume)
    if (!(volume > 0)) return
    for (const [delay, from, to, duration] of notes[cue]) {
      const start = ctx.currentTime + delay, end = start + duration
      const tone = ctx.createOscillator(), gain = ctx.createGain()
      tone.frequency.setValueAtTime(from, start)
      tone.frequency.exponentialRampToValueAtTime(to, end)
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(volume, start + .015)
      gain.gain.exponentialRampToValueAtTime(.0001, end)
      tone.connect(gain).connect(ctx.destination)
      tone.onended = () => { tone.disconnect(); gain.disconnect() }
      tone.start(start); tone.stop(end)
    }
  } catch { /* Muted and storage-restricted clients still see the animation. */ }
}
