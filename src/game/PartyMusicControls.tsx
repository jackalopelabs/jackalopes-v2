import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { SkipBack, SkipForward, SlidersHorizontal, RotateCcw, X, Orbit, Waves, Sun, Rainbow, AudioLines } from 'lucide-react'
import { getActiveGamepad } from '../common/hooks/use-gamepad'
import { caveAirWeight } from './cave-atmosphere'
import { PARTY_FRONT_Z } from './cave-party-room'
import type { createCavePartyPeer } from './cave-party-state'
import type { TerrainLevelDocument } from './terrain/level-document'
import { PARTY_TRACKS, partyPosition } from './party-dance'
import { createTrackButton } from './party-music-input'
import { SCENES, DEFAULT_MIX, CHANNELS, activeLook, type Mix } from './party-dmx'
import { useCaveAtmosphere } from './CaveAtmosphere'
import './PartyMusicControls.css'

const icons = [AudioLines, Rainbow, Orbit, Waves, Sun]
const pads = ['#97ffe4', '#54eaff', '#e4a0ff', '#64ffa5', '#ffd86e']
const channelColors = ['#e0d6ff', '#4aeeff', '#ff83cf', '#ffcc64']
function cycleScene(peer: Props['peer']) {
  peer.mix({ scene: SCENES[(SCENES.indexOf(peer.desk.scene) + 1) % SCENES.length] })
}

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
    !document.activeElement?.closest('input:not([type="range"].dmx-fader), textarea, select, [contenteditable="true"]')
}

export function PartyMusicControls({ level, peer, localStart }: Props) {
  const [index, setIndex] = useState(-1)
  const [controller, setController] = useState(false)
  const [open, setOpen] = useState(false)
  const [desk, setDesk] = useState(peer.desk)
  const [look, setLook] = useState(activeLook(desk.scene, 0))
  const atmosphere = useCaveAtmosphere()
  const stick = useRef(false)
  const pending = useRef<Partial<Mix> | null>(null)
  const lastSend = useRef(0)
  const progress = useRef<HTMLDivElement>(null)
  const bumper = useMemo(createTrackButton, [])
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.repeat || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
      const direction = event.code === 'BracketLeft' || event.key === '[' ? -1 :
        event.code === 'BracketRight' || event.key === ']' ? 1 : 0
      if (!peer.state.on || !inRoom(level) || !canControl()) return
      if (event.code === 'KeyL' || (open && event.key === 'Escape')) {
        if (document.pointerLockElement) document.exitPointerLock()
        setOpen(!open)
      } else if (event.code === 'KeyK') cycleScene(peer)
      else if (direction) peer.skip(direction)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [level, peer, open])

  useFrame(() => {
    const start = peer.state.startedAt ?? localStart
    const active = peer.state.on && start !== undefined && inRoom(level)
    const pad = getActiveGamepad()
    const connected = !!pad && (pad.index >= 0 || !!pad.buttons[5]?.pressed || controller)
    const down = !!pad?.buttons[5]?.pressed
    const skip = bumper(down, active && !!pad && !document.hidden && document.hasFocus(), performance.now())
    if (skip && canControl()) peer.skip(skip)
    const r3 = !!pad?.buttons[11]?.pressed
    if (r3 && !stick.current && active && document.hasFocus() && canControl()) cycleScene(peer)
    stick.current = r3
    if (!active) {
      pending.current = null
      if (open) setOpen(false)
      if (index !== -1) setIndex(-1)
      return
    }
    if (pending.current && performance.now() - lastSend.current >= 70) {
      peer.mix(pending.current)
      lastSend.current = performance.now()
      pending.current = null
    }
    if (!pending.current && peer.desk !== desk) setDesk(peer.desk)
    const cue = activeLook(peer.desk.scene, atmosphere?.reducedMotion ? 0 : atmosphere?.dance.beat ?? 0)
    if (look !== cue) setLook(cue)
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
      <button className="dmx-toggle" type="button" aria-label="DMX lights" title="DMX lights (L)" aria-expanded={open}
        aria-keyshortcuts="L" onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.preventDefault()}
        onClick={e => { e.stopPropagation(); setOpen(!open) }}>
        <SlidersHorizontal size={18} /><span>{controller ? 'R3' : 'DMX · L'}</span>
      </button>
    </div>
    {open && <section className="dmx-panel" aria-label="DMX lighting controller" data-touch-controls
      onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
      <header><SlidersHorizontal size={17} /> DMX <span className="dmx-live">{look}</span>
        <button type="button" aria-label="Reset lights" title="Reset lights" onClick={() => { pending.current = null; peer.mix(DEFAULT_MIX) }}><RotateCcw size={16} /></button>
        <button type="button" aria-label="Close lighting controller" onClick={() => setOpen(false)}><X size={18} /></button>
      </header>
      <div className="dmx-scenes">{SCENES.map((scene, i) => {
        const Icon = icons[i]
        return <button type="button" key={scene} aria-pressed={desk.scene === scene}
          style={{ '--pad': pads[i] } as CSSProperties} onClick={() => peer.mix({ scene })}>
          <Icon size={19} />{scene}
        </button>
      })}</div>
      {CHANNELS.map((key, i) =>
        <label key={key} style={{ '--pad': channelColors[i], '--level': (desk[key] / 2.55) + '%' } as CSSProperties}>
          <small>0{i + 1}</small>{key}
          <input className="dmx-fader" type="range" aria-label={key} min="0" max="255" value={desk[key]}
            onChange={e => {
              pending.current = { ...pending.current, [key]: e.target.valueAsNumber }
              setDesk({ ...peer.desk, ...pending.current })
            }} />
          <b>{String(desk[key]).padStart(3, '0')}</b>
        </label>)}
      <footer>Shared lights <span>{controller ? 'R3' : 'K'} · Next scene</span></footer>
    </section>}
  </Html>
}
