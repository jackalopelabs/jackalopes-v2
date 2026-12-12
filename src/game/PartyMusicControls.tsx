import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { SkipBack, SkipForward } from 'lucide-react'
import { getActiveGamepad } from '../common/hooks/use-gamepad'
import { caveAirWeight } from './cave-atmosphere'
import { PARTY_FRONT_Z } from './cave-party-room'
import type { createCavePartyPeer } from './cave-party-state'
import type { TerrainLevelDocument } from './terrain/level-document'
import { PARTY_TRACKS, partyPosition } from './party-dance'
import { createTrackButton } from './party-music-input'
import './PartyMusicControls.css'

type Props = {
  level: TerrainLevelDocument
  peer: ReturnType<typeof createCavePartyPeer>
  localStart?: number
}

function inRoom(level: TerrainLevelDocument) {
  const p = window.__localPlayerPosition
  return !!p && p.z < PARTY_FRONT_Z + 6 && caveAirWeight(level, p) > 0
}

function canControl() {
  return !document.hidden && !document.querySelector('[aria-modal="true"]') &&
    !document.activeElement?.closest('input, textarea, select, [contenteditable="true"]')
}

export function PartyMusicControls({ level, peer, localStart }: Props) {
  const [index, setIndex] = useState(-1)
  const [controller, setController] = useState(false)
  const progress = useRef<HTMLDivElement>(null)
  const bumper = useMemo(createTrackButton, [])
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.repeat || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
      const direction = event.code === 'BracketLeft' || event.key === '[' ? -1 :
        event.code === 'BracketRight' || event.key === ']' ? 1 : 0
      if (!direction || !peer.state.on || !inRoom(level) || !canControl()) return
      event.preventDefault()
      peer.skip(direction)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [level, peer])

  useFrame(() => {
    const start = peer.state.startedAt ?? localStart
    const active = peer.state.on && start !== undefined && inRoom(level)
    const pad = getActiveGamepad()
    const connected = !!pad && (pad.index >= 0 || !!pad.buttons[5]?.pressed || controller)
    const down = !!pad?.buttons[5]?.pressed
    const skip = bumper(down, active && !!pad && !document.hidden && document.hasFocus(), performance.now())
    if (skip && canControl()) peer.skip(skip)
    if (!active) {
      if (index !== -1) setIndex(-1)
      return
    }
    if (connected !== controller) setController(connected)
    const pos = partyPosition(Date.now() - (peer.state.startedAt ?? start))
    if (pos.index !== index) setIndex(pos.index)
    if (progress.current) progress.current.style.transform = 'scaleX(' + pos.offset / (pos.track.end - pos.track.start) + ')'
  })

  if (index < 0) return null
  const track = PARTY_TRACKS[index]
  return <Html fullscreen calculatePosition={(_object, _camera, size) => [size.width / 2, size.height / 2]}
    zIndexRange={[12, 12]} style={{ pointerEvents: 'none' }}>
    <div className="party-player" role="group" aria-label="Party music">
      {([-1, 1] as const).map(direction => {
        const back = direction === -1
        const label = back ? 'Previous song' : 'Next song'
        const shortcut = back ? '[' : ']'
        const Icon = back ? SkipBack : SkipForward
        return <button key={direction} type="button" aria-label={label} aria-keyshortcuts={shortcut}
          title={label + ' (' + shortcut + ')'} onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.preventDefault()}
          onClick={e => {
            e.stopPropagation()
            if (inRoom(level) && canControl()) peer.skip(direction)
          }}>
          <Icon size={18} fill="currentColor" aria-hidden="true" />
          <span className={controller ? 'party-player__pad' : undefined}>
            {controller ? (back ? 'Hold RB' : 'Tap RB') : (back ? '[ Prev' : 'Next ]')}
          </span>
        </button>
      })}
      <div className="party-player__song" aria-live="polite" aria-atomic="true">
        <span>{index + 1} / {PARTY_TRACKS.length} · {track.artist}</span>
        <strong>{track.title}</strong>
        <div className="party-player__bar"><div ref={progress} /></div>
      </div>
    </div>
  </Html>
}
