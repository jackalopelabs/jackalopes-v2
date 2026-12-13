import * as THREE from 'three'
import { ColoredParts } from './colored-parts'
import { SNARE_RADIUS } from './ribbon-snare'

export function snareWreath() {
  const parts = new ColoredParts()
  const r = SNARE_RADIUS
  parts.add(new THREE.TorusGeometry(r, .065, 8, 96).rotateX(Math.PI / 2), '#fb2154')
  parts.add(new THREE.TorusGeometry(r - .14, .018, 6, 72).rotateX(Math.PI / 2), '#ffd265')
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    parts.add(new THREE.TorusGeometry(r, .069, 8, 4, .105).rotateZ(a).rotateX(Math.PI / 2), '#fff5cf')
    if (i % 3 === 0) parts.add(new THREE.SphereGeometry(.105, 5, 2).scale(.7, 1.6, .7)
      .translate(r * Math.cos(a), .16, r * Math.sin(a)), '#6affdc')
  }
  for (const side of [-1, 1]) {
    parts.add(new THREE.TorusGeometry(.16, .068, 8, 24).scale(1.45, .84, 1)
      .rotateZ(.42 * side).translate(side * .23, .22, r), '#ff285d')
    parts.add(new THREE.BoxGeometry(.13, .3, .05).rotateZ(.8 * side).translate(.15 * side, .08, r), '#fb2154')
  }
  parts.add(new THREE.SphereGeometry(.135, 12, 8).translate(0, .16, r), '#ffbf32')
  return parts.merge()
}
