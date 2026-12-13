import { HATCH } from './bait-trap'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { registerAdventureDestructible } from './adventure-destructibles'
import { useCaveAtmosphere } from './CaveAtmosphere'
import { PRESENTS } from './christmas-presents'
import { grouchModel, stolenBoxes } from './grouch-model'
import { CLIMB_MS, CUT_MS, GROUCH_ID, HOME_MS, LOOT, RESTORE_MS, lootCount } from './grouch-timing'
import type { Grouch } from './mountain-grouch'
import { SnareMagic } from './SnareMagic'
import { POP_MS } from './ribbon-snare'

export function MountainGrouch({ grouch }: { grouch: Grouch }) {
  const root = useRef<THREE.Group>(null), puppet = useRef<THREE.Group>(null)
  const head = useRef<THREE.Mesh>(null), tail = useRef<THREE.Mesh>(null)
  const arms = useRef<THREE.Mesh[]>([]), legs = useRef<THREE.Mesh[]>([])
  const loot = useRef<THREE.Group[]>([]), cue = useRef<THREE.Group>(null)
  const burst = useRef<THREE.InstancedMesh>(null)
  const [notice, setNotice] = useState('')
  const model = useMemo(grouchModel, []), boxes = useMemo(stolenBoxes, [])
  const cloth = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .74,
    emissive: '#36134b', emissiveIntensity: .24 }), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const atmosphere = useCaveAtmosphere()
  const { home } = grouch
  useEffect(() => () => {
    Object.values(model).forEach(g => g.dispose())
    boxes.forEach(({ box, lid }) => { box.dispose(); lid.dispose() })
    cloth.dispose()
  }, [boxes, cloth, model])
  useEffect(() => {
    const point = new THREE.Vector3()
    return registerAdventureDestructible(GROUCH_ID, {
      radius: .88,
      position() {
        if (!root.current?.visible || !puppet.current?.visible) return null
        const raid = grouch.raid
        if (raid?.defeat && Date.now() - raid.start < RESTORE_MS) return null
        point.copy(root.current.position)
        point.y += .96
        return point
      },
      destroy: (at = Date.now()) => grouch.defeat(at),
    })
  }, [grouch])

  useFrame(({ camera }, delta) => {
    if (!root.current || !puppet.current || !head.current || !tail.current || !burst.current) return
    const now = Date.now(), raid = grouch.raid
    const active = raid && now - raid.start < RESTORE_MS
    const hit = active ? raid.defeat : undefined
    const age = hit ? Math.max(0, now - hit.at) : Infinity
    const ms = active ? Math.max(0, (hit?.at ?? now) - raid.start) : 0
    const p = grouch.route(ms)
    const reduced = atmosphere?.reducedMotion
    const gulp = hit?.shark !== undefined
    const snared = hit?.snared
    const burstAge = snared ? age - POP_MS : hit?.trapped ? age - 1450 : age
    const u = THREE.MathUtils.clamp(burstAge / (snared ? 240 : gulp ? 510 : 740), 0, 1)
    const time = now / 1000
    const nearby = camera.position.z < -105 && (camera.position.y < -5 || camera.position.distanceTo(home) < 16)
    const message = nearby ? grouch.hint(now) : ''
    if (message !== notice) setNotice(message)
    if (cue.current) {
      cue.current.position.copy(camera.position)
      cue.current.quaternion.copy(camera.quaternion)
      cue.current.translateZ(-1)
    }
    root.current.visible = !hit || burstAge < 1200
    if (!root.current.visible) return
    root.current.position.set(p.x, p.y, p.z)
    const yaw = root.current.rotation.y
    const targetYaw = snared ? Math.atan2(camera.position.x - p.x, camera.position.z - p.z) : p.yaw
    root.current.rotation.y += Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw)) *
      (p.riding ? 1 : 1 - Math.exp(-delta * 14))
    const step = p.idle || reduced ? 0 : Math.sin(time * (p.swimming ? 7 : 14))
    const reach = raid?.quiet || raid?.baitAt ? 0 : Math.max(0, 1 - Math.abs(ms - CUT_MS) / 580)
    let grab = 0
    if (!raid?.baitAt) for (const item of LOOT) grab = Math.max(grab, 1 - Math.abs(ms - item.at) / 750)
    const ridingDown = p.riding && ms < CLIMB_MS
    const hop = hit && !reduced ? Math.sin(u * Math.PI) : 0
    const body = puppet.current
    body.visible = !hit || u < 1
    body.position.set(0, .104 * Math.abs(step) + reach * .25 - grab * .165 + (gulp ? .1 * hop + .54 * u : 1.6 * hop), 0)
    body.rotation.set((p.idle ? 0 : .19) + .46 * grab, reduced || !hit ? 0 : u * Math.PI * 2, step * .08)
    body.scale.setScalar(hit ? (1 - u * u) : 1)
    tail.current.rotation.y = reduced ? 0 : .32 * Math.sin(time * 5)
    head.current.rotation.y = reduced ? 0 : (p.idle ? .43 : .2) * Math.sin(time * 3)
    head.current.rotation.z = reduced ? 0 : .085 * Math.sin(time * 5)
    const count = lootCount(raid, now)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      legs.current[i].rotation.x = ridingDown ? -1.4 : step * side * .86
      arms.current[i].rotation.set(-.3 - side * step * .83 - grab * .95 - reach * 1.98, 0,
        side * (ridingDown ? 2.2 : p.swimming ? 1.24 : .32))
    }
    if (hit?.trapped) {
      const drop = THREE.MathUtils.clamp((age - 400) / 620, 0, 1)
      const flail = reduced ? 0 : Math.sin(age * .029)
      const bounce = reduced ? 0 : Math.sin(Math.PI * THREE.MathUtils.clamp((age - 1020) / 430, 0, 1))
      body.position.y = -HATCH.depth * drop * drop + .6 * bounce + 2.5 * hop
      body.rotation.set(.48 * (1 - drop), 0, .18 * flail)
      for (let i = 0; i < 2; i++) {
        legs.current[i].rotation.x = (i ? 1 : -1) * flail
        arms.current[i].rotation.z = (i ? 1 : -1) * (2.25 + .55 * flail)
      }
    }
    if (snared) {
      const lift = THREE.MathUtils.smoothstep(age, 0, 620)
      const swing = reduced ? 0 : Math.sin(age * .005) * Math.exp(-age / 2700)
      const kick = reduced ? 0 : Math.sin(age * .018)
      const bounce = reduced ? 0 : Math.sin(Math.max(0, age - 620) * .013) * Math.exp(-Math.max(0, age - 620) / 650)
      body.position.set(.66 * lift * swing, (3.92 + .48 * bounce) * lift - u, 0)
      body.rotation.set(0, 0, Math.PI * THREE.MathUtils.smoothstep(age, 190, 670) + swing * .36)
      body.scale.setScalar((1 + .16 * hop) * (1 - u * u))
      head.current.rotation.y = .48 * kick
      tail.current.rotation.y = .75 * kick
      for (let i = 0; i < 2; i++) {
        legs.current[i].rotation.x = 0
        const side = i ? 1 : -1
        arms.current[i].rotation.set(.45 * side * kick, 0, side * 1.9 + kick * .86)
      }
    }
    let stack = 0
    for (let i = 0; i < LOOT.length; i++) {
      const parcel = loot.current[i]
      parcel.visible = i < count
      if (!parcel.visible) continue
      const fly = THREE.MathUtils.smoothstep(ms - LOOT[i].at, 0, 520)
      const stashed = ms >= HOME_MS
      parcel.scale.setScalar(stashed ? .83 : 1 - .38 * fly)
      if (stashed) parcel.position.set(-1.36, .02 + stack, .17)
      else parcel.position.set(0, .45 + (.44 + stack) * fly + 1.05 * Math.sin(fly * Math.PI),
        .83 - 1.5 * fly)
      stack += (PRESENTS[LOOT[i].gift].height + .02) * parcel.scale.x
      parcel.rotation.set(0, i * .42, stashed ? 0 : .045 * Math.cos(time * 4 + i))
    }
    const spray = burst.current
    spray.visible = !!hit && burstAge >= 0 && !reduced
    if (!spray.visible) return
    const f = burstAge / 1200
    for (let i = 0; i < spray.count; i++) {
      const a = i * 2.4, r = f * (1 + i % 5 * .38)
      dummy.position.set(Math.sin(a) * r, .95 + (5 + i % 6) * f * (1 - f) - f, Math.cos(a) * r)
      if (snared) {
        dummy.position.x *= 1.45
        dummy.position.y += 2 - 1.6 * f
      }
      dummy.rotation.set(a, 6 * f, a + 9 * f)
      dummy.scale.set(.096, .18, .08).multiplyScalar(1 - f * f)
      dummy.updateMatrix()
      spray.setMatrixAt(i, dummy.matrix)
    }
    spray.instanceMatrix.needsUpdate = true
  })
  return <group name="cranks-hideout" userData={{ holographicSkip: true }}>
    <mesh geometry={model.den} material={cloth} position={[home.x, home.y, home.z - 2.13]} dispose={null} />
    <group name={GROUCH_ID} ref={root} visible={false}>
      <group ref={puppet} dispose={null}>
        <mesh geometry={model.body} material={cloth} />
        <mesh ref={head} geometry={model.face} material={cloth} position={[0, 1.293, .07]} />
        <mesh ref={tail} geometry={model.tail} material={cloth} position={[0, .37, -.22]} />
        {[-1, 1].map((side, i) => <group key={side}>
          <mesh ref={el => { if (el) arms.current[i] = el }} geometry={model.arm} material={cloth} position={[side * .347, .843, 0]} />
          <mesh ref={el => { if (el) legs.current[i] = el }} geometry={model.leg} material={cloth} position={[side * .162, .39, 0]} />
        </group>)}
        {boxes.map(({ box, lid }, i) => <group key={i} ref={el => { if (el) loot.current[i] = el }} visible={false}>
          <mesh geometry={box} material={cloth} />
          <mesh geometry={lid} material={cloth} position={[0, PRESENTS[LOOT[i].gift].height, 0]} />
        </group>)}
      </group>
      <SnareMagic grouch={grouch} puppet={puppet} />
      <instancedMesh ref={burst} args={[undefined, undefined, 32]} visible={false} frustumCulled={false}>
        <octahedronGeometry /><meshBasicMaterial color="#ffdf77" toneMapped={false} />
      </instancedMesh>
    </group>
    <group ref={cue}>{notice && <Html fullscreen calculatePosition={(_object, _camera, size) => [size.width / 2, size.height / 2]}
      style={{ pointerEvents: 'none' }} zIndexRange={[25, 0]}>
      <div role="status" style={{ position: 'absolute', top: '15%', left: '50%', transform: 'translateX(-50%)',
        width: 'max-content', maxWidth: '80vw', textAlign: 'center', background: '#251739ed', color: '#fff2cd',
        border: '2px solid #ffad44', borderRadius: 20, padding: '9px 16px', font: 'bold 15px system-ui' }}>{notice}</div>
    </Html>}</group>
  </group>
}
