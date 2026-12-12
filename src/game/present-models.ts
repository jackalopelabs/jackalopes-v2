import * as THREE from 'three'
import { ColoredParts } from './colored-parts'
import type { Present } from './christmas-presents'

export function wrappedBox({ width, height, wrap, ribbon }: Present) {
  const box = new ColoredParts(), lid = new ColoredParts()
  const depth = height - .13
  // Four walls leave a real opening below the bow.
  box.add(new THREE.BoxGeometry(width, .04, width).translate(0, .02, 0), wrap)
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2
    box.add(new THREE.BoxGeometry(width, depth, .045).translate(0, depth / 2, width / 2 - .0225).rotateY(angle), wrap)
    box.add(new THREE.BoxGeometry(.13, depth, .01).translate(0, depth / 2, width / 2).rotateY(angle), ribbon)
  }
  lid.add(new THREE.BoxGeometry(width + .055, .14, width + .055).translate(0, -.07, 0), wrap)
  for (const angle of [0, Math.PI / 2]) {
    lid.add(new THREE.BoxGeometry(.13, .15, width + .065).rotateY(angle).translate(0, -.07, 0), ribbon)
  }
  for (const side of [-1, 1]) {
    lid.add(new THREE.TorusGeometry(.115, .034, 5, 12).scale(1.4, .68, 1)
      .rotateZ(side * .52).translate(side * .13, .1, 0), ribbon)
  }
  return { box: box.merge(), lid: lid.merge() }
}

const ink = '#21152c', white = '#fff9ed', red = '#ec2244', gold = '#ffc328'

export function surpriseToy(toy: Present['toy']) {
  const model = new ColoredParts()
  function oval(color: string, x: number, y: number, z: number, w: number, h = w, d = w, tilt = 0) {
    model.add(new THREE.SphereGeometry(1, 16, 12).scale(w, h, d).rotateZ(tilt).translate(x, y, z), color)
  }
  function eyes(spacing: number, y: number, z: number) {
    for (const side of [-1, 1]) {
      oval(ink, side * spacing, y, z, .06, .079, .045)
      oval(white, side * spacing + .013, y + .03, z + .037, .018)
    }
  }
  switch (toy) {
    case 'duck': {
      oval(gold, 0, -.2, 0, .49, .35, .45)
      oval(gold, 0, .2, .12, .38)
      for (const side of [-1, 1]) {
        oval('#ff9b1b', side * .46, -.14, 0, .15, .31, .2, -side * .82)
        oval('#ff8323', side * .22, -.5, .14, .19, .07, .25)
      }
      eyes(.155, .255, .46)
      oval('#ff751a', 0, .104, .49, .235, .075, .19)
      for (const side of [-1, 1]) oval(ink, side * .128, .153, .639, .145, .048, .04, -side * .26)
      model.add(new THREE.CylinderGeometry(.35, .35, .06, 20).translate(0, .535, .1), ink)
      model.add(new THREE.CylinderGeometry(.239, .2, .32, 20).translate(0, .7, .1), ink)
      model.add(new THREE.CylinderGeometry(.219, .211, .08, 20).translate(0, .61, .1), red)
      break
    }
    case 'pig': {
      oval('#ff90b3', 0, 0, 0, .49, .46, .46)
      for (const side of [-1, 1]) {
        model.add(new THREE.ConeGeometry(.165, .32, 8).rotateZ(-side * .38).translate(side * .3, .385, 0), '#f46096')
        for (let i = 0; i < 3; i++) {
          oval(white, side * (.64 - i * .04), .2 - i * .14, -.05, .115, .34 - i * .05, .09, -side * (.84 + i * .36))
        }
        oval('#e45180', side * .235, -.377, .17, .125, .145, .125)
        oval('#ff4679', side * .32, -.027, .34, .08, .05, .038)
      }
      eyes(.19, .09, .42)
      oval('#ff5387', 0, -.08, .45, .22, .14, .09)
      for (const side of [-1, 1]) oval('#8b264d', side * .085, -.076, .536, .035, .052, .022)
      model.add(new THREE.TorusGeometry(.29, .037, 8, 28).rotateX(Math.PI / 2).translate(0, .7, 0), gold)
      break
    }
    case 'snowbunny': {
      oval(white, 0, -.22, 0, .39, .39, .36)
      oval(white, 0, .27, 0, .337)
      for (const side of [-1, 1]) {
        oval(white, side * .185, .74, 0, .116, .34, .093, -side * .28)
        oval('#ff86ad', side * .19, .76, .065, .065, .25, .042, -side * .28)
        oval(white, side * .403, -.09, 0, .12, .22, .12, -side * .84)
        oval(white, side * .193, -.54, .16, .16, .107, .2)
      }
      eyes(.129, .323, .308)
      model.add(new THREE.ConeGeometry(.071, .32, 10).rotateX(Math.PI / 2).translate(0, .221, .46), '#ff7825')
      model.add(new THREE.TorusGeometry(.29, .091, 8, 24).rotateX(Math.PI / 2).translate(0, .04, 0), red)
      oval(red, .183, -.119, .33, .073, .236, .047, .22)
      for (const y of [-.145, -.326]) oval(ink, -.031, y, .35, .045)
      break
    }
    case 'pickle': {
      oval('#82cd38', 0, .015, 0, .34, .645, .33)
      for (const side of [-1, 1]) {
        oval('#599e23', side * .27, -.229, .128, .052)
        oval('#599e23', side * .305, .025, .098, .046)
        oval('#82cd38', side * .425, -.019, 0, .089, .267, .081, -side * .68)
        oval(red, side * .158, -.565, .11, .145, .108, .2)
        oval(ink, side * .155, .174, .305, .172, .132, .06)
        oval('#9feeff', side * .155, .203, .361, .016, .074, .011, -.64)
        oval(red, side * .097, -.165, .341, .107, .079, .04, side * .33)
      }
      oval(ink, 0, .2, .324, .321, .023, .025)
      oval(ink, 0, -.008, .33, .105, .068, .026)
      oval('#ff7993', 0, -.043, .348, .066, .029, .017)
      model.add(new THREE.ConeGeometry(.288, .5, 14).rotateZ(-.41).translate(.079, .664, 0), red)
      oval(white, 0, .46, 0, .334, .088, .326)
      oval(white, .196, .904, 0, .103)
      break
    }
  }
  return model.merge()
}
