import { useEffect, useMemo } from 'react'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CaveFixtureLight } from './CaveAtmosphere'
import { caveFloorAt } from './adventure-caves'
import { CAVE_SAUNA_POSITION } from './cave-sauna'
import { terrainHeightAt } from './terrain/water-physics'
import type { TerrainLevelDocument } from './terrain/level-document'

const bulbs = ['#ff3653', '#ffcd58', '#33ffae', '#78bcff', '#ff719a', '#fff1bc']
const gold = '#ffc34e'
const pine = '#124d39'
const turn = Math.PI * 2
const treeX = -8
const treeZ = -187

// Batch the static decorations by finish. Even a long string uses one draw per finish.
class Decorations {
  solid: THREE.BufferGeometry[] = []
  lit: THREE.BufferGeometry[] = []
  halos: number[] = []
  colors: number[] = []
  sizes: number[] = []

  add(part: THREE.BufferGeometry, color: string, luminous = false) {
    const tint = new THREE.Color(color)
    const count = part.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3)
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const batch = luminous ? this.lit : this.solid
    batch.push(part)
  }

  bulb(point: THREE.Vector3, radius: number, color: string) {
    this.add(new THREE.SphereGeometry(radius, 8, 6).scale(1, 1.3, 1).translate(...point.toArray()), color, true)
    this.halos.push(...point.toArray())
    this.colors.push(...new THREE.Color(color).toArray())
    this.sizes.push(radius * 9)
  }

  swag(start: THREE.Vector3, end: THREE.Vector3, drop: number, spacing = .6, radius = .112) {
    const mid = start.clone().lerp(end, .5)
    mid.y -= drop * 2
    const wire = new THREE.QuadraticBezierCurve3(start, mid, end)
    this.add(new THREE.TubeGeometry(wire, 18, .035, 5), pine)
    const count = Math.ceil(start.distanceTo(end) / spacing)
    for (let i = 0; i < count; i++) {
      const point = wire.getPoint((i + .5) / count)
      point.y -= radius * 1.18
      this.bulb(point, radius, bulbs[i % bulbs.length])
    }
  }

  finish() {
    function combine(parts: THREE.BufferGeometry[]) {
      const geometry = mergeGeometries(parts, false)!
      parts.forEach(part => part.dispose())
      return geometry
    }
    const glow = new THREE.BufferGeometry()
    glow.setAttribute('position', new THREE.Float32BufferAttribute(this.halos, 3))
    glow.setAttribute('size', new THREE.Float32BufferAttribute(this.sizes, 1))
    glow.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    return { solid: combine(this.solid), lit: combine(this.lit), glow }
  }
}

function Garland({ geometry, caveSolid = false }: { geometry: ReturnType<Decorations['finish']>; caveSolid?: boolean }) {
  useEffect(() => () => Object.values(geometry).forEach(part => part.dispose()), [geometry])
  return <>
    <mesh geometry={geometry.solid} userData={{ caveSolid }}>
      <meshStandardMaterial vertexColors flatShading roughness={.68} />
    </mesh>
    <mesh geometry={geometry.lit}>
      <meshBasicMaterial vertexColors toneMapped={false} />
    </mesh>
    <points geometry={geometry.glow} raycast={() => {}}>
      <shaderMaterial vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending}
        vertexShader={`
          attribute float size;
          varying vec3 tint;
          void main() {
            tint = color;
            vec4 view = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * view;
            gl_PointSize = clamp(410.0 * size * projectionMatrix[1][1] / max(1.0, -view.z), 2.0, 240.0);
          }
        `}
        fragmentShader={`
          varying vec3 tint;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(tint, pow(max(0.0, 1.0 - d), 3.0) * 0.82);
            #include <colorspace_fragment>
          }
        `} />
    </points>
  </>
}

