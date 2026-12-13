import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { snareChime } from './snare-chimes'
import { POP_MS } from './ribbon-snare'
import type { Grouch } from './mountain-grouch'
import { useCaveAtmosphere } from './CaveAtmosphere'

function star() {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .45 : 1
    if (!i) shape.moveTo(0, 1)
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  shape.closePath()
  return shape
}

// A floating Christmas star reels in the bow on Crank's boots.
export function SnareMagic({ grouch, puppet }: { grouch: Grouch; puppet: RefObject<THREE.Group> }) {
  const root = useRef<THREE.Group>(null), ribbon = useRef<THREE.Group>(null)
  const bow = useRef<THREE.Group>(null), halo = useRef<THREE.Group>(null)
  const flash = useRef<THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>>(null)
  const lastSound = useRef(0)
  const shape = useMemo(star, [])
  const atmosphere = useCaveAtmosphere()
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const axis = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    if (!root.current || !ribbon.current || !flash.current || !bow.current || !halo.current || !puppet.current) return
    const hit = grouch.raid?.defeat
    const age = hit?.snared ? Date.now() - hit.at : Infinity
    root.current.visible = age >= 0 && age < POP_MS + 500
    if (!root.current.visible) return
    if (hit) {
      const popping = age >= POP_MS
      const cueTime = hit.at + (popping ? POP_MS : 0)
      if (cueTime !== lastSound.current && Date.now() - cueTime < 350) {
        lastSound.current = cueTime
        const player = window.__localPlayerPosition
        const center = root.current.parent?.position
        if (player && center && player.distanceTo(center) < 32) snareChime(popping ? 'pop' : 'spring')
      }
    }
    const reduced = atmosphere?.reducedMotion
    const body = puppet.current
    const lift = THREE.MathUtils.smoothstep(age, 0, 620)
    const pop = THREE.MathUtils.smoothstep(age, POP_MS, POP_MS + 500)
    const scale = 1 - THREE.MathUtils.smoothstep(age, POP_MS, POP_MS + 240)
    bow.current.visible = ribbon.current.visible = age < POP_MS + 240
    bow.current.position.set(0, .17 * body.scale.y, .02).applyQuaternion(body.quaternion).add(body.position)
    bow.current.scale.setScalar(scale)
    axis.set(0, 5.6, 0).sub(bow.current.position)
    ribbon.current.position.copy(bow.current.position)
    ribbon.current.scale.set(scale, axis.length(), scale)
    ribbon.current.quaternion.setFromUnitVectors(up, axis.normalize())
    halo.current.visible = lift > 0 && age < POP_MS + 240
    halo.current.scale.setScalar(lift * scale)
    halo.current.rotation.y = reduced ? 0 : age * .004
    flash.current.visible = !reduced && pop > 0
    flash.current.scale.setScalar(.1 + pop * 2.8)
    flash.current.material.opacity = 1 - pop
  })
  return <group ref={root} name="snare-magic" visible={false}>
    <group ref={ribbon}>
      <mesh position={[0, .5, 0]}>
        <cylinderGeometry args={[.046, .046, 1, 10]} />
        <meshBasicMaterial color="#ff205b" toneMapped={false} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[0, (i + .5) / 9, 0]}>
        <cylinderGeometry args={[.049, .049, .044, 10]} />
        <meshBasicMaterial color="#fff0ae" toneMapped={false} />
      </mesh>)}
    </group>
    <group ref={bow}>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.65, 1, 1]}>
        <torusGeometry args={[.2, .056, 8, 24]} /><meshBasicMaterial color="#ff2658" toneMapped={false} />
      </mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * .22, .03, .21]} rotation={[0, 0, s * .44]} scale={[1.4, .85, 1]}>
        <torusGeometry args={[.15, .066, 8, 20]} /><meshBasicMaterial color="#ff377c" toneMapped={false} />
      </mesh>)}
      <mesh position={[0, 0, .25]}><icosahedronGeometry args={[.13, 1]} /><meshBasicMaterial color="#ffe885" toneMapped={false} /></mesh>
    </group>
    <group ref={halo} position={[0, 5.6, 0]}>
      <mesh scale={.52}><extrudeGeometry args={[shape, { depth: .17, bevelSegments: 1, bevelSize: .05, bevelThickness: .06 }]} />
        <meshBasicMaterial color="#ffcf36" toneMapped={false} /></mesh>
      {['#ff70ad', '#fff590', '#6affe3'].map((color, i) => {
        const a = i * 2 * Math.PI / 3
        return <mesh key={color} position={[Math.cos(a) * .89, -3.54 + .14 * i, Math.sin(a) * .89]}
          rotation={[0, -a, .36]} scale={.2}>
          <shapeGeometry args={[shape]} /><meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      })}
    </group>
    <mesh ref={flash} position={[0, 2.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[1, .045, 6, 40]} /><meshBasicMaterial transparent depthWrite={false} color="#fff5a9" toneMapped={false} />
    </mesh>
  </group>
}
