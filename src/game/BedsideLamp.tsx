import { useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getActiveGamepad } from '../common/hooks/use-gamepad'
import { CaveFixtureLight } from './CaveAtmosphere'
import { createPartySwitchLatch } from './cave-party-state'
import { useCaveSwitchPeer } from './use-cave-switch-peer'
import { BEDS, canUseBedsideLamp, type BedOwner } from './bedside-lamps'

export function BedsideLamp({ owner, floor }: { owner: BedOwner; floor: number }) {
  const bed = BEDS[owner], pink = owner === 'everly'
  const [on, setOn] = useState(true)
  const [near, setNear] = useState(false)
  const peer = useCaveSwitchPeer(pink ? 'everly_lamp' : 'daddy_lamp', setOn)
  const latch = useMemo(createPartySwitchLatch, [])
  const anchor = useRef<THREE.Group>(null)

  useFrame(({ camera }) => {
    if (anchor.current) {
      anchor.current.position.copy(camera.position)
      anchor.current.position.x -= bed.x
      anchor.current.position.y -= floor
      anchor.current.position.z -= bed.z
      anchor.current.quaternion.copy(camera.quaternion)
      anchor.current.translateZ(-1)
    }
    const inReach = canUseBedsideLamp(owner, floor, window.__localPlayerPosition)
    const down = !!window.__localPlayerInteract || !!getActiveGamepad()?.buttons[2]?.pressed
    if (latch(down, inReach, document.visibilityState === 'visible')) peer.set(!peer.state.on)
    if (inReach !== near) setNear(inReach)
  })

  const shade = pink ? '#f797b9' : '#176060'
  const glow = pink ? '#ffbe8b' : '#ffc469'
  const top = pink ? .184 : .27
  return <>
    <group name={owner + '-lamp'} position={[bed.lampX, bed.shadeY, bed.lampZ]}>
      <mesh name={owner + '-lampshade'}>
        <cylinderGeometry args={[top, .32, .37, 24]} />
        <meshStandardMaterial color={shade} roughness={.92} emissive={glow} emissiveIntensity={on ? .65 : 0} />
      </mesh>
      {[-1, 1].map(side => <mesh key={side} position={[0, side * .182, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[side === 1 ? top : .32, .017, 6, 24]} />
        <meshStandardMaterial color="#edb65f" metalness={.28} roughness={.48} />
      </mesh>)}
      <mesh position={[0, -.188, 0]}>
        <cylinderGeometry args={[.308, .308, .01, 24]} />
        <meshStandardMaterial color="#edceb1" emissive="#ffde9c" emissiveIntensity={on ? 1.5 : 0} />
      </mesh>
      <group position={[pink ? .16 : -.16, -.18, .156]}>
        <mesh position={[0, -.073, 0]}>
          <cylinderGeometry args={[.007, .007, .146, 6]} />
          <meshStandardMaterial color="#ffcf76" />
        </mesh>
        <mesh position={[0, -.16, 0]} scale={[1, 1.35, 1]}>
          <octahedronGeometry args={[.045]} />
          <meshStandardMaterial color="#ffc347" emissive="#ffb32e" emissiveIntensity={near ? .85 : 0} />
        </mesh>
      </group>
    </group>
    <CaveFixtureLight name={owner + '-lamp-light'} position={[bed.lampX, bed.shadeY - .21, bed.lampZ]}
      color="#ffd5af" intensity={on ? 9 : 0} distance={10} decay={1.5} />
    <CaveFixtureLight position={[0, 2.8, .2]} color={pink ? '#ffe6dc' : '#ddeee5'} intensity={on ? 11 : 1.2} distance={9} decay={1.5} />
    {near && <group ref={anchor}>
      <Html fullscreen calculatePosition={(_object, _camera, size) => [size.width / 2, size.height / 2]}
        zIndexRange={[10, 10]} style={{ pointerEvents: 'none' }}>
        <div role="status" style={{ position: 'absolute', bottom: 120, left: '50%', transform: 'translateX(-50%)',
          background: pink ? '#482137ef' : '#102e37ef', color: '#fff5df', border: '1px solid #f6cf80', borderRadius: 14,
          padding: '10px 14px', font: 'bold 14px system-ui', whiteSpace: 'nowrap' }}>
          {pink ? 'Everly’s' : 'Daddy’s'} lamp · Turn {on ? 'off' : 'on'} · F / X (□) / Use
        </div>
      </Html>
    </group>}
  </>
}
