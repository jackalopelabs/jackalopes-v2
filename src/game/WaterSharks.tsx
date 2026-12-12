import type { Grouch } from './mountain-grouch'
import { SharkKisses } from './SharkKisses'
import type { Santa } from './sneaky-santa'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { TerrainLevelDocument } from './terrain/level-document'
import { caveLayout } from './adventure-caves'
import { useCaveAtmosphere } from './CaveAtmosphere'
import { danceShark } from './shark-dance'
import { lifeguardMotion } from './cave-lifeguard'
import { adventureCombatState } from './adventure-combat-state'
import { isAdventureObjectDestroyed, registerAdventureDestructible, refreshAdventureDestructions } from './adventure-destructibles'
import { KISS_PAUSE_MS, SHARK_SPEED, createSharkKissGate, createSharkPeer, type Shark, type SharkSwimmer } from './water-sharks'

type Network = { sendMessage(message: unknown): unknown; on(event: string, fn: (event: unknown) => void): unknown;
  off(event: string, fn: (event: unknown) => void): unknown; isReadyToSend?(): boolean }
type Props = { level: TerrainLevelDocument; santa?: Santa; grouch?: Grouch; network?: Network | false;
  sample?: () => SharkSwimmer; onKiss?: (shark: number) => void }

type AddPiece = (g: THREE.BufferGeometry, color: string) => void
function coloredGeometry(build: (add: AddPiece) => void) {
  const pieces: THREE.BufferGeometry[] = []
  const add = (g: THREE.BufferGeometry, color: string) => {
    const geometry = g.index ? g.toNonIndexed() : g
    if (geometry !== g) g.dispose()
    const c = new THREE.Color(color)
    geometry.deleteAttribute('uv')
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geometry.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat(), 3))
    pieces.push(geometry)
  }
  build(add)
  const geometry = mergeGeometries(pieces, false)!
  pieces.forEach(g => g.dispose())
  return geometry
}

function sharkGeometry(add: AddPiece) {
  const body = new THREE.SphereGeometry(1, 16, 10); body.scale(.66, .55, 2)
  add(body, '#55acc4')
  const belly = new THREE.SphereGeometry(1, 18, 10); belly.scale(.58, .29, 1.7); belly.translate(0, -.29, .12)
  add(belly, '#eafff8')
  const triangles = new THREE.BufferGeometry()
  triangles.setAttribute('position', new THREE.Float32BufferAttribute([
    0,.35,.1, 0,1.65,-.55, 0,.35,-1.1,
    -.4,-.12,.5, -1.9,-.28,-.8, -.42,-.14,-.6,
    .4,-.12,.5, .42,-.14,-.6, 1.9,-.28,-.8,
    0,.05,-1.7, 0,1.25,-2.85, 0,-.05,-2.45,
    0,-.05,-1.7, 0,-.05,-2.45, 0,-.85,-2.75,
  ], 3)); triangles.computeVertexNormals(); add(triangles, '#3283a3')
  for (const side of [-1, 1]) {
    const eye = new THREE.SphereGeometry(.155, 12, 9); eye.translate(side * .4, .115, 1.45); add(eye, '#101e2a')
    const glint = new THREE.SphereGeometry(.05, 8, 6); glint.translate(side * .484, .18, 1.55); add(glint, '#f1ffff')
    const cheek = new THREE.SphereGeometry(1, 12, 8)
    cheek.scale(.057, .078, .17).rotateY(-side * .29).translate(side * .487, -.092, 1.24)
    add(cheek, '#ff86af')
    for (let i = 0; i < 3; i++) {
      const gill = new THREE.BoxGeometry(.016, .26, .045); gill.rotateZ(side * -.22); gill.translate(side * .65, .02, .55 - i * .18); add(gill, '#284855')
    }
  }
  const smile = new THREE.CatmullRomCurve3([-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map(t => {
    const x = .4 * t, y = -.2 + .16 * t * t
    return new THREE.Vector3(x, y, 2 * Math.sqrt(1 - (x / .66) ** 2 - (y / .55) ** 2))
  }))
  add(new THREE.TubeGeometry(smile, 24, .038, 6), '#392339')
}

// One draw per headset, with each shark's neon color tinting the white trim.
function headphones(add: AddPiece) {
  add(new THREE.TorusGeometry(.66, .09, 8, 24, Math.PI).translate(0, .04, .87), '#292547')
  add(new THREE.TorusGeometry(.67, .035, 6, 24, Math.PI).translate(0, .04, .96), '#ffffff')
  for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(.343, .343, .31, 20).rotateZ(Math.PI / 2).translate(side * .658, .025, .87), '#312c58')
    add(new THREE.TorusGeometry(.26, .055, 6, 20).rotateY(Math.PI / 2).translate(side * .82, .025, .87), '#ffffff')
    for (let i = -1; i <= 1; i++) {
      add(new THREE.BoxGeometry(.04, i ? .15 : .29, .047).translate(side * .82, .025, .87 + i * .096), '#ffffff')
    }
  }
}

