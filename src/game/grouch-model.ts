import * as THREE from 'three'
import { ColoredParts } from './colored-parts'
import { PRESENTS } from './christmas-presents'
import { LOOT } from './grouch-timing'
import { wrappedBox } from './present-models'

const ink = '#241737', fur = '#9254cc', frost = '#ffeccd', orange = '#ff671f', honey = '#ffbc38'
function oval(parts: ColoredParts, color: string, x: number, y: number, z: number, w: number, h = w, d = w, tilt = 0) {
  parts.add(new THREE.SphereGeometry(1, 16, 10).scale(w, h, d).rotateZ(tilt).translate(x, y, z), color)
}

// Crank, a purple mountain raccoon with a knitted bobble hat and a striped tail.
export function grouchModel() {
  const body = new ColoredParts(), face = new ColoredParts(), tail = new ColoredParts()
  const leg = new ColoredParts(), arm = new ColoredParts(), den = new ColoredParts()
  oval(body, fur, 0, .62, 0, .36, .44, .31)
  oval(body, '#deb2fc', 0, .61, .19, .25, .31, .15)
  body.add(new THREE.BoxGeometry(.64, .075, .62).translate(0, .86, -.645), '#664039')
  oval(body, '#385271', 0, .69, -.36, .39, .38, .24)
  for (const side of [-1, 1]) {
    oval(body, '#25334f', .219 * side, .74, .17, .052, .29, .109, -.16 * side)
    oval(body, honey, .21 * side, .66, .277, .043)
  }
  body.add(new THREE.TorusGeometry(.31, .105, 8, 24).rotateX(Math.PI / 2).translate(0, .91, 0), orange)
  oval(body, orange, -.22, .77, .345, .094, .236, .055, -.37)
  oval(arm, fur, 0, -.16, 0, .115, .239, .12)
  oval(arm, ink, 0, -.39, .01, .146, .168, .145)
  oval(arm, honey, 0, -.28, 0, .15, .047, .145)
  oval(leg, ink, 0, -.14, 0, .128, .192, .137)
  oval(leg, ink, 0, -.285, .066, .156, .105, .222)
  for (let i = 0; i < 7; i++) {
    const r = .1 + .1 * Math.sin(i * .49)
    oval(tail, i % 2 ? '#d7a6f3' : ink, -.096 * i, .016 * i * i, -.124 * i, r, r, r)
  }
  oval(face, fur, 0, 0, 0, .54, .419, .407)
  for (const side of [-1, 1]) {
    oval(face, fur, side * .424, .259, -.011, .157, .24, .12, -.69 * side)
    oval(face, ink, side * .443, .279, .064, .098, .147, .06, -.69 * side)
    oval(face, '#d5a3fb', side * .342, -.095, .117, .248, .153, .18, .24 * side)
    oval(face, ink, side * .242, .011, .315, .243, .145, .072, side * .24)
    oval(face, honey, side * .197, .025, .383, .105, .088, .048)
    oval(face, ink, side * .168, .03, .42, .042, .067, .024)
    oval(face, '#ffffff', side * .16, .052, .445, .015)
    oval(face, ink, side * .207, .118, .398, .164, .043, .046, side * .4)
    oval(face, frost, side * .083, -.117, .365, .142, .096, .088)
  }
  oval(face, ink, 0, -.068, .446, .084, .058, .047)
  const smirk = new THREE.CatmullRomCurve3([new THREE.Vector3(-.066, -.16, .447),
    new THREE.Vector3(.07, -.18, .443), new THREE.Vector3(.207, -.124, .416)])
  face.add(new THREE.TubeGeometry(smirk, 12, .017, 6), ink)
  face.add(new THREE.ConeGeometry(.035, .074, 8).rotateZ(Math.PI).translate(.11, -.206, .43), frost)
  oval(face, orange, -.024, .353, -.021, .383, .276, .319, .13)
  oval(face, honey, 0, .253, 0, .441, .105, .391, .09)
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    oval(face, '#ff9434', .416 * Math.cos(a), .256 + .034 * Math.cos(a), .37 * Math.sin(a), .031, .081, .031, .09)
  }
  oval(face, frost, -.123, .636, -.04, .126)
  // Snow-capped stone den with a recessed doorway, gold lintel and two lanterns.
  oval(den, '#485776', 0, -.38, 0, 1.88, 2.03, 1.59)
  oval(den, '#e5f9ff', 0, .98, 0, 1.53, .85, 1.36)
  oval(den, '#1d1436', 0, .16, 1.31, .79, 1.18, .32)
  for (let i = 0; i <= 10; i++) {
    const a = i * Math.PI / 10
    den.add(new THREE.BoxGeometry(.32, .35, .43).rotateZ(a).translate(.865 * Math.cos(a), .18 + 1.22 * Math.sin(a), 1.426),
      i === 5 ? honey : '#8b9bb9')
  }
  for (const side of [-1, 1]) {
    oval(den, honey, side * 1.14, .65, 1.13, .126, .217, .13)
    oval(den, ink, side * 1.14, .86, 1.13, .172, .086, .174)
  }
  return { body: body.merge(), face: face.merge(), tail: tail.merge(), arm: arm.merge(), leg: leg.merge(), den: den.merge() }
}

export function stolenBoxes() {
  return LOOT.map(({ gift }) => wrappedBox(PRESENTS[gift]))
}
