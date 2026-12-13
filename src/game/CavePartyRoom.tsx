import { BaitTrap } from './BaitTrap'
import type { Grouch } from './mountain-grouch'
import type { Santa } from './sneaky-santa'
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { getActiveGamepad } from '../common/hooks/use-gamepad'
import { caveCeilingAt, caveFloorAt } from './adventure-caves'
import type { TerrainLevelDocument } from './terrain/level-document'
import { createPartySwitchLatch, stepPartyBlend } from './cave-party-state'
import { useCaveSwitchPeer, type PartyNetwork } from './use-cave-switch-peer'
import { PARTY_BALLOONS, PARTY_SWITCH, PARTY_FRONT_Z, canUsePartySwitch,
  createPartyAccentGeometry, createPartyProjectionGeometry, partyQualityBudget } from './cave-party-room'
import { createGalaxyMaterial, createPartyRGBMaterial, createPartyStarGeometry,
  createPartyStarMaterial, createPartyBalloonMaterial } from './cave-party-materials'
import { useCaveAtmosphere } from './CaveAtmosphere'
import { HotTubPartySteam } from './HotTubPartySteam'
import { PartyRig } from './PartyRig'
import { createShow, cueShow } from './party-dmx'
import { createPartyMusic } from './cave-party-music'
import { updateDanceClock } from './party-dance'
import { PartyMusicControls } from './PartyMusicControls'
import { PartyDanceFloor } from './PartyDanceFloor'
import { PartyProjector } from './PartyProjector'
import { RibbonSnare } from './RibbonSnare'
import { hasVideo } from './party-projector'
import freeTrack from '../assets/audio/free.mp3'
import whatItSoundsLikeTrack from '../assets/audio/what-it-sounds-like.mp3'
import sodaPopTrack from '../assets/audio/soda-pop.mp3'
import yourIdolTrack from '../assets/audio/your-idol.mp3'
import goldenTrack from '../assets/audio/golden.mp3'
import howItsDoneTrack from '../assets/audio/how-its-done.mp3'
import takedownTrack from '../assets/audio/takedown.mp3'
import snowTrack from '../assets/audio/let-it-snow.mp3'
import partyTrack from '../assets/audio/rockin-around-the-christmas-tree.mp3'

type PartyPeer = ReturnType<typeof useCaveSwitchPeer>
type Props = {
  grouch?: Grouch
  santa?: Santa
  level: TerrainLevelDocument
  shell: readonly THREE.BufferGeometry[]
  quality: string
  /** Optional isolated harness inputs. Production uses the OS preference and live manager. */
  reducedMotion?: boolean
  network?: PartyNetwork | false
  controllerRef?: MutableRefObject<PartyPeer | null>
}

