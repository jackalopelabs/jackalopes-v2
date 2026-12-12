import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { FLOOR_X } from './party-dance'
import { aimLaser, aimSpot, PROJECTORS, type Show } from './party-dmx'
import { partyBeamFraction, partyQualityBudget } from './cave-party-room'
import { createLensMaterial, createShaftMaterial } from './party-beam-glow'
import type { TerrainLevelDocument } from './terrain/level-document'

const capacity = partyQualityBudget('high')
const yAxis = new THREE.Vector3(0, 1, 0)
const railZ = -181.3
const fixtures = PROJECTORS.length + capacity.spots

function buildTruss(count: number) {
  const parts: THREE.BufferGeometry[] = []
  function bar(x: number, y: number, dx: number, dy: number, r: number, z = 0) {
    const tube = new THREE.CylinderGeometry(r, r, Math.hypot(dx, dy), 6)
    tube.rotateZ(-Math.atan2(dx, dy)).translate(x + dx / 2, y + dy / 2, z)
    parts.push(tube)
  }
  for (const h of [7.86, 8.27]) bar(-8.8, h, 17.6, 0, .065)
  for (let i = 0; i < 32; i++) bar(-8.8 + .55 * i, i % 2 ? 8.27 : 7.86, .55, i % 2 ? -.41 : .41, .03)
  for (const x of [-8.8, 8.8]) {
    bar(x, 3.4, 0, 4.87, .085)
    bar(x, 8.27, 0, 7.7, .021)
  }
  for (let i = 0; i < count; i++) bar((i / (count - 1) - .5) * 15, 7.37, 0, .49, .045)
  for (const [x, y, z] of PROJECTORS.slice(2)) bar(x, y, 0, 15.96 - y, .042, z - railZ)
  const result = mergeGeometries(parts)!
  parts.forEach(p => p.dispose())
  return result
}

function MirrorBall({ floor, show }: { floor: number; show: Show }) {
  const ball = useRef<THREE.Group>(null)
  const uniforms = useMemo(() => ({ amount: { value: 0 }, beat: { value: 0 },
    colorA: { value: show.colors[0] }, colorB: { value: show.colors[2] } }), [show])
  useFrame(() => {
    if (!ball.current) return
    ball.current.visible = show.mirror > .001 && !show.projecting
    ball.current.rotation.y = show.beat * Math.PI / 16
    uniforms.beat.value = show.beat
    uniforms.amount.value = show.mirror
  })
  return <group ref={ball} name="dmx-mirror-ball" position={[FLOOR_X, floor + 6.66, railZ]}>
    <mesh position={[0, .97, 0]}><cylinderGeometry args={[.035, .035, .57, 8]} /><meshBasicMaterial color="#9999bb" /></mesh>
    <mesh>
      <sphereGeometry args={[.77, 48, 28]} />
      <shaderMaterial uniforms={uniforms} transparent toneMapped={false}
        vertexShader={`varying vec2 vUv;
          void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 vUv;
          uniform float amount, beat;
          uniform vec3 colorA, colorB;
          void main(){
            vec2 tiles = vUv * vec2(36., 18.);
            vec2 id = floor(tiles);
            vec2 edge = abs(fract(tiles) - .5);
            float seam = 1. - smoothstep(.41, .49, max(edge.x, edge.y));
            float seed = fract(sin(dot(id, vec2(17.18, 79.27))) * 1041.);
            float v = .5 + .5 * sin(id.x * .72 + id.y * .53 + seed * 4. + beat * .65);
            vec3 color = mix(colorA, colorB, seed) * (.12 + .88 * v) + vec3(.024,.03,.085);
            gl_FragColor=vec4(mix(color, vec3(1.), pow(v, 6.)) * (.19 + .81 * seam), min(1., amount * 1.6));
            #include <colorspace_fragment>
          }`} />
    </mesh>
  </group>
}

