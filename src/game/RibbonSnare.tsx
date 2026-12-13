import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getActiveGamepad } from '../common/hooks/use-gamepad'
import { lifeguardMotion as player } from './cave-lifeguard'
import type { createCavePartyPeer } from './cave-party-state'
import { snareChime } from './snare-chimes'
import { snareWreath } from './snare-wreath'
import { createSnareHold, snareSpot } from './ribbon-snare'
import type { TerrainLevelDocument } from './terrain/level-document'
import { useCaveAtmosphere } from './CaveAtmosphere'
import './RibbonSnare.css'

type Props = { level: TerrainLevelDocument; peer: ReturnType<typeof createCavePartyPeer> }
export function RibbonSnare({ level, peer }: Props) {
  const ring = useRef<THREE.Mesh>(null), hint = useRef<THREE.Group>(null)
  const bar = useRef<HTMLDivElement>(null)
  const key = useRef(false), touch = useRef(false)
  const [label, setLabel] = useState('')
  const hold = useMemo(createSnareHold, [])
  const geometry = useMemo(snareWreath, [])
  const atmosphere = useCaveAtmosphere()
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (e.code === 'KeyV' && !(e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true]')) && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !e.defaultPrevented)
        key.current = true
    }
    function up(e: KeyboardEvent) { if (e.code === 'KeyV') key.current = false }
    function reset() { key.current = touch.current = false; hold(false, undefined, 0) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [hold])
  useFrame(({ camera }) => {
    if (!ring.current || !hint.current) return
    const now = performance.now()
    const pad = getActiveGamepad()
    const pressed = key.current || touch.current || !!pad?.buttons[6]?.pressed
    const available = player.enabled && now - player.at < 250 && !document.hidden && document.hasFocus() &&
      !player.swimming && !player.riding && !document.activeElement?.closest('input,textarea,select,[contenteditable=true]') &&
      !document.querySelector('[aria-modal=true]')
    if (!available) touch.current = false
    const down = available && pressed
    const spot = down ? snareSpot(level, player) : undefined
    const progress = hold(down, spot, now)
    if (progress === 1 && spot) {
      peer.placeSnare(spot)
      snareChime('ready')
    }
    const snare = peer.snare
    const preview = progress > 0 && progress < 1
    const point = preview ? spot : snare
    const reduced = atmosphere?.reducedMotion
    ring.current.visible = !!point
    if (point) {
      ring.current.position.set(point.x, point.y + .105, point.z)
      ring.current.scale.setScalar(preview ? .25 + .75 * progress : 1)
      ring.current.rotation.y = reduced ? 0 : .15 * Math.sin(now / 580)
    }
    hint.current.position.copy(camera.position)
    hint.current.quaternion.copy(camera.quaternion)
    hint.current.translateZ(-1)
    const inRoom = player.z < -163 && player.y < -5
    const show = available && (inRoom || down || pad?.index === -1 || (snare && Date.now() - snare.at < 2200))
    const next = !show ? '' : down && !spot ? 'Stand on dry ground' : preview ? 'Hold still…' :
      snare ? 'Snare set! · Hold to move' : 'Hold to set snare'
    if (next !== label) setLabel(next)
    if (bar.current) bar.current.style.transform = 'scaleX(' + (preview ? progress : snare ? 1 : 0) + ')'
  }, -4)
  return <>
    <mesh ref={ring} name="ribbon-snare" geometry={geometry} visible={false} raycast={() => {}}>
      <meshBasicMaterial vertexColors toneMapped={false} />
    </mesh>
    <group ref={hint}>{label && <Html fullscreen calculatePosition={(_, _camera, size) => [size.width / 2, size.height / 2]}
      zIndexRange={[13, 12]} style={{ pointerEvents: 'none' }}>
      <button className="ribbon-snare" type="button" data-touch-controls aria-keyshortcuts="V"
        onPointerDown={e => {
          if (e.button !== 0) return
          e.preventDefault(); e.stopPropagation()
          e.currentTarget.setPointerCapture(e.pointerId)
          touch.current = true
        }}
        onPointerUp={() => { touch.current = false }} onPointerCancel={() => { touch.current = false }}
        onLostPointerCapture={() => { touch.current = false }} onContextMenu={e => e.preventDefault()}>
        <span>🎀</span><strong>{label}</strong><small>V · LT / L2</small><div ref={bar} />
      </button>
    </Html>}</group>
  </>
}
