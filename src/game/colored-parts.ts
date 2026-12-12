import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Combine indexed primitives into a single mesh with per-part vertex colors. */
export class ColoredParts {
  private parts: THREE.BufferGeometry[] = []

  add(part: THREE.BufferGeometry, color: string) {
    const tint = new THREE.Color(color)
    const count = part.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3)
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.parts.push(part)
  }

  mergeIfPresent() {
    return this.parts.length ? this.merge() : undefined
  }

  merge() {
    const geometry = mergeGeometries(this.parts, false)!
    this.parts.forEach(part => part.dispose())
    this.parts.length = 0
    return geometry
  }
}
