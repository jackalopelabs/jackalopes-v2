import * as THREE from 'three'
import { ColoredParts } from './colored-parts'
import { BAIT_STAND, HATCH } from './bait-trap'
import { wrappedBox } from './present-models'

const gold = '#ffbd48', mint = '#72ffdd', cream = '#fff2bb', red = '#e0284c', pine = '#125451'
const { half: h, depth } = HATCH
const box = (w: number, height: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(w, height, d).translate(x, y, z)
const light = (x: number, y: number, z: number) => new THREE.SphereGeometry(.072, 8, 6).translate(x, y, z)

export function baitTrapModel() {
  const frame = new ColoredParts(), door = new ColoredParts(), trail = new ColoredParts()
  // One half of the lid, with its origin at the hinge. Rotate a second copy 180°.
  for (let i = 0; i < 8; i++) {
    door.add(box(.482, .13, h - .02, i * .5 - 1.75, -.045, h / 2), i % 2 ? '#823c36' : '#a6563b')
  }
  for (const side of [-1, 1]) {
    door.add(box(.16, .055, h - .04, side * 1.62, .04, h / 2), '#372334')
    door.add(new THREE.CylinderGeometry(.09, .09, .55, 12).rotateZ(Math.PI / 2).translate(side * 1.62, .04, 0), gold)
    for (const z of [.35, 1.65]) door.add(light(side * 1.62, .05, z), gold)
    door.add(box(.14, .03, 1.1, 0, 0, 0).rotateY(side * .87).translate(side * .4, .05, 1.04), cream)
  }
  door.add(box(3.98, .04, .08, 0, .035, h - .065), gold)
  door.add(new THREE.TorusGeometry(.235, .046, 8, 24).rotateX(Math.PI / 2).translate(0, .09, 1.59), gold)
  for (let i = 0; i < 4; i++) {
    const turn = i * Math.PI / 2
    frame.add(box(4.54, .13, .3, 0, .018, h + .15).rotateY(turn), pine)
    frame.add(box(4.59, .08, .045, 0, .064, h + .29).rotateY(turn), gold)
    for (let j = -5; j <= 5; j++) frame.add(light(j * .39, .1, h + .14).rotateY(turn), j % 2 ? cream : mint)
    frame.add(box(4, depth, .02, 0, -depth / 2, h - .01).rotateY(turn), '#432659')
    for (const y of [-.4, -2.22]) frame.add(box(4, .064, .05, 0, y, h - .03).rotateY(turn), mint)
  }
  frame.add(box(3.98, .05, 3.98, 0, .014 - depth, 0), '#883c84')
  for (const r of [1.24, 1.52]) frame.add(new THREE.TorusGeometry(r, .052, 8, 48)
    .rotateX(Math.PI / 2).translate(0, .06 - depth, 0), r > 1.4 ? gold : mint)

  const sx = BAIT_STAND.x - HATCH.x, sz = BAIT_STAND.z - HATCH.z
  for (const [r, y, height, color] of [[1.02, .07, .14, pine], [.94, .16, .08, gold],
    [.87, .33, .27, red], [.94, .51, .1, cream], [.81, .58, .05, pine]] as const) {
    frame.add(new THREE.CylinderGeometry(r, r, height, 32).translate(sx, y, sz), color)
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8
    frame.add(box(.11, .28, .04, 0, 0, 0).rotateZ(.32).translate(0, .33, .87).rotateY(angle).translate(sx, 0, sz), cream)
  }
  // A trail of paw prints points to the hatch even for players who can't read yet.
  for (let i = 0; i < 4; i++) {
    const x = sx + 1.35 + i * .51, z = sz + .36 + i * .24 + .13 * (-1) ** i
    trail.add(new THREE.SphereGeometry(1, 10, 6).scale(.12, .025, .15).translate(x, .03, z), mint)
    for (const toe of [-1, 0, 1]) trail.add(light(x + .21 - .04 * Math.abs(toe) - toe * .056,
      .034, z + .095 + toe * .13), cream)
  }
  const gift = wrappedBox({ width: 1, height: .9, wrap: '#ff184f', ribbon: '#ffdd58' })
  return { frame: frame.merge(), door: door.merge(), trail: trail.merge(), ...gift }
}