function switchSign(on: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 512; canvas.height = 256
  const context = canvas.getContext('2d')!
  context.fillStyle = '#151b2b'; context.fillRect(0, 0, 512, 256)
  context.textAlign = 'center'; context.textBaseline = 'middle'
  context.fillStyle = '#f0e9ff'; context.font = 'bold 47px sans-serif'
  context.fillText('PARTY / SLEEP', 256, 86)
  context.fillStyle = on ? '#8ff7ee' : '#edc69c'; context.font = '38px sans-serif'
  context.fillText(on ? 'PARTY · ON' : 'SLEEP · OFF', 256, 168)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Shared wall switch drives the scoped atmosphere without changing its peer protocol. */
export function CavePartyRoom({ level, santa, grouch, shell, quality, reducedMotion: overrideMotion, network, controllerRef }: Props) {
  const atmosphere = useCaveAtmosphere()
  const floor = caveFloorAt(level, PARTY_SWITCH.x, PARTY_SWITCH.z)
  const [on, setOn] = useState(false), [near, setNear] = useState(false)
  const nearRef = useRef(false)
  const hintAnchor = useRef<THREE.Group>(null)
  const [osReduced, setOsReduced] = useState(false)
  const latch = useMemo(createPartySwitchLatch, [])
  const music = useRef<ReturnType<typeof createPartyMusic>>()
  useEffect(() => {
    const player = createPartyMusic({
      rockin: partyTrack, snow: snowTrack, takedown: takedownTrack, howItsDone: howItsDoneTrack, golden: goldenTrack,
      yourIdol: yourIdolTrack, free: freeTrack, whatItSoundsLike: whatItSoundsLikeTrack, sodaPop: sodaPopTrack,
    })
    music.current = player
    return () => { player.dispose(); music.current = undefined }
  }, [])
  // Older clients can send an ON state with no playback timestamp.
  const localStart = useMemo(() => on ? Date.now() : undefined, [on])
  const peer = useCaveSwitchPeer('cave_party', setOn, network)
  useEffect(() => {
    grouch?.bind(peer)
    return () => grouch?.bind(undefined)
  }, [grouch, peer])
  useEffect(() => {
    if (atmosphere) { atmosphere.on = on; atmosphere.low = quality === 'low'; atmosphere.reducedMotion = overrideMotion ?? osReduced }
  }, [atmosphere, on, quality, overrideMotion, osReduced])
  useEffect(() => () => { if (atmosphere) { atmosphere.on = false; atmosphere.blend = 0; atmosphere.age = atmosphere.time = 0; atmosphere.clearPartyFog() } }, [atmosphere])
  const sign = useMemo(() => switchSign(on), [on])
  useEffect(() => () => sign.dispose(), [sign])
  useEffect(() => {
    if (controllerRef) controllerRef.current = peer
    return () => { if (controllerRef?.current === peer) controllerRef.current = null }
  }, [controllerRef, peer])
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setOsReduced(preference.matches)
    update(); preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])
  useFrame(() => {
    if (grouch) peer.tickRaid(Date.now(), grouch.catchTime)
    santa?.syncParty(peer.state)
    const start = peer.state.on ? peer.state.startedAt ?? localStart : undefined
    const playhead = music.current?.update(level, window.__localPlayerPosition, start)
    if (atmosphere) updateDanceClock(atmosphere.dance, Date.now(), start, playhead)
  }, -3)
  useFrame(({ camera }) => {
    // Fullscreen hints must have an anchor in front of the camera: Html otherwise
    // hides a world-origin anchor behind the player, even with calculatePosition.
    if (hintAnchor.current) {
      hintAnchor.current.position.copy(camera.position)
      hintAnchor.current.quaternion.copy(camera.quaternion)
      hintAnchor.current.translateZ(-1)
    }
    const globals = window as unknown as { __localPlayerPosition?: THREE.Vector3; __localPlayerInteract?: boolean }
    const inRange = floor !== null && !!globals.__localPlayerPosition && canUsePartySwitch(floor, globals.__localPlayerPosition)
    const down = !!globals.__localPlayerInteract || !!getActiveGamepad()?.buttons[2]?.pressed
    if (latch(down, inRange, document.visibilityState === 'visible')) peer.set(!peer.state.on)
    if (inRange !== nearRef.current) { nearRef.current = inRange; setNear(inRange) }
  })
  if (floor === null) return null
  return <group name="cave-party-room" userData={{ holographicSkip: true, excludeHolographicVision: true }}>
    <PartyVisuals {...{ level, shell, quality, on, peer }} reducedMotion={overrideMotion ?? osReduced} />
    {grouch && <BaitTrap level={level} peer={peer} />}
    {grouch && <RibbonSnare level={level} peer={peer} />}
    <HotTubPartySteam level={level} quality={quality} />
    <group name="cave-party-wall-switch" position={[PARTY_SWITCH.x, floor, PARTY_SWITCH.z]} rotation={[0, PARTY_SWITCH.yaw, 0]}>
      <mesh position={[0, 1.74, 0]}><boxGeometry args={[1.45, 1.45, .09]} /><meshStandardMaterial color="#263044" roughness={.6} metalness={.35} /></mesh>
      <mesh name="party-sleep-label" position={[0, 2.04, .051]}>
        <planeGeometry args={[1.32, .66]} /><meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      <mesh position={[0, PARTY_SWITCH.height, .07]}><boxGeometry args={[.35, .46, .08]} /><meshStandardMaterial color="#515d70" metalness={.55} roughness={.4} /></mesh>
      <mesh name={on ? 'party-switch-on' : 'party-switch-off'} position={[0, PARTY_SWITCH.height, .14]} rotation={[on ? -.26 : .26, 0, 0]}>
        <boxGeometry args={[.23, .33, .11]} /><meshStandardMaterial color={on ? '#8ceae0' : '#e4c8a0'} emissive={on ? '#31baad' : '#9a6533'} emissiveIntensity={.35} roughness={.42} />
      </mesh>
      <mesh position={[.43, PARTY_SWITCH.height, .08]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[.055, .055, .025, 12]} /><meshBasicMaterial color={on ? '#59f5df' : '#e7af6b'} toneMapped={false} />
      </mesh>
    </group>
    <group ref={hintAnchor}>
      <PartyMusicControls level={level} peer={peer} localStart={localStart} />
      {near && <Html fullscreen calculatePosition={(_object, _camera, size) => [size.width / 2, size.height / 2]}
        zIndexRange={[10, 10]} style={{ pointerEvents: 'none' }}>
        <div role="status" data-testid="cave-party-prompt" style={{ position: 'absolute', bottom: 124, left: '50%',
          transform: 'translateX(-50%)', whiteSpace: 'nowrap', borderRadius: 12, padding: '10px 16px',
          background: '#17152beb', color: '#e5e0ff', font: '13px system-ui' }}>
          <strong>PARTY / SLEEP</strong><div>{on ? 'End dance party' : 'Dance with the critters'} · F / X (□) · Touch Use</div>
        </div>
      </Html>}
    </group>
  </group>
}