const trims = ['#ff61c9', '#3bffed', '#ffce42', '#ac8bff']

export function WaterSharks({ level, network, sample, onKiss, santa, grouch }: Props) {
  const atmosphere = useCaveAtmosphere()
  const water = caveLayout(level).waterLevel
  const manager = useRef<Network>()
  const peer = useMemo(() => createSharkPeer(level, `shark-${Date.now()}-${Math.random().toString(36).slice(2)}`, event => {
    if (manager.current?.isReadyToSend?.() !== false) manager.current?.sendMessage({ type: 'game_event', event })
  }, santa, grouch), [level, santa, grouch])
  const homes = useMemo(() => peer.sharks.map(s => ({ ...s })), [peer])
  const displayed = useMemo(() => peer.sharks.map(s => ({ ...s })), [peer])
  const kissGate = useMemo(createSharkKissGate, [peer])
  const geometry = useMemo(() => coloredGeometry(sharkGeometry), [])
  const headset = useMemo(() => coloredGeometry(headphones), [])
  const phones = useRef<(THREE.Mesh | null)[]>([])
  const pools = useRef<(THREE.Mesh | null)[]>([])
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5,
    metalness: .08, side: THREE.DoubleSide, emissive: '#31556a', emissiveIntensity: .3 }), [])
  const time = useMemo(() => ({ value: 0 }), [])
  const beat = useMemo(() => ({ value: 0 }), [])
  const disco = useMemo(() => {
    const m = material.clone()
    m.emissive.set('#27748a')
    m.emissiveIntensity = .72
    m.onBeforeCompile = shader => {
      shader.uniforms.sharkBeat = beat
      shader.vertexShader = 'uniform float sharkBeat;\n' + shader.vertexShader
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float wave = sin(sharkBeat * 3.14159265);
        transformed.x += wave * .54 * smoothstep(.7, 2.7, -position.z);
        float fin = smoothstep(.67, 1.89, abs(position.x));
        transformed.y += fin * (.42 + .74 * wave * sign(position.x));
        transformed.x -= fin * .32 * wave * wave * sign(position.x);`)
    }
    m.customProgramCacheKey = () => 'party-shark-fins-v1'
    return m
  }, [material, beat])
  useEffect(() => () => { disco.dispose(); headset.dispose() }, [disco, headset])
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const deaths = useRef<number[]>([])
  const cueUntil = useRef(0), [notice, setNotice] = useState<string | null>(null)
  const cue = useRef<THREE.Group>(null)
  const lastFrame = useRef(0)
  const sampleRef = useRef(sample); sampleRef.current = sample
  useEffect(() => {
    const respawn = (i: number) => {
      Object.assign(displayed[i], homes[i], { dead: false })
      Object.assign(peer.sharks[i], homes[i], { dead: false, kissUntil: 0, gulpUntil: 0, returnUntil: performance.now() / 1000 + 3 })
      deaths.current[i] = 0
    }
    const unregister = displayed.map((shown, i) => {
      const id = `water-shark-${shown.id}`
      return registerAdventureDestructible(id, {
        radius: 1.65,
        respawn: () => respawn(i),
        position: () => shown.dead || isAdventureObjectDestroyed(id) || !lastFrame.current
          ? null : meshes.current[i]?.position ?? null,
        destroy: () => {
          if (shown.dead) return
          shown.dead = true; peer.sharks[i].dead = true
          deaths.current[i] = performance.now()
          const player = window.__localPlayerPosition
          const mesh = meshes.current[i]
          if (mesh) mesh.userData.fallFrom = mesh.position.y
          if (lastFrame.current && player && mesh && mesh.position.distanceTo(player) < 30) {
            cueUntil.current = performance.now() + 2000; setNotice('Shark down!')
          }
        },
      })
    })
    const reset = () => {
      deaths.current = []
      displayed.forEach((_, i) => respawn(i))
    }
    window.addEventListener('jackalopesRoundReset', reset)
    return () => { unregister.forEach(remove => remove()); window.removeEventListener('jackalopesRoundReset', reset) }
  }, [displayed, peer, homes])
  useEffect(() => {
    material.onBeforeCompile = shader => {
      shader.uniforms.sharkTime = time
      shader.vertexShader = 'uniform float sharkTime;\n' + shader.vertexShader
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.x += sin(sharkTime * 4.6 + position.z * 2.2) * .3 * smoothstep(.7, 2.7, -position.z);`)
    }
    material.customProgramCacheKey = () => 'water-shark-tail-v1'
    return () => { geometry.dispose(); material.dispose() }
  }, [geometry, material, time])
  useEffect(() => {
    kissGate.reset(performance.now())
    let bound: Network | undefined
    const receive = (event: unknown) => {
      peer.receive(event, performance.now())
    }
    const bind = () => {
      const next = network === false ? undefined : network || window.connectionManager
      if (next === bound) return
      bound?.off('game_event', receive); bound = next; manager.current = next
      peer.reset(); kissGate.reset(performance.now())
      bound?.on('game_event', receive)
    }
    const reset = () => { peer.reset(); kissGate.reset(performance.now()); kissGate.protect(performance.now()) }
    const visibility = () => { kissGate.reset(performance.now()); lastFrame.current = 0 }
    bind(); const timer = setInterval(bind, 750)
    window.addEventListener('player_respawned', reset)
    window.addEventListener('jackalopesRoundReset', reset)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      clearInterval(timer); bound?.off('game_event', receive); manager.current = undefined; peer.reset()
      window.removeEventListener('player_respawned', reset); window.removeEventListener('jackalopesRoundReset', reset)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [peer, network, kissGate])
  useFrame(({ camera }, delta) => {
    const now = performance.now(), visible = document.visibilityState === 'visible'
    const paused = !lastFrame.current || now - lastFrame.current > 250
    lastFrame.current = now
    if (paused) kissGate.reset(now)
    const source = sampleRef.current?.() ?? {
      x: lifeguardMotion.x, y: lifeguardMotion.y, z: lifeguardMotion.z,
      enabled: lifeguardMotion.enabled && now - lifeguardMotion.at < 250,
      swimming: lifeguardMotion.swimming, riding: lifeguardMotion.riding,
      immune: kissGate.resting(now) || Date.now() < adventureCombatState.immuneUntil,
    }
    refreshAdventureDestructions()
    const wallTime = Date.now()
    const clock = atmosphere?.dance, still = !!atmosphere?.reducedMotion
    peer.step(source, now, paused ? 0 : delta, visible, wallTime, clock?.active)
    time.value = now / 1000
    beat.value = still ? 0 : clock?.beat ?? 0
    const dt = Math.min(.05, Math.max(0, delta))
    for (let i = 0; i < peer.sharks.length; i++) {
      const state = peer.sharks[i], shown = displayed[i], mesh = meshes.current[i]
      if (!mesh) continue
      // Snapshot interpolation has the same absolute speed cap as the simulator.
      const dx = state.x - shown.x, dy = state.y - shown.y, dz = state.z - shown.z, length = Math.hypot(dx, dy, dz)
      const amount = length > .00001 ? Math.min(1, SHARK_SPEED * dt / length) : 0
      shown.x += dx * amount; shown.y += dy * amount; shown.z += dz * amount
      const pool = pools.current[i]
      if (pool) pool.visible = !shown.dead && state.party > .92
      if (shown.dead) {
        const progress = Math.min(1, (now - (deaths.current[i] ?? now)) / 800)
        mesh.visible = progress < 1
        mesh.rotation.z = progress * Math.PI
        mesh.position.y = (mesh.userData.fallFrom ?? shown.y) - progress * .7
        continue
      }
      mesh.visible = true
      const returning = state.party < shown.party
      shown.party = state.party
      const gear = phones.current[i]
      if (gear) {
        gear.visible = state.party > .6
        gear.scale.setScalar(THREE.MathUtils.smoothstep(state.party, .6, .8))
      }
      mesh.material = state.party >= .8 ? disco : material
      if (clock && shown.party > 0) {
        danceShark(mesh, shown, water, clock, still, dt, returning)
        if (pool?.visible) {
          pool.position.set(mesh.position.x, water + 3.04, mesh.position.z)
          pool.scale.setScalar(THREE.MathUtils.smoothstep(state.party, .92, 1) * (still ? 1 : 1 + .18 * clock.pulse))
        }
        continue
      }
      shown.heading = state.heading
      mesh.position.set(shown.x, shown.y, shown.z)
      const remaining = Math.max(0, (state.kissUntil ?? 0) * 1000 - now)
      const nuzzle = Math.sin(Math.PI * Math.min(1, remaining / KISS_PAUSE_MS))
      const hit = grouch?.raid?.defeat
      const gulp = hit?.shark === i ? Math.sin(Math.PI * THREE.MathUtils.clamp((wallTime - hit.at) / 850, 0, 1)) : 0
      mesh.rotation.set(-.22 * nuzzle - .39 * gulp, shown.heading, .11 * nuzzle + .25 * gulp, 'YXZ')
      mesh.position.y += .29 * nuzzle + .27 * gulp
      mesh.scale.set(1 + .32 * gulp, 1 + .08 * nuzzle + .4 * gulp, 1 + .13 * nuzzle)
    }
    if (cue.current) {
      cue.current.position.copy(camera.position)
      cue.current.quaternion.copy(camera.quaternion)
      cue.current.translateZ(-1)
    }
    if (notice && now > cueUntil.current) setNotice(null)
    if (!visible || paused) return
    const id = kissGate.tryKiss(level, displayed, source, now, peer.fresh(now))
    if (id === null) return
    cueUntil.current = now + 2100
    setNotice('Mwah! Shark kisses!')
    peer.kiss(id, now)
    onKiss?.(id)
  })
  return <group name="water-sharks" userData={{ holographicSkip: true }}>
    {displayed.map((shark, i) => shark.kind === 'cave' && <mesh key={shark.id}
      ref={el => { pools.current[i] = el }} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={() => {}}>
      <planeGeometry args={[2.9, 2.9]} />
      <shaderMaterial transparent depthWrite={false} toneMapped={false} uniforms={{ trim: { value: new THREE.Color(trims[i]) } }}
        vertexShader={`varying vec2 vUv;
          void main(){vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);}`}
        fragmentShader={`varying vec2 vUv; uniform vec3 trim;
          void main(){
            float r = length(vUv - .5);
            float rim = 1. - smoothstep(.005,.022,abs(r - .38));
            gl_FragColor = vec4(trim, .62 * rim + .44 * (1. - smoothstep(.08,.5,r)));
            #include <colorspace_fragment>
          }`} />
    </mesh>)}
    {displayed.map((shark: Shark, i: number) => <mesh key={shark.id} ref={el => { meshes.current[i] = el }}
      name={`water-shark-${shark.id}`} geometry={geometry} material={material} dispose={null} frustumCulled={false}>
      {shark.kind === 'cave' && <mesh ref={el => { phones.current[i] = el }} name="shark-headphones" geometry={headset} visible={false}>
        <meshBasicMaterial vertexColors toneMapped={false} color={trims[i]} />
      </mesh>}
    </mesh>)}
    <SharkKisses sharks={peer.sharks} displayed={displayed} />
    <group ref={cue}>{notice && <Html fullscreen calculatePosition={(_object, _camera, size) => [size.width / 2, size.height / 2]}
      style={{ pointerEvents: 'none' }} zIndexRange={[26, 0]}>
      <div role="status" style={{ position: 'absolute', bottom: '22%', left: '50%', transform: 'translateX(-50%)',
        whiteSpace: 'nowrap', background: '#162946ed', color: '#fff0f7', border: '2px solid #ff91c2', borderRadius: 22,
        padding: '9px 16px', font: 'bold 15px sans-serif' }}>🦈 {notice} {notice.startsWith('Mwah') && '💕'}</div>
    </Html>}</group>
  </group>
}