export function PartyRig({ level, floor, show, quality }: {
  level: TerrainLevelDocument; floor: number; show: Show; quality: string
}) {
  const fans = useRef<THREE.InstancedMesh>(null), shafts = useRef<THREE.InstancedMesh>(null)
  const pools = useRef<THREE.InstancedMesh>(null), flares = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.InstancedMesh>(null), emitters = useRef<THREE.InstancedMesh>(null)
  const root = useRef<THREE.Group>(null)
  const budget = partyQualityBudget(quality)
  const truss = useMemo(() => buildTruss(budget.spots), [budget])
  const leds = useRef<THREE.InstancedMesh>(null)
  const materials = useMemo(() => ({
    fans: createShaftMaterial(true), shafts: createShaftMaterial(false),
    pools: createLensMaterial(true), flares: createLensMaterial(false),
  }), [])
  useEffect(() => () => {
    truss.dispose()
    Object.values(materials).forEach(m => m.dispose())
  }, [truss, materials])
  const work = useMemo(() => ({
    dummy: new THREE.Object3D(), from: new THREE.Vector3(), to: new THREE.Vector3(),
    axis: new THREE.Vector3(), color: new THREE.Color(),
  }), [])
  useFrame(() => {
    if (!root.current || !root.current.parent?.visible) return
    root.current.visible = show.master > .001
    if (!root.current.visible) return
    const { dummy, from, to, axis, color } = work
    const { pulse, beat, colors } = show
    const lasers = fans.current!, cones = shafts.current!, discs = pools.current!, glow = flares.current!
    const housings = heads.current!, bulbs = emitters.current!
    const perBank = budget.beams / PROJECTORS.length
    lasers.count = budget.beams
    cones.count = discs.count = budget.spots
    housings.count = bulbs.count = glow.count = PROJECTORS.length + budget.spots
    materials.fans.uniforms.amount.value = show.lasers * (.84 + .16 * pulse)
    materials.shafts.uniforms.amount.value = show.spots * (1.18 + .46 * pulse)
    materials.pools.uniforms.amount.value = show.spots * (.75 + .25 * pulse)
    materials.pools.uniforms.beat.value = beat
    materials.flares.uniforms.amount.value = 1
    lasers.visible = show.lasers > .001
    cones.visible = discs.visible = show.spots > .001

    function shaft(mesh: THREE.InstancedMesh, index: number, radius: number, lens: number) {
      axis.subVectors(to, from)
      dummy.scale.set(radius, axis.length(), lens)
      dummy.position.addVectors(from, to).multiplyScalar(.5)
      dummy.quaternion.setFromUnitVectors(yAxis, axis.normalize())
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      mesh.setColorAt(index, color)
    }
    function fixture(i: number, intensity: number) {
      axis.subVectors(to, from).normalize()
      dummy.quaternion.setFromUnitVectors(yAxis, axis)
      dummy.position.copy(from).addScaledVector(axis, -.22)
      dummy.scale.setScalar(1); dummy.updateMatrix()
      housings.setMatrixAt(i, dummy.matrix)
      dummy.position.copy(from); dummy.updateMatrix()
      color.multiplyScalar(intensity)
      bulbs.setMatrixAt(i, dummy.matrix); bulbs.setColorAt(i, color)
      dummy.quaternion.identity()
      dummy.scale.setScalar((1.85 + pulse * .38) * Math.sqrt(intensity))
      dummy.updateMatrix()
      glow.setMatrixAt(i, dummy.matrix); glow.setColorAt(i, color)
    }
    for (let bank = 0; bank < PROJECTORS.length; bank++) {
      const [x, y, z] = PROJECTORS[bank]
      from.set(FLOOR_X + x, floor + y, z)
      for (let i = 0; i < perBank; i++) {
        const u = i / (perBank - 1)
        aimLaser(to, show, floor, bank, 2 * u - 1)
        to.lerpVectors(from, to, partyBeamFraction(level, from, to))
        const hue = (u * 2.4 + bank * 1.5 + beat / 8) % 6
        color.copy(colors[Math.floor(hue)]).lerp(colors[(Math.floor(hue) + 1) % 6], hue % 1)
        const chase = .5 + .5 * Math.cos(beat * Math.PI / 2 - u * 6.28 + bank)
        color.multiplyScalar(.35 + .65 * chase)
        shaft(lasers, bank * perBank + i, .24, .105)
        if (i === (perBank - 1) / 2) fixture(bank, show.lasers)
      }
    }
    for (let i = 0; i < budget.spots; i++) {
      const x = (i / (budget.spots - 1) - .5) * 15
      from.set(FLOOR_X + x, floor + (show.projecting ? 3.05 : 7.23), railZ)
      aimSpot(to, show, floor, i, budget.spots)
      const radius = 1.22 + .28 * pulse + .24 * Math.sin(beat * .39 + i)
      color.copy(colors[Math.round(i * 5 / (budget.spots - 1))])
      shaft(cones, i, radius, .15)
      fixture(PROJECTORS.length + i, show.spots)
      dummy.position.copy(to); dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.scale.set(radius * 2.1, radius * 2.45, 1); dummy.updateMatrix()
      discs.setMatrixAt(i, dummy.matrix); discs.setColorAt(i, color)
    }
    const strip = leds.current!
    dummy.quaternion.identity()
    for (let i = 0; i < strip.count; i++) {
      const u = i / (strip.count - 1)
      const chase = Math.pow(.5 + .5 * Math.cos(Math.abs(u - .5) * 18.85 - beat * 1.57), 3)
      dummy.position.set(FLOOR_X + (u - .5) * (show.projecting ? 15.6 : 17.24),
        floor + (show.projecting ? 12.23 : 7.86), railZ + (show.projecting ? .32 : .075))
      dummy.scale.set(1, 1 + chase * .6, 1)
      dummy.updateMatrix()
      color.copy(colors[Math.floor(u * 5.99)]).multiplyScalar(show.master * (.06 + chase * 1.5))
      strip.setMatrixAt(i, dummy.matrix)
      strip.setColorAt(i, color)
    }
    for (const mesh of [lasers, cones, discs, glow, housings, bulbs, strip]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  })
  return <group ref={root} name="party-dmx-rig">
    <mesh position={[FLOOR_X, floor, railZ]}>
      <primitive object={truss} attach="geometry" />
      <meshStandardMaterial color="#454363" metalness={.75} roughness={.34} />
    </mesh>
    <instancedMesh ref={leds} name="dmx-truss-chase" args={[undefined, undefined, 48]} frustumCulled={false}>
      <boxGeometry args={[.29, .08, .05]} /><meshBasicMaterial toneMapped={false} />
    </instancedMesh>
    <MirrorBall floor={floor} show={show} />
    <instancedMesh ref={heads} name="dmx-moving-heads" args={[undefined, undefined, fixtures]} frustumCulled={false}>
      <cylinderGeometry args={[.25, .32, .42, 12]} /><meshStandardMaterial color="#222235" metalness={.65} roughness={.35} />
    </instancedMesh>
    <instancedMesh ref={emitters} args={[undefined, undefined, fixtures]} frustumCulled={false}>
      <cylinderGeometry args={[.205, .205, .04, 16]} /><meshBasicMaterial toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={fans} name="party-clipped-laser-fans" args={[undefined, undefined, capacity.beams]} frustumCulled={false} renderOrder={5}>
      <planeGeometry args={[2, 1]} /><primitive object={materials.fans} attach="material" />
    </instancedMesh>
    <instancedMesh ref={shafts} name="dmx-light-shafts" args={[undefined, undefined, capacity.spots]} frustumCulled={false} renderOrder={4}>
      <planeGeometry args={[2, 1]} /><primitive object={materials.shafts} attach="material" />
    </instancedMesh>
    <instancedMesh ref={pools} name="dmx-floor-patterns" args={[undefined, undefined, capacity.spots]} frustumCulled={false} renderOrder={3}>
      <planeGeometry /><primitive object={materials.pools} attach="material" />
    </instancedMesh>
    <instancedMesh ref={flares} name="dmx-lens-flares" args={[undefined, undefined, fixtures]} frustumCulled={false} renderOrder={6}>
      <planeGeometry /><primitive object={materials.flares} attach="material" />
    </instancedMesh>
  </group>
}
