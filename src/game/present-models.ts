import * as THREE from 'three'
import { ColoredParts } from './colored-parts'
import type { Present } from './christmas-presents'

export function wrappedBox({ width, height, wrap, ribbon }: { width: number; height: number; wrap: string; ribbon: string }) {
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
  const moving = new ColoredParts()
  function oval(color: string, x: number, y: number, z: number, w: number, h = w, d = w, tilt = 0, parts = model) {
    const segments = Math.max(w, h, d) < .14 ? 10 : 16
    parts.add(new THREE.SphereGeometry(1, segments, Math.floor(segments * .75)).scale(w, h, d).rotateZ(tilt).translate(x, y, z), color)
  }
  function disk(color: string, radius: number, thickness: number, y: number, parts = model) {
    parts.add(new THREE.CylinderGeometry(radius, radius, thickness, 24).translate(0, y, 0), color)
  }
  function grin(y: number, z: number) {
    oval(ink, 0, y, z, .091, .076, .027)
    oval('#ff759e', 0, y - .032, z + .019, .055, .029, .013)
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
    case 'axolotl': {
      // A tiny monarch with feathery gills and a crown that can't keep up.
      const pink = '#ff9fbe'
      oval(pink, 0, -.25, 0, .285, .35, .26)
      oval('#ffe4d7', 0, -.27, .113, .216, .278, .18)
      oval(pink, 0, .15, 0, .5, .37, .36)
      for (const side of [-1, 1]) {
        for (const i of [-1, 0, 1]) {
          oval('#fe336e', side * (i ? .53 : .59), .16 + i * .22, -.04, .237, .085, .073, side * i * .87)
          oval('#ff92ac', side * (i ? .53 : .59), .16 + i * .22, .022, .159, .026, .02, side * i * .87)
        }
        oval('#fc517b', side * .305, .077, .282, .087, .041, .022)
        oval(pink, side * .32, -.21, .09, .091, .168, .09, -side * .92)
        oval(pink, side * .182, -.526, .123, .116, .096, .137)
      }
      eyes(.207, .185, .325)
      grin(.096, .353)
      disk(gold, .21, .102, 0, moving)
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3
        moving.add(new THREE.ConeGeometry(.102, .2, 5).translate(0, .137, .154).rotateY(angle), gold)
        oval('#04cace', .154 * Math.sin(angle), .23, .154 * Math.cos(angle), .041, .041, .041, 0, moving)
      }
      break
    }
    case 'octopus': {
      // Eight arms, one pizza.
      const plum = '#ad71f4'
      oval(plum, 0, .01, 0, .429, .409, .399)
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) * Math.PI / 4
        const reach = i === 6 ? .59 : .39
        model.add(new THREE.SphereGeometry(1, 12, 8).scale(.13, .127, reach * .76)
          .rotateX(i === 6 ? -.38 : .22).translate(0, i === 6 ? -.14 : -.322, reach).rotateY(a), plum)
        oval('#f9a9dc', Math.sin(a) * reach * 1.6, i === 6 ? -.062 : -.45, Math.cos(a) * reach * 1.6, .07)
      }
      eyes(.171, .044, .37)
      grin(-.073, .389)
      disk(white, .259, .204, .421)
      for (const i of [-1, 0, 1]) oval(white, i * .208, i ? .56 : .623, 0, .184, .167, .235)
      disk('#d87b28', .353, .066, 0, moving)
      disk('#ffcc45', .31, .028, .037, moving)
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * .4
        oval(red, .209 * Math.sin(a), .056, .209 * Math.cos(a), .064, .012, .064, 0, moving)
      }
      break
    }
    case 'pancakes': {
      for (const y of [-.27, -.085, .10, .285]) {
        disk('#ed9d43', .477, .145, y)
        model.add(new THREE.TorusGeometry(.438, .079, 8, 24).rotateX(Math.PI / 2).translate(0, y, 0), '#ffc66c')
      }
      oval('#ae4619', 0, .362, 0, .514, .045, .514)
      for (const [x, length] of [[-.37, .15], [-.07, .105], [.325, .205]]) {
        oval('#ae4619', x, .371 - length, Math.sqrt(.51 ** 2 - x ** 2), .061, length + .025, .059)
      }
      eyes(.185, .038, .48)
      grin(-.093, .51)
      for (const side of [-1, 1]) {
        oval(red, side * .242, -.423, .11, .158, .106, .206)
        oval(white, side * .583, -.047, 0, .105, .133, .107, -side * .5)
      }
      moving.add(new THREE.BoxGeometry(.33, .128, .284), '#ffe651')
      break
    }
    case 'kittycorn': {
      const rainbow = ['#ff4a9d', '#ff9234', gold, '#41edb5', '#60bcff', '#bc7eff']
      oval(white, 0, -.264, 0, .325, .324, .302)
      oval('#ffaaca', 0, -.27, .199, .206, .23, .153)
      oval(white, 0, .164, .05, .454, .395, .373)
      for (const side of [-1, 1]) {
        model.add(new THREE.ConeGeometry(.164, .36, 8).rotateZ(-side * .29).translate(side * .298, .48, .06), white)
        model.add(new THREE.ConeGeometry(.094, .224, 8).rotateZ(-side * .29).translate(side * .309, .484, .147), '#ff8ac8')
        oval(white, side * .35, -.199, .1, .119, .188, .116, -side * .89)
        oval(white, side * .19, -.514, .14, .136, .128, .146)
        oval('#ff7aaa', side * .278, .096, .34, .071, .04, .02)
        for (const i of [-1, 1]) oval(ink, side * .414, .082 + i * .05, .27, .126, .011, .01, side * i * .17)
      }
      eyes(.17, .21, .399)
      grin(.068, .411)
      oval('#fe739f', 0, .144, .43, .05, .032, .036)
      model.add(new THREE.ConeGeometry(.122, .445, 12).translate(0, .71, .133), gold)
      rainbow.forEach((color, i) => {
        oval(color, (i - 2.5) * .066, .498 + .034 * Math.sin(i), .227, .063, .102, .08, -.35)
        oval(color, .26 + .081 * i, -.406 + .022 * i * i, -.2, .129)
        moving.add(new THREE.OctahedronGeometry(.066).scale(1, 1.65, 1).translate(0, .1, .859).rotateY(i * Math.PI / 3), color)
      })
      break
    }
    case 'penguin': {
      const navy = '#27365b'
      oval(navy, 0, -.094, 0, .387, .482, .351)
      oval(white, 0, -.147, .137, .295, .377, .24)
      oval(navy, 0, .234, 0, .356)
      for (const side of [-1, 1]) {
        oval(white, side * .126, .214, .215, .175, .213, .134)
        oval(navy, side * .452, -.049, 0, .121, .313, .116, -side * .94)
        oval('#ff952f', side * .185, -.498, .152, .166, .085, .21)
        model.add(new THREE.CylinderGeometry(.142, .142, .54, 12).translate(side * .388, -.084, -.192), red)
        oval('#a1eaff', side * .388, .197, -.192, .141, .16, .141)
        model.add(new THREE.CylinderGeometry(.101, .138, .123, 12).translate(side * .388, -.405, -.192), ink)
        for (const inner of [false, true]) {
          moving.add(new THREE.ConeGeometry(inner ? .082 : .123, inner ? .36 : .542, 9)
            .rotateX(Math.PI).translate(side * .388, inner ? -.19 : -.271, inner ? -.119 : -.192), inner ? '#fff580' : '#ff6c1c')
        }
      }
      eyes(.14, .254, .345)
      oval('#ff981b', 0, .14, .379, .117, .056, .117)
      model.add(new THREE.TorusGeometry(.305, .056, 8, 24).rotateX(Math.PI / 2).translate(0, .438, 0), '#12c9d7')
      oval('#11a1cb', 0, .49, 0, .314, .186, .314)
      oval(white, 0, .693, 0, .103)
      break
    }
    case 'saucer': {
      const lime = '#98e847'
      oval(lime, 0, .158, 0, .374, .358, .324)
      for (const side of [-1, 1]) {
        oval(lime, side * .215, .493, 0, .026, .192, .026, -side * .48)
        oval('#ff59a6', side * .308, .661, 0, .077)
        oval(ink, side * .172, .224, .264, .105, .129, .061, -side * .41)
        oval(white, side * .172 + .021, .274, .315, .024)
      }
      grin(.074, .32)
      oval('#6f4ca7', 0, -.205, 0, .583, .229, .583)
      oval('#64ffff', 0, -.394, 0, .31, .094, .31)
      oval('#8dbbff', 0, -.117, 0, .77, .137, .77, 0, moving)
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6
        oval([gold, '#fe4492', '#60ffec'][i % 3], .747 * Math.sin(a), -.117, .747 * Math.cos(a), .065, .057, .065, 0, moving)
      }
      break
    }
    case 'banana': {
      // Build a curved banana around a single smooth spine.
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(.238, -.44, 0),
        new THREE.Vector3(-.386, -.14, 0), new THREE.Vector3(.133, .62, 0))
      model.add(new THREE.TubeGeometry(curve, 20, .217, 14), gold)
      oval(gold, .238, -.44, 0, .215, .173, .211)
      oval(gold, .133, .62, 0, .217, .169, .214)
      oval('#89502b', .221, .794, 0, .068, .136, .065, -.421)
      eyes(.111, .155, .189)
      grin(.023, .222)
      model.add(new THREE.TorusGeometry(.317, .043, 8, 24, Math.PI).translate(.027, .272, .062), ink)
      for (const side of [-1, 1]) {
        oval(ink, .027 + side * .276, .245, .056, .089, .166, .152)
        oval('#ed309a', .027 + side * .326, .245, .056, .068, .131, .145)
        oval(ink, side * .277, -.134, .014, .043, .189, .045, -side * 1.17)
        oval(white, side * .426, -.077, .014, .101)
      }
      disk(ink, .563, .082, -.658, moving)
      disk('#fc3992', .278, .028, -.612, moving)
      for (const side of [-1, 1]) oval('#4afae7', side * .435, -.617, 0, .08, .016, .044, 0, moving)
      break
    }
    case 'dino': {
      const mint = '#4bd497', pink = '#ff66a9'
      oval(mint, 0, -.114, 0, .291, .376, .282)
      oval('#fff1ab', 0, -.132, .123, .228, .29, .194)
      oval(mint, 0, .335, 0, .41, .343, .326)
      for (let i = -1; i <= 1; i++) {
        model.add(new THREE.ConeGeometry(.1, .209, 6).rotateZ(-i * .51).translate(i * .226, .716 - .067 * i * i, -.047), '#ff9262')
      }
      eyes(.191, .414, .29)
      oval(ink, 0, .106, .327, .236, .124, .128)
      oval(pink, 0, .063, .404, .143, .051, .071)
      oval('#87efad', 0, .232, .32, .354, .144, .221)
      for (const side of [-1, 1]) {
        oval('#246964', side * .118, .251, .526, .033, .025, .021)
        model.add(new THREE.ConeGeometry(.043, .103, 6).rotateX(Math.PI).translate(side * .159, .109, .447), white)
        oval(mint, side * .348, -.069, .024, .079, .187, .08, -side * 1.02)
        oval(mint, side * .181, -.46, 0, .094, .205, .093, side * .32)
        oval(pink, side * .234, -.587, .053, .116, .099, .15)
      }
      for (let i = 0; i < 12; i++) {
        moving.add(new THREE.SphereGeometry(1, 12, 8).scale(.118, .062, .25).rotateX(.32)
          .translate(0, -.312, .317).rotateY(i * Math.PI / 6), i % 2 ? pink : '#ffacd5')
      }
      break
    }
  }
  return { body: model.merge(), accessory: moving.mergeIfPresent() }
}
