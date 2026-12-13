import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { getActiveGamepad } from '../common/hooks/use-gamepad'
import { BAIT_STAND, HATCH, overHatch } from './bait-trap'
import { baitTrapModel } from './bait-trap-model'
import { caveFloorAt } from './adventure-caves'
import { lifeguardMotion as player } from './cave-lifeguard'
import { createPartySwitchLatch, type createCavePartyPeer } from './cave-party-state'
import { snareChime } from './snare-chimes'
import { useCaveAtmosphere } from './CaveAtmosphere'
import type { TerrainLevelDocument } from './terrain/level-document'

type Props = { level: TerrainLevelDocument; peer: ReturnType<typeof createCavePartyPeer> }
const { x, z, depth, half } = HATCH

export function BaitTrap({ level, peer }: Props) {
  const rim = caveFloorAt(level, BAIT_STAND.x, BAIT_STAND.z)!
  const model = useMemo(baitTrapModel, [])
  const latch = useMemo(createPartySwitchLatch, [])
  const atmosphere = useCaveAtmosphere()
  const lid = useRef<RapierRigidBody>(null)
  const doors = useRef<THREE.Mesh[]>([])
  const gift = useRef<THREE.Group>(null), hint = useRef<THREE.Group>(null)
  const trail = useRef<THREE.Mesh>(null)
  const carrying = useRef(false), lastHit = useRef(0)
  const [label, setLabel] = useState('')
  useEffect(() => () => Object.values(model).forEach(g => g.dispose()), [model])

  useFrame(({ camera }, dt) => {
    if (!gift.current || !hint.current || !trail.current || !lid.current) return
    const now = Date.now()
    const live = player.enabled && performance.now() - player.at < 300 && !player.swimming && !player.riding
    const near = live && Math.abs(player.y - rim - 1) < 3.2 && Math.hypot(player.x - x, player.z - z) < 12
    const onDoor = overHatch(player.x, player.z, .48)
    const below = overHatch(player.x, player.z, -.45) && player.y < rim + 1.84 && player.y > rim - depth
    const byBox = Math.hypot(player.x - BAIT_STAND.x, player.z - BAIT_STAND.z) < 2.35
    const down = !!window.__localPlayerInteract || !!getActiveGamepad()?.buttons[2]?.pressed
    const pressed = latch(down, near && !below, !document.hidden && !document.querySelector('[aria-modal=true]'))
    const raid = peer.state.raid
    const hit = raid?.defeat
    const caught = !!hit?.trapped && now - hit.at < 3200
    const baitAt = raid?.baitAt
    const armed = !!baitAt && !hit
    // Pickup is local so a disconnected bunny can never take the only gift.
    // Placing it commits one shared trap and clears both players' hands.
    if (!player.enabled || armed || caught || Math.hypot(player.x - x, player.z - z) > 16) carrying.current = false
    if (pressed && !armed && !caught) {
      if (carrying.current && onDoor) {
        carrying.current = false
        peer.baitTrap()
        snareChime('spring')
      } else if (!carrying.current && byBox) {
        carrying.current = true
        snareChime('ready')
      }
    }
    if (caught && lastHit.current !== hit.at) {
      lastHit.current = hit.at
      if (near) snareChime('pop')
    }

    // A late snapshot or reset must never put a solid lid above a local bunny.
    const open = armed || caught || below
    if (lid.current.isEnabled() === open) lid.current.setEnabled(!open)
    const reduced = atmosphere?.reducedMotion
    for (const door of doors.current) {
      const target = open ? Math.PI / 2 : 0
      door.rotation.x = reduced ? target : THREE.MathUtils.damp(door.rotation.x, target, 11, dt)
    }
    const bob = reduced ? 0 : Math.sin(now * .003) * .085
    const box = gift.current
    box.visible = !caught || now - hit.at < 970
    box.rotation.y = reduced ? 0 : now * .001
    box.scale.setScalar(carrying.current ? .73 : 1)
    if (baitAt && (armed || caught)) {
      const drop = THREE.MathUtils.smoothstep(now - baitAt, 0, 840)
      box.position.set(x + .85, rim + 1.6 - drop * (depth + 1.34) + bob, z + .54)
    } else if (carrying.current) {
      box.position.set(player.x, player.y + 1.28 + bob, player.z)
    } else box.position.set(BAIT_STAND.x, rim + .94 + bob, BAIT_STAND.z)
    trail.current.visible = !armed && !caught
    hint.current.position.copy(camera.position)
    hint.current.quaternion.copy(camera.quaternion)
    hint.current.translateZ(-1)
    const key = ' · F / X / □ / Use'
    const next = !near || (below && player.y >= rim) ? '' : below ? '🐰 Spring out' + key :
      armed || caught ? '' : carrying.current ? onDoor ? '🎁 Drop bait!' + key : '🐾 Follow the paws onto the trapdoor' :
      byBox ? '🎁 Pick up bait' + key : onDoor ? '🎁 Grab the red present first' : ''
    if (next !== label) setLabel(next)
  }, -4)

  return <>
    <RigidBody ref={lid} type="fixed" colliders={false} position={[x, rim, z]} name="trapdoor-lid">
      <CuboidCollider args={[half, .08, half]} position={[0, -.08, 0]} />
    </RigidBody>
    <group position={[x, rim, z]} name="bait-trapdoor">
      <mesh geometry={model.frame}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <mesh ref={trail} geometry={model.trail}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      {[-1, 1].map((side, i) => <mesh key={side} ref={el => { if (el) doors.current[i] = el }}
        position={[0, 0, half * side]} rotation={[0, i * Math.PI, 0, 'YXZ']} geometry={model.door}>
        <meshStandardMaterial vertexColors emissive="#531e18" emissiveIntensity={.45} />
      </mesh>)}
    </group>
    <group ref={gift} name="trapdoor-bait">
      <mesh geometry={model.box}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <mesh geometry={model.lid} position={[0, .9, 0]}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    </group>
    <group ref={hint}>{label && <Html fullscreen calculatePosition={(_, _camera, size) => [size.width / 2, size.height / 2]}
      zIndexRange={[14, 14]} style={{ pointerEvents: 'none' }}>
      <div role="status" style={{ position: 'absolute', left: '50%', bottom: '24%', transform: 'translateX(-50%)',
        background: '#14243af2', border: '2px solid #72ffdd', borderRadius: 22, color: '#fff3ca',
        width: 'max-content', maxWidth: '78vw', textAlign: 'center', padding: '9px 16px', font: 'bold 15px system-ui' }}>
        {label}
      </div>
    </Html>}</group>
  </>
}
