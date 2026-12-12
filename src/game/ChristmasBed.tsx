import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Decorations, Garland } from './Christmas'
import type { BedOwner } from './bedside-lamps'

const cream = '#fff4db', gold = '#ffc354', berry = '#da203f'

/** Draw the two fabric patterns once, keeping the rounded seams of the original bedding. */
function fabric(pink: boolean, throwBlanket: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = throwBlanket ? 256 : 384
  const ctx = canvas.getContext('2d')!
  const accent = pink ? '#ac164d' : '#103949'
  const pale = pink ? '#ffe1ed' : '#91ded3'
  const ground = pink ? '#ed93b2' : '#208489'
  ctx.fillStyle = throwBlanket ? accent : ground
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  function snowflake(x: number, y: number, size: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    ctx.strokeStyle = cream
    ctx.lineWidth = .105
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      ctx.moveTo(0, 0); ctx.lineTo(0, -1)
      ctx.moveTo(-.26, -.79); ctx.lineTo(0, -.53); ctx.lineTo(.26, -.79)
      ctx.rotate(Math.PI / 3)
    }
    ctx.stroke()
    ctx.restore()
  }
  function tree(x: number, y: number) {
    ctx.fillStyle = cream
    ctx.fillRect(x - 7, y + 19, 14, 35)
    for (let i = 0; i < 3; i++) {
      const width = 26 + 9 * i, top = y - 53 + 22 * i
      ctx.beginPath()
      ctx.moveTo(x, top); ctx.lineTo(x + width, top + 46); ctx.lineTo(x - width, top + 46)
      ctx.fill()
    }
    ctx.fillStyle = gold
    ctx.beginPath(); ctx.arc(x, y - 53, 8, 0, 2 * Math.PI); ctx.fill()
  }
  if (throwBlanket) {
    for (const y of [31, 225]) {
      ctx.fillStyle = cream
      for (const dy of [-18, 14]) ctx.fillRect(0, y + dy, 768, 4)
      for (let x = 0; x < 768; x += 24) {
        ctx.save()
        ctx.translate(x, y); ctx.rotate(Math.PI / 4)
        ctx.fillStyle = x % 48 ? pale : gold
        ctx.fillRect(-6, -6, 12, 12); ctx.restore()
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = 60 + i * 108
      if (i % 2) snowflake(x, 128, 52)
      else if (!pink) tree(x, 128)
      else {
        ctx.fillStyle = pale
        ctx.beginPath(); ctx.moveTo(x, 171)
        ctx.bezierCurveTo(x - 93, 104, x - 24, 62, x, 103)
        ctx.bezierCurveTo(x + 24, 62, x + 93, 104, x, 171)
        ctx.fill()
      }
    }
  } else {
    for (let i = 0; i < 24; i++) {
      const x = 48 + (i % 8) * 96, y = 74 + Math.floor(i / 8) * 123
      if (i % 2 === Math.floor(i / 8) % 2) snowflake(x, y, 29)
      else {
        ctx.fillStyle = pale
        ctx.fillRect(x - 4, y - 13, 8, 26); ctx.fillRect(x - 13, y - 4, 26, 8)
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function bedDecor(pink: boolean) {
  const decor = new Decorations()
  const half = pink ? 1.13 : 1.37, top = pink ? 1.92 : 1.98, back = pink ? -1.53 : -1.67
  const ribbon = pink ? '#ef245c' : '#c91933'
  const green = ['#105341', '#197250', '#23825a']
  const bulbs = pink ? ['#ff5b8f', '#ffe68c', '#ffb7dc'] : ['#ffc749', '#82ffde', '#ff6744']
  function oval(color: string, x: number, y: number, z: number, w: number, h = w, d = w, tilt = 0) {
    decor.add(new THREE.SphereGeometry(1, 12, 8).scale(w, h, d).rotateZ(tilt).translate(x, y, z), color)
  }
  // Two loops of fir boughs around a satin bow, with striped bedposts and brass finials.
  for (const side of [-1, 1]) {
    const x = side * half
    decor.add(new THREE.CylinderGeometry(.074, .074, 1.46, 12).translate(x, top - .49, back), cream)
    for (let i = 0; i < 9; i++) {
      decor.add(new THREE.CylinderGeometry(.077, .077, .083, 12).translate(x, top + .18 - i * .16, back), ribbon)
    }
    oval(gold, x, top + .265, back, .112)
    for (let i = 0; i <= 18; i++) {
      const u = i / 18, dx = x * u, y = top + .14 - .23 * Math.sin(Math.PI * u)
      for (const sign of [-1, 1]) {
        oval(green[(i + sign + 1) % 3], dx, y + .042 * sign, back + .052, .052, .131, .066, side * sign * .85)
      }
      if (i % 3 === 1) decor.bulb(new THREE.Vector3(dx, y, back + .125), .036, bulbs[(i - 1) / 3 % 3])
      if (i % 6 === 3) oval(i === 9 ? gold : ribbon, dx, y - .09, back + .09, .073)
    }
    oval(ribbon, side * .132, top + .161, back + .151, .16, .116, .08, side * .32)
    decor.add(new THREE.BoxGeometry(.109, .248, .036).rotateZ(side * .48)
      .translate(side * .093, top + .001, back + .144), ribbon)
  }
  oval(gold, 0, top + .126, back + .212, .078)
  // A soft scalloped fringe at the foot of the throw.
  for (let i = -8; i <= 8; i++) {
    oval(cream, i * (pink ? .124 : .152), pink ? 1 : 1.113, pink ? 1.42 : 1.576, .051, .066, .049)
  }

  // Match the toy to the bed and leave the heart and lumbar pillows visible.
  const cx = pink ? -.688 : .828, cy = pink ? 1.425 : 1.522, cz = pink ? -.803 : -.92
  const fur = pink ? '#fff6eb' : '#bf6c37', scarf = pink ? '#e31955' : '#bf102f'
  const ink = '#251827'
  function plush(color: string, x: number, y: number, z: number, w: number, h = w, d = w, tilt = 0) {
    oval(color, cx + x, cy + y, cz + z, w, h, d, tilt)
  }
  plush(fur, 0, -.235, 0, .17, .189, .145)
  plush(fur, 0, .031, 0, .236, .213, .198)
  plush(scarf, 0, -.135, 0, .19, .061, .162)
  plush(scarf, .069, -.224, .13, .045, .117, .033, .28)
  for (const s of [-1, 1]) {
    plush(fur, s * .157, -.21, .051, .067, .111, .068, s * .53)
    plush(fur, s * .111, -.347, .098, .083, .071, .093)
    plush(ink, s * .093, .054, .184, .026, .036, .019)
    plush(cream, s * .093 + .007, .068, .2, .008)
    if (pink) {
      plush(fur, s * .15, .26, -.02, .064, .202, .052, -s * .4)
      plush('#ff87ad', s * .153, .263, .017, .033, .146, .023, -s * .4)
      plush('#ff92ad', s * .138, -.006, .162, .04, .021, .012)
    } else {
      plush(fur, s * .21, .133, -.01, .061, .124, .057, -s * .98)
      plush('#ffb790', s * .222, .14, .03, .03, .075, .032, -s * .98)
      plush('#6d3822', s * .119, .261, -.056, .031, .16, .034, -s * .32)
      plush('#6d3822', s * .17, .286, -.056, .026, .09, .028, -s * .9)
    }
  }
  if (pink) {
    plush('#f0698b', 0, .003, .201, .031, .02, .019)
    decor.add(new THREE.ConeGeometry(.127, .22, 14).rotateZ(-.33).translate(cx + .027, cy + .302, cz + .095), berry)
    plush(cream, 0, .208, .095, .145, .042, .122)
    plush(cream, .071, .414, .095, .05)
  } else {
    plush('#ffe0b6', 0, -.022, .163, .12, .089, .079)
    decor.bulb(new THREE.Vector3(cx, cy, cz + .24), .046, '#ff2435')
  }
  return decor.finish()
}

export function ChristmasBed({ owner }: { owner: BedOwner }) {
  const pink = owner === 'everly'
  const geometry = useMemo(() => bedDecor(pink), [pink])
  const duvet = useMemo(() => fabric(pink, false), [pink])
  const blanket = useMemo(() => fabric(pink, true), [pink])
  useEffect(() => () => { duvet.dispose(); blanket.dispose() }, [duvet, blanket])
  return <group name={owner + '-christmas-bedding'}>
    <Garland geometry={geometry} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, pink ? .974 : 1.064, .08]}>
      <planeGeometry args={pink ? [1.98, 1.065] : [2.42, 1.23]} />
      <meshStandardMaterial map={duvet} roughness={1} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, pink ? 1.054 : 1.184, pink ? 1.02 : 1.13]}>
      <planeGeometry args={pink ? [2.09, .685] : [2.575, .78]} />
      <meshStandardMaterial map={blanket} roughness={1} />
    </mesh>
  </group>
}