function outdoorLights(level: TerrainLevelDocument) {
  const decor = new Decorations()
  function post(x: number, z: number) {
    const ground = terrainHeightAt(level, x, z) ?? 0
    decor.add(new THREE.CylinderGeometry(.09, .14, 5.9, 8).translate(x, ground + 2.9, z), '#ac2638')
    for (let i = 0; i < 9; i++) {
      decor.add(new THREE.CylinderGeometry(.145, .145, .25, 8).translate(x, ground + .38 + i * .65, z), '#fff5df')
    }
    decor.bulb(new THREE.Vector3(x, ground + 6, z), .21, '#ffe8a1')
    return new THREE.Vector3(x, ground + 5.72, z)
  }
  // The west spawn looks north. Follow the path east to the gate, then frame the burrow.
  const left = post(-108, 1), right = post(-92, 1)
  decor.swag(left, right, 1.5)
  const farLeft = post(-108, -14), farRight = post(-92, -14)
  decor.swag(farLeft, farRight, 1.5)
  decor.swag(left, farLeft, 1.3)
  decor.swag(right, farRight, 1.3)
  const entranceLeft = post(-6.4, 5), entranceRight = post(6.4, 5)
  decor.swag(entranceLeft, entranceRight, 1)
  for (const side of [-1, 1]) {
    let last = side === 1 ? right : farRight
    for (const x of [-78, -63, -48, -36]) {
      const next = post(x, side * 6)
      decor.swag(last, next, 1.2)
      last = next
    }
    const entrance = side === 1 ? entranceRight : entranceLeft
    const back = post(side * 6.4, -6)
    decor.swag(entrance, back, .9)
  }
  for (const side of [-1, 1]) {
    const edge = side * 31.65
    for (let start = -30; start < 30; start += 10) {
      decor.swag(new THREE.Vector3(start, 7.9, edge), new THREE.Vector3(start + 10, 7.9, edge), 1)
      decor.swag(new THREE.Vector3(edge, 7.9, start), new THREE.Vector3(edge, 7.9, start + 10), 1)
    }
  }
  return decor.finish()
}

export function OutdoorChristmasLights({ level }: { level: TerrainLevelDocument }) {
  const geometry = useMemo(() => outdoorLights(level), [level])
  return <group name="christmas-path-lights" userData={{ holographicSkip: true }}>
    <Garland geometry={geometry} />
  </group>
}

function present(decor: Decorations, x: number, z: number, width: number, height: number, wrap: string, ribbon: string) {
  decor.add(new THREE.BoxGeometry(width, height, width).translate(x, height / 2, z), wrap)
  decor.add(new THREE.BoxGeometry(width + .03, .12, width + .03).translate(x, height - .06, z), wrap)
  for (const angle of [0, Math.PI / 2]) {
    decor.add(new THREE.BoxGeometry(.13, height + .02, width + .05).rotateY(angle).translate(x, height / 2, z), ribbon)
  }
  for (const side of [-1, 1]) {
    decor.add(new THREE.TorusGeometry(.115, .034, 5, 12).scale(1.4, .68, 1)
      .rotateZ(side * .52).translate(x + side * .13, height + .1, z), ribbon)
  }
}