function PartyVisuals({ level, shell, quality, on, peer, reducedMotion }: Pick<Props, 'level' | 'shell' | 'quality'> & { on: boolean; peer: PartyPeer; reducedMotion: boolean }) {
  const atmosphere = useCaveAtmosphere()
  const floor = caveFloorAt(level, 0, -187)!
  const root = useRef<THREE.Group>(null), balloons = useRef<THREE.InstancedMesh>(null)
  const show = useMemo(createShow, [])
  const lights = useRef<(THREE.PointLight | null)[]>([])
  const blend = useRef(0), phase = useRef(0)
  const walls = shell[0], ceiling = shell[1]
  const geometry = useMemo(() => ({
    projection: createPartyProjectionGeometry([walls, ceiling]), accent: createPartyAccentGeometry(level),
    stars: createPartyStarGeometry(level),
  }), [walls, ceiling, level])
  const materials = useMemo(() => ({ galaxy: createGalaxyMaterial(show), rgb: createPartyRGBMaterial(show),
    stars: createPartyStarMaterial(), balloon: createPartyBalloonMaterial(),
  }), [show])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => () => {
    Object.values(geometry).forEach(part => part.dispose())
  }, [geometry])
  useEffect(() => () => { Object.values(materials).forEach(material => material.dispose()) }, [materials])
  const animatedMaterials = useMemo(() => [materials.galaxy, materials.rgb, materials.stars, materials.balloon], [materials])
  const budget = partyQualityBudget(quality)
  useFrame(({ camera, gl }, delta) => {
    blend.current = stepPartyBlend(blend.current, on, delta)
    if (!reducedMotion && on) phase.current += Math.min(delta, .1)
    const amount = blend.current, time = phase.current
    // Effects can be seen across the room, but never from another elevation/through the roof.
    const cameraFloor = caveFloorAt(level, camera.position.x, camera.position.z)
    const cameraRoof = caveCeilingAt(level, camera.position.x, camera.position.z)
    const visible = amount > 0 && camera.position.z < PARTY_FRONT_Z + 16 && cameraFloor !== null && cameraRoof !== null &&
      camera.position.y > cameraFloor && camera.position.y < cameraRoof
    if (root.current) root.current.visible = visible
    if (!visible) return
    const pulse = reducedMotion ? 0 : atmosphere?.dance.pulse ?? 0
    const beat = reducedMotion ? 0 : atmosphere?.dance.beat ?? 0
    cueShow(show, peer.desk, beat, pulse, amount, reducedMotion)
    show.projecting = hasVideo(atmosphere?.dance.track)
    materials.galaxy.uniforms.beat.value = beat
    materials.galaxy.uniforms.mirror.value = show.mirror
    materials.rgb.uniforms.beat.value = beat
    for (const material of animatedMaterials) {
      material.uniforms.time.value = time; material.uniforms.amount.value = show.master
    }
    materials.stars.uniforms.pixelRatio.value = Math.min(gl.getPixelRatio(), 2)
    geometry.stars.setDrawRange(0, Math.min(budget.stars, geometry.stars.attributes.position.count))
    if (balloons.current) {
      balloons.current.visible = !show.projecting
      balloons.current.count = budget.balloons
      for (let i = 0; i < balloons.current.count; i++) {
        const [x, y, z] = PARTY_BALLOONS[i]
        dummy.position.set(x + Math.sin(time * .19 + i) * .22, floor + y + Math.sin(time * .31 + i * 2) * .35, z)
        dummy.quaternion.identity(); dummy.scale.setScalar(.48 + i % 3 * .09); dummy.updateMatrix()
        balloons.current.setMatrixAt(i, dummy.matrix)
      }
      balloons.current.instanceMatrix.needsUpdate = true
    }
    for (let i = 0; i < lights.current.length; i++) {
      const light = lights.current[i]
      if (!light) continue
      light.visible = i < budget.lights
      light.intensity = show.spots * (i === 0 ? 64 : 40) * (.82 + .4 * pulse)
      light.color.copy(show.colors[i * 2]).lerp(show.colors[i * 2 + 1], .5 + .5 * Math.sin(beat * .4))
    }
  }, -2)
  return <group ref={root} name="cave-galaxy-party-effects" visible={false}>
    <PartyDanceFloor floor={floor} reducedMotion={reducedMotion} show={show} />
    <PartyProjector floor={floor} show={show} />
    <PartyRig {...{ floor, level, quality, show }} />
    <mesh name="party-rock-galaxy-projection" geometry={geometry.projection} material={materials.galaxy} dispose={null} raycast={() => {}} />
    <mesh name="party-rainbow-wall-strips" geometry={geometry.accent} material={materials.rgb} dispose={null} />
    <points name="party-dancing-sky-stars" geometry={geometry.stars} material={materials.stars} dispose={null} frustumCulled={false} />
    <instancedMesh ref={balloons} name="party-iridescent-bubble-balloons" args={[undefined, undefined, 5]} frustumCulled={false}>
      <sphereGeometry args={[1, 20, 12]} /><primitive object={materials.balloon} attach="material" />
    </instancedMesh>
    {[[-6.6, 3.8, -174.5, 11], [-14, 3, -179, 9], [2, 3.2, -178, 9]].map(([x, y, z, distance], i) =>
      <pointLight key={i} ref={light => { lights.current[i] = light }} position={[x, floor + y, z]} intensity={0} distance={distance} decay={1.6} />)}
  </group>
}
