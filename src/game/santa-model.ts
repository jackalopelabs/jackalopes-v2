import * as THREE from 'three'
import { ColoredParts } from './colored-parts'

const red = '#ef1638', white = '#fff9ee', boot = '#271830', gold = '#ffbf26', pine = '#008453'

/** Little jointed Christmas figurine. The cap can float away independently. */
export function santaModel() {
  const coat = new ColoredParts(), head = new ColoredParts(), cap = new ColoredParts()
  const leg = new ColoredParts(), arm = new ColoredParts()
  function oval(parts: ColoredParts, color: string, x: number, y: number, z: number,
    w: number, h = w, d = w, tilt = 0) {
    parts.add(new THREE.SphereGeometry(1, 12, 9).scale(w, h, d).rotateZ(tilt).translate(x, y, z), color)
  }
  oval(coat, red, 0, .92, 0, .54, .56, .49)
  oval(coat, white, 0, .56, 0, .48, .12, .45)
  coat.add(new THREE.CylinderGeometry(.54, .535, .15, 20).scale(1, 1, .94).translate(0, .88, 0), boot)
  coat.add(new THREE.BoxGeometry(.26, .19, .07).translate(0, .88, .5), gold)
  coat.add(new THREE.BoxGeometry(.14, .09, .05).translate(0, .88, .52), boot)
  oval(coat, gold, 0, 1.05, .48, .046)
  // Pine-green sack, gold drawstring and a little parcel poking out.
  oval(coat, pine, .14, 1, -.49, .45, .49, .39, -.24)
  oval(coat, '#04a66b', .23, 1.47, -.55, .23, .14, .21)
  oval(coat, gold, .21, 1.39, -.54, .2, .05, .19)
  coat.add(new THREE.BoxGeometry(.26, .3, .24).rotateZ(-.36).translate(.31, 1.61, -.59), '#ff507b')
  coat.add(new THREE.BoxGeometry(.07, .31, .25).rotateZ(-.36).translate(.31, 1.61, -.59), gold)

  oval(head, white, 0, 0, -.08, .48, .43, .42)
  oval(head, '#ffbf92', 0, 0, .04, .455, .414, .412)
  oval(head, white, 0, -.25, .2, .46, .35, .31)
  for (let i = -3; i <= 3; i++) {
    oval(head, white, i * .108, -.45 + .067 * Math.abs(i), .3, .143, .18, .153)
  }
  oval(head, boot, 0, -.317, .506, .09, .08, .036)
  oval(head, '#ff6990', 0, -.352, .537, .051, .029, .01)
  for (const side of [-1, 1]) {
    oval(head, '#ff826f', side * .282, -.082, .369, .103, .07, .044)
    oval(head, boot, side * .166, .044, .426, .051, .073, .037)
    oval(head, white, side * .166 + .01, .068, .458, .016)
    oval(head, white, side * .174, .16, .414, .105, .034, .04, side * .21)
    oval(head, white, side * .134, -.192, .49, .178, .086, .085, -side * .29)
  }
  oval(head, '#ff906d', 0, -.095, .497, .112, .091, .095)
  oval(cap, red, 0, .125, 0, .48, .365, .455)
  oval(cap, red, -.28, .32, -.02, .34, .137, .21, .27)
  oval(cap, white, -.608, .145, -.02, .144)
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8
    oval(cap, white, .424 * Math.sin(a), 0, .405 * Math.cos(a), .126, .104, .126)
  }
  oval(leg, '#bd1031', 0, -.125, 0, .152, .238, .148)
  oval(leg, boot, 0, -.352, 0, .165, .18, .167)
  oval(leg, boot, 0, -.443, .071, .178, .115, .242)
  oval(arm, red, 0, -.176, 0, .147, .291, .162)
  oval(arm, white, 0, -.38, 0, .156, .085, .163)
  oval(arm, pine, 0, -.506, 0, .13, .145, .135)
  oval(arm, pine, 0, -.48, .126, .062, .09, .07)
  return { coat: coat.merge(), head: head.merge(), cap: cap.merge(), leg: leg.merge(), arm: arm.merge() }
}
