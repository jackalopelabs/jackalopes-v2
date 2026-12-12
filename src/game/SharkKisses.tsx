import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { KISS_PAUSE_MS, type Shark } from './water-sharks'

const colors = ['#ff3883', '#ff9bca', '#ff5a96', '#ffe1ed', '#ff4488']

function heart() {
  const shape = new THREE.Shape()
  shape.moveTo(0, -.5)
  shape.bezierCurveTo(-.1, -.35, -.55, -.09, -.55, .22)
  shape.bezierCurveTo(-.55, .57, -.15, .62, 0, .34)
  shape.bezierCurveTo(.15, .62, .55, .57, .55, .22)
  shape.bezierCurveTo(.55, -.09, .1, -.35, 0, -.5)
  return shape
}

/** Leave the hearts at the kiss, even after the shark turns back to swim. */
export function SharkKisses({ sharks, displayed }: { sharks: Shark[]; displayed: Shark[] }) {
  const hearts = useRef<THREE.InstancedMesh>(null)
  const shape = useMemo(heart, [])
  const origins = useMemo(() => sharks.map(() => ({ until: 0, point: new THREE.Vector3() })), [sharks])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tint = useMemo(() => new THREE.Color(), [])
  useFrame(({ camera }) => {
    const mesh = hearts.current
    if (!mesh) return
    const now = performance.now() / 1000
    let count = 0
    for (const shark of sharks) {
      const until = shark.kissUntil
      if (!until || shark.dead) continue
      const age = now - until + KISS_PAUSE_MS / 1000
      if (age < 0 || age > 2) continue
      const origin = origins[shark.id], shown = displayed[shark.id]
      if (origin.until !== until) {
        origin.until = until
        origin.point.set(shown.x + 1.92 * Math.sin(shown.heading), shown.y + .26, shown.z + 1.92 * Math.cos(shown.heading))
      }
      for (let i = 0; i < colors.length; i++) {
        const t = (age - i * .09) / 1.55
        if (t <= 0 || t >= 1) continue
        dummy.quaternion.copy(camera.quaternion)
        dummy.position.copy(origin.point)
        dummy.translateX((i % 2 ? 1 : -1) * Math.ceil(i / 2) * (.15 + .55 * t) + .09 * Math.sin(t * 7 + i))
        dummy.position.y += t * (i ? 2.35 : 2.95)
        dummy.rotateZ(.28 * Math.sin(i + t * 6))
        dummy.scale.setScalar((i ? .36 : .63) * THREE.MathUtils.smoothstep(t, 0, .16) * (1 - THREE.MathUtils.smoothstep(t, .66, 1)))
        dummy.updateMatrix()
        mesh.setMatrixAt(count, dummy.matrix)
        mesh.setColorAt(count++, tint.set(colors[i]))
      }
    }
    mesh.count = count
    if (count) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  })
  return <instancedMesh ref={hearts} name="shark-kiss-hearts" args={[undefined, undefined, sharks.length * colors.length]}
    count={0} frustumCulled={false} raycast={() => {}}>
    <shapeGeometry args={[shape, 8]} />
    <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
  </instancedMesh>
}