function bedroomDecor() {
  const decor = new Decorations()
  decor.add(new THREE.CylinderGeometry(.37, .48, 2, 10).translate(treeX, 1, treeZ), '#824331')
  decor.add(new THREE.CylinderGeometry(2.81, 2.84, .06, 40).translate(treeX, .035, treeZ), '#b32b46')
  decor.add(new THREE.TorusGeometry(2.68, .055, 6, 48).rotateX(Math.PI / 2).translate(treeX, .07, treeZ), gold)

  // Overlapping tiers with a scalloped edge, gold swags and hanging glass ornaments.
  const needles = ['#096041', '#08724b', '#138251', '#20925c', '#2c9961']
  needles.forEach((color, tier) => {
    const radius = 2.55 - tier * .45
    const base = 1.14 + tier * 1.09
    const height = 2.95 - tier * .23
    const skirt = new THREE.ConeGeometry(radius, height, 32)
    const vertices = skirt.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), z = vertices.getZ(i)
      if (Math.hypot(x, z) < .01) continue
      const scallop = Math.cos(8 * Math.atan2(z, x) + tier * 1.5)
      vertices.setXYZ(i, x * (1 + .055 * scallop), vertices.getY(i) - .16 * scallop, z * (1 + .055 * scallop))
    }
    skirt.computeVertexNormals()
    decor.add(skirt.translate(treeX, base + height / 2, treeZ), color)
    const ring = (angle: number, rise: number, extra: number) => {
      const r = radius * (1 - rise / height) + extra
      return new THREE.Vector3(treeX + Math.sin(angle) * r, base + rise, treeZ + Math.cos(angle) * r)
    }
    const garland = Array.from({ length: 96 }, (_, i) => {
      const angle = turn * i / 96
      return ring(angle, .36 + .17 * Math.cos(angle * 6 + tier), .11)
    })
    decor.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garland, true), 96, .043, 5, true), gold)
    const count = 30 - tier * 4
    for (let i = 0; i < count; i++) {
      const angle = turn * i / count
      decor.bulb(ring(angle, .36 + .17 * Math.cos(angle * 6 + tier), .15), .09, bulbs[(i + tier) % bulbs.length])
      if (i % 2 === 0) {
        const bauble = ring(angle + .11, .075, .035)
        const tint = ['#e92840', gold, '#dc3872', '#4dbdee'][(i / 2 + tier) % 4]
        decor.add(new THREE.SphereGeometry(.175, 12, 8).translate(...bauble.toArray()), tint)
        decor.add(new THREE.CylinderGeometry(.055, .065, .085, 6).translate(bauble.x, bauble.y + .18, bauble.z), gold)
      }
    }
  })
  present(decor, -9.75, -185.52, .93, .82, '#e33554', '#ffdf7e')
  present(decor, -8.74, -185, .73, .53, '#ff92b7', '#fff6ce')
  present(decor, -7.55, -184.9, 1.03, .75, '#108480', '#ffd85d')
  present(decor, -6.46, -185.48, .72, .56, '#f3c046', '#d02245')
  // A soft halo over the star's front face.
  decor.halos.push(treeX + .07, 7.83, treeZ + .22)
  decor.colors.push(...new THREE.Color('#ffbc45').toArray())
  decor.sizes.push(3.7)
  // Frame both beds and the sauna, leaving the central slide shaft open.
  const anchors = [[-25, -186], [-18, -191.75], [-10, -191.75], [-2.7, -191.75],
    [2.7, -191.75], [12, -189.45], [21.75, -186.8], [24.65, -177]]
  for (let i = 1; i < anchors.length; i++) {
    if (anchors[i - 1][0] < 0 && anchors[i][0] > 0) continue
    const [ax, az] = anchors[i - 1], [bx, bz] = anchors[i]
    decor.swag(new THREE.Vector3(ax, 6.7, az), new THREE.Vector3(bx, 6.7, bz), 1.25, .5)
  }
  const { x, z } = CAVE_SAUNA_POSITION
  for (const side of [-1, 1]) {
    const corner = new THREE.Vector3(x + side * 2.45, 3.53, z + 2.56)
    decor.swag(corner, new THREE.Vector3(x, 3.53, z + 2.56), .11, .32, .077)
    decor.swag(corner, new THREE.Vector3(corner.x, 3.53, z - 2.47), .23, .34, .077)
  }
  return decor.finish()
}

function treeStar() {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5
    const radius = i % 2 ? .33 : .75
    const x = radius * Math.cos(angle), y = radius * Math.sin(angle)
    if (!i) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

export function ChristmasRoom({ level }: { level: TerrainLevelDocument }) {
  const geometry = useMemo(bedroomDecor, [])
  const star = useMemo(treeStar, [])
  const floor = caveFloorAt(level, treeX, treeZ)
  if (floor === null) return null
  return <group name="christmas-party-room" position={[0, floor, 0]} userData={{ holographicSkip: true }}>
    <Garland geometry={geometry} caveSolid />
    <RigidBody type="fixed" colliders={false} position={[treeX, 0, treeZ]}>
      <CylinderCollider args={[1.13, 2.02]} position={[0, 1.13, 0]} />
      <CylinderCollider args={[1.45, 1.12]} position={[0, 3.71, 0]} />
    </RigidBody>
    <mesh name="christmas-tree-star" position={[treeX, 7.83, treeZ]} rotation={[0, .32, 0]}>
      <extrudeGeometry args={[star, { depth: .12, bevelThickness: .07, bevelSize: .05, bevelSegments: 1 }]} />
      <meshStandardMaterial color="#ffbd3f" emissive="#ffba2d" emissiveIntensity={1.6} flatShading toneMapped={false} />
    </mesh>
    <CaveFixtureLight position={[treeX, 4.2, treeZ + 3.1]} color="#ffce81" intensity={17} distance={10} decay={1.6} />
  </group>
}
