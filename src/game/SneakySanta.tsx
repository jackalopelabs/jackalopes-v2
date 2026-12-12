import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { registerAdventureDestructible } from './adventure-destructibles'
import { SANTA_ID, SANTA_SPIN, santaRoute, type Santa } from './sneaky-santa'
import { santaModel } from './santa-model'
import type { TerrainLevelDocument } from './terrain/level-document'

const flakes = 28
const turn = Math.PI * 2

export function SneakySanta({ level, santa }: { level: TerrainLevelDocument; santa: Santa }) {
  const root = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null)
  const head = useRef<THREE.Mesh>(null), hat = useRef<THREE.Mesh>(null)
  const arms = useRef<THREE.Mesh[]>([]), legs = useRef<THREE.Mesh[]>([])
  const shadow = useRef<THREE.Mesh>(null), worn = useRef<THREE.Mesh>(null)
  const spray = useRef<THREE.InstancedMesh>(null)
  const model = useMemo(santaModel, [])
  const cloth = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .77 }), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const color = useMemo(() => new THREE.Color(), [])
  useEffect(() => () => {
    Object.values(model).forEach(part => part.dispose())
    cloth.dispose()
  }, [model, cloth])

  useEffect(() => {
    const point = new THREE.Vector3()
    const unregister = registerAdventureDestructible(SANTA_ID, {
      radius: .87,
      position: () => {
        if (!root.current?.visible || !santa.available(Date.now())) return null
        point.copy(root.current.position)
        point.y += 1.16
        return point
      },
      destroy: (at = Date.now()) => santa.tag(at),
    })
    window.addEventListener('jackalopesRoundReset', santa.reset)
    return () => { unregister(); window.removeEventListener('jackalopesRoundReset', santa.reset) }
  }, [santa])

  useFrame((_, dt) => {
    if (!root.current || !body.current || !head.current || !hat.current || !spray.current || !shadow.current || !worn.current) return
    const now = Date.now(), bite = santa.catchAt(now)
    const elapsed = Math.max(0, now - (bite?.at ?? santa.taggedAt)) / 1000
    const p = santaRoute(level, bite?.at ?? now)
    root.current.visible = !bite || elapsed < 5
    if (!root.current.visible) return
    root.current.position.set(p.x, p.y, p.z)
    // Ease the shortest way around each corner, independently of the startled spin.
    const yaw = root.current.rotation.y
    root.current.rotation.y += Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw)) * (1 - Math.exp(-12 * dt))
    const spin = bite ? 0 : THREE.MathUtils.smoothstep(elapsed * 1000, 0, SANTA_SPIN * .8)
    const hop = Math.sin(spin * Math.PI)
    const stride = Math.sin(p.t * (p.swimming ? 6 : 11))
    const step = p.paused ? 0 : stride
    const bob = p.swimming ? .08 * stride : .12 * Math.abs(step)
    const gulp = bite ? THREE.MathUtils.smoothstep(elapsed, 0, .38) : 0
    worn.current.visible = !bite
    shadow.current.visible = p.z <= -170
    shadow.current.scale.setScalar(1 - .37 * hop)
    const puppet = body.current
    puppet.visible = gulp < .82
    puppet.scale.setScalar(1 - gulp)
    puppet.position.y = bob + hop * 1.16 + gulp * .94
    puppet.rotation.set(p.paused ? .04 : .13, turn * 2 * spin, .075 * step + .37 * hop, 'YXZ')
    head.current.rotation.y = p.paused ? .91 * Math.sin(p.t * 4) : -.28 * Math.sin(p.t * 2.6)
    head.current.rotation.z = .1 * Math.sin(p.t * 5)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      legs.current[i].rotation.x = side * step * .87
      arms.current[i].rotation.set(-side * step * .84 - .46, 0, side * (.26 + 1.86 * hop + (p.swimming ? 1 : 0)))
    }
    const cap = hat.current
    cap.visible = !!bite
    if (bite) {
      cap.position.set(.46 * gulp, 1.06 + .85 * (1 - gulp) + 1.55 * Math.sin(Math.PI * gulp) + .06 * Math.sin(elapsed * 6), 0)
      cap.rotation.set(.17, elapsed, turn * gulp + .24 * Math.sin(elapsed * 4))
      cap.scale.setScalar(1 - THREE.MathUtils.smoothstep(elapsed, 4, 5))
    }
    // A ring of glitter for a tag, or a fountain of icy spray for a chomp.
    const u = elapsed / 1.1
    const burst = spray.current
    burst.visible = u < 1
    if (!burst.visible) return
    for (let i = 0; i < flakes; i++) {
      const a = i * 2.4, radius = (.43 + u * 1.75) * (1 - (i % 4) * .12)
      dummy.position.set(radius * Math.sin(a), 1.17 + (6 + i % 6) * u * (1 - u) - u, radius * Math.cos(a))
      dummy.rotation.set(a, 5 * u, a + 8 * u)
      dummy.scale.set(.075, .16, .075).multiplyScalar(1 - u * u)
      dummy.updateMatrix()
      burst.setMatrixAt(i, dummy.matrix)
      burst.setColorAt(i, color.set(i % 2 ? '#ffffff' : bite ? '#76eeff' : '#ffcf27'))
    }
    burst.instanceMatrix.needsUpdate = true
    burst.instanceColor!.needsUpdate = true
  })

  return <group ref={root} name={SANTA_ID} visible={false} userData={{ holographicSkip: true }}>
    <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, .025, 0]}>
      <circleGeometry args={[.78, 24]} />
      <shaderMaterial transparent depthWrite={false}
        vertexShader={`varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`}
        fragmentShader={`varying vec2 vUv;
          void main() { gl_FragColor = vec4(0., 0., 0., .46 * (1. - smoothstep(.13, .5, length(vUv - .5)))); }`} />
    </mesh>
    <group ref={body} dispose={null} name="santa-runner">
      <mesh geometry={model.coat} material={cloth} />
      <mesh ref={head} geometry={model.head} material={cloth} position={[0, 1.575, .09]}>
        <mesh ref={worn} geometry={model.cap} material={cloth} position={[0, .29, 0]} />
      </mesh>
      {[-1, 1].map((side, i) => <group key={side}>
        <mesh ref={el => { if (el) arms.current[i] = el }} geometry={model.arm} material={cloth} position={[side * .448, 1.23, 0]} />
        <mesh ref={el => { if (el) legs.current[i] = el }} geometry={model.leg} material={cloth} position={[side * .206, .566, 0]} />
      </group>)}
    </group>
    <mesh ref={hat} name="floating-santa-cap" geometry={model.cap} material={cloth} visible={false} dispose={null} />
    <instancedMesh ref={spray} args={[undefined, undefined, flakes]} visible={false} frustumCulled={false}>
      <octahedronGeometry />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  </group>
}
