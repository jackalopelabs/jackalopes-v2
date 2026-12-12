import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCaveAtmosphere } from './CaveAtmosphere'
import { FLOOR_X } from './party-dance'
import type { Show } from './party-dmx'
import { projectorTime, syncProjector } from './party-projector'
import movieUrl from '../assets/video/takedown.mp4'
import posterUrl from '../assets/video/takedown-poster.jpg'

const screenZ = -181.3
const width = 15.2, height = width * 9 / 16

function createPlayer() {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const movie = new THREE.VideoTexture(video)
  movie.colorSpace = THREE.SRGBColorSpace
  const poster = new THREE.TextureLoader().load(posterUrl)
  poster.colorSpace = THREE.SRGBColorSpace
  let url: string | undefined, loading = false, retryAt = 0, playAfter = 0
  const blocked = () => { playAfter = performance.now() + 1500 }
  const abort = new AbortController()
  // The game's static server sends whole files without byte ranges. A local
  // blob makes seeking reliable for late arrivals and for returning from a skip.
  async function load() {
    loading = true
    try {
      const response = await fetch(movieUrl, { signal: abort.signal })
      if (!response.ok) throw new Error('Video unavailable')
      const file = await response.blob()
      if (abort.signal.aborted) return
      url = URL.createObjectURL(file.slice(0, file.size, 'video/mp4'))
      video.src = url
    } catch {
      retryAt = performance.now() + 10000
    } finally {
      loading = false
    }
  }
  const pause = () => { if (document.hidden) video.pause() }
  document.addEventListener('visibilitychange', pause)
  return {
    frame(time: number | undefined, preload: boolean) {
      if ((preload || time !== undefined) && !url && !loading && performance.now() >= retryAt) void load()
      if (time !== undefined && performance.now() < playAfter) return poster
      return syncProjector(video, time, blocked) ? movie : poster
    },
    dispose() {
      document.removeEventListener('visibilitychange', pause)
      abort.abort()
      video.pause()
      video.removeAttribute('src')
      video.load()
      if (url) URL.revokeObjectURL(url)
      movie.dispose()
      poster.dispose()
    },
  }
}

/** The truss carries the screen above head height. Both sides read correctly. */
export function PartyProjector({ floor, show }: { floor: number; show: Show }) {
  const atmosphere = useCaveAtmosphere()
  const root = useRef<THREE.Group>(null)
  const face = useRef<THREE.MeshBasicMaterial>(null)
  const player = useRef<ReturnType<typeof createPlayer>>()
  useEffect(() => () => {
    player.current?.dispose()
    player.current = undefined
  }, [])
  useFrame(({ camera }) => {
    const group = root.current, material = face.current
    if (!group || !material) return
    const visible = !!group.parent?.visible && !document.hidden
    const clock = atmosphere?.dance
    const seconds = projectorTime(clock, visible)
    group.visible = seconds !== undefined
    // Warm up during track two without loading a video for every game session.
    const preload = visible && clock?.track === 'snow'
    if (preload || group.visible) player.current ??= createPlayer()
    const map = player.current?.frame(seconds, preload)
    if (!group.visible || !map) return
    if (material.map !== map) {
      material.map = map
      material.needsUpdate = true
    }
    group.rotation.y = camera.position.z < screenZ ? Math.PI : 0
  })
  return <group ref={root} visible={false} name="party-projector" position={[FLOOR_X, floor + 7.78, screenZ]}>
    <mesh>
      <boxGeometry args={[width + .56, height + .56, .53]} />
      <meshStandardMaterial color="#17162c" metalness={.65} roughness={.4} />
    </mesh>
    <mesh name="party-movie" position={[0, 0, .28]} raycast={() => {}}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial ref={face} toneMapped={false} fog={false} />
    </mesh>
    {[-1, 1].map((side, i) => <group key={side}>
      <mesh position={[side * 7.25, 6.33, 0]}>
        <cylinderGeometry args={[.045, .045, 3.74, 8]} />
        <meshStandardMaterial color="#4a485a" />
      </mesh>
      <mesh position={[side * (width / 2 + .16), 0, .28]}>
        <boxGeometry args={[.065, height + .04, .04]} />
        <meshBasicMaterial toneMapped={false} ref={m => { if (m) m.color = show.colors[i * 2] }} />
      </mesh>
      <mesh position={[0, side * (height / 2 + .2), 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[.16, .16, width + .82, 12]} />
        <meshStandardMaterial color="#34334c" metalness={.72} roughness={.32} />
      </mesh>
    </group>)}
  </group>
}
