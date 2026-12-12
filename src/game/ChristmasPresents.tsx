import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getActiveGamepad } from '../common/hooks/use-gamepad'
import type { ConnectionManager } from '../network/ConnectionManager'
import { createPartySwitchLatch } from './cave-party-state'
import { closestPresent, createPresentState, PRESENTS, REWRAP_MS, UNWRAP_EVENT, type Present } from './christmas-presents'
import { surpriseToy, wrappedBox } from './present-models'

const confettiColors = ['#ff5272', '#ffdb48', '#21f7dc', '#fff4d3', '#fa87ff']
const pieces = 32

function Gift({ gift, opened, index, selected }: {
  gift: Present; opened: readonly number[]; index: number; selected: boolean
}) {
  const { x, z, height, toy } = gift
  const model = useMemo(() => ({ ...wrappedBox(gift), toy: surpriseToy(toy) }), [gift, toy])
  useEffect(() => () => Object.values(model).forEach(part => part.dispose()), [model])
  const lid = useRef<THREE.Mesh>(null)
  const surprise = useRef<THREE.Mesh>(null)
  const confetti = useRef<THREE.InstancedMesh>(null)
  const piece = useMemo(() => new THREE.Object3D(), [])
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), [])
  useEffect(() => {
    const batch = confetti.current!
    for (let i = 0; i < pieces; i++) batch.setColorAt(i, new THREE.Color(confettiColors[i % confettiColors.length]))
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true
  }, [])

  useFrame(({ camera }) => {
    const cap = lid.current, friend = surprise.current, burst = confetti.current
    if (!cap || !friend || !burst) return
    const elapsed = performance.now() - opened[index]
    if (elapsed >= REWRAP_MS) {
      if (friend.visible) {
        friend.visible = burst.visible = false
        cap.visible = true
        cap.position.set(0, height, 0)
        cap.rotation.set(0, 0, 0)
        cap.scale.setScalar(1)
      }
      return
    }
    const t = elapsed / 1000
    const still = reduced.matches
    const rise = still ? 1 : THREE.MathUtils.smoothstep(t, .09, .65) *
      THREE.MathUtils.smoothstep(REWRAP_MS - elapsed, 320, 950)
    // Reverse the pop on the way back so the lid settles after the toy disappears.
    const pop = still ? 1 : Math.min(1, t / .58, (REWRAP_MS - elapsed) / 480)
    const side = index % 2 ? 1 : -1
    cap.visible = pop < 1
    cap.position.set(side * pop * .88, height + Math.sin(pop * Math.PI) * 1.32, pop * .21)
    cap.rotation.z = -side * pop * 3.7
    cap.scale.setScalar(1 - THREE.MathUtils.smoothstep(pop, .48, 1))

    friend.visible = true
    friend.scale.setScalar(rise)
    friend.position.set(0, height + rise * 1.63, rise * .52)
    friend.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0)
    if (!still) {
      const beat = Math.sin(t * 5)
      switch (toy) {
        case 'duck':
          friend.rotation.z = beat * .28
          friend.position.x = beat * .25
          friend.position.y += .16 * Math.abs(beat)
          break
        case 'pig':
          friend.position.y += .48 * Math.sin(t * 2.7)
          friend.rotation.z = .19 * Math.sin(t * 2.1)
          friend.rotation.x = beat * .16
          break
        case 'snowbunny': {
          const hop = Math.abs(Math.sin(t * 3.2))
          friend.position.y += .87 * hop
          friend.scale.y *= .78 + hop * .33
          friend.rotation.y += Math.PI * 2 * THREE.MathUtils.smoothstep(t % 2.94, .96, 1.94)
          break
        }
        case 'pickle':
          friend.rotation.z = .39 * beat
          friend.position.x = -.25 * beat
          friend.scale.y *= 1 + .12 * Math.sin(t * 10)
          break
      }
    }

    burst.visible = !still && t < 2.2
    if (!burst.visible) return
    for (let i = 0; i < pieces; i++) {
      const angle = i * 2.4
      const speed = 5.3 + (i % 7) * .45
      const y = height + speed * t - 4.6 * t * t
      piece.position.set(Math.sin(angle) * t * 1.55, y, (.35 + Math.cos(angle)) * t)
      piece.rotation.set(angle + 6 * t, angle + 4 * t, 7 * t)
      piece.scale.setScalar(y > .1 ? 1 : 0)
      piece.updateMatrix()
      burst.setMatrixAt(i, piece.matrix)
    }
    burst.instanceMatrix.needsUpdate = true
  })

  return <group position={[x, .02, z]} name={`christmas-present-${toy}`}>
    <mesh geometry={model.box}>
      <meshStandardMaterial vertexColors emissive={selected ? '#632717' : '#000000'} />
    </mesh>
    <mesh ref={lid} geometry={model.lid} position={[0, height, 0]}>
      <meshStandardMaterial vertexColors emissive={selected ? '#9e591b' : '#000000'} />
    </mesh>
    {selected && <mesh position={[0, .07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[gift.width * .71, gift.width * .71 + .053, 40]} />
      <meshBasicMaterial color="#ffe082" toneMapped={false} />
    </mesh>}
    <mesh name="toy" ref={surprise} geometry={model.toy} visible={false}>
      <meshStandardMaterial vertexColors roughness={.62} />
    </mesh>
    <instancedMesh ref={confetti} args={[undefined, undefined, pieces]} visible={false} frustumCulled={false}>
      <boxGeometry args={[.064, .14, .012]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  </group>
}

export function ChristmasPresents({ floor }: { floor: number }) {
  const state = useMemo(createPresentState, [])
  const press = useMemo(createPartySwitchLatch, [])
  const [target, setTarget] = useState(-1)
  const anchor = useRef<THREE.Group>(null)
  const manager = useRef<ConnectionManager>()
  useEffect(() => {
    const receive = (event: unknown) => state.receive(event, performance.now())
    const bind = () => {
      const next = window.connectionManager as ConnectionManager | undefined
      if (next === manager.current) return
      manager.current?.off('game_event', receive)
      manager.current = next
      next?.on('game_event', receive)
    }
    bind()
    const poll = setInterval(bind, 750)
    return () => {
      clearInterval(poll)
      manager.current?.off('game_event', receive)
      manager.current = undefined
    }
  }, [state])

  useFrame(({ camera }) => {
    if (anchor.current) {
      anchor.current.position.copy(camera.position)
      anchor.current.position.y -= floor
      anchor.current.quaternion.copy(camera.quaternion)
      anchor.current.translateZ(-1)
    }
    const now = performance.now()
    const nearest = closestPresent(window.__localPlayerPosition, floor, state.opened, now)
    const down = !!window.__localPlayerInteract || !!getActiveGamepad()?.buttons[2]?.pressed
    if (press(down, nearest >= 0, document.visibilityState === 'visible')) {
      const event = { event_type: UNWRAP_EVENT, gift: nearest, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` }
      if (state.receive(event, now)) manager.current?.sendMessage({ type: 'game_event', event })
      setTarget(-1)
    } else if (target !== nearest) setTarget(nearest)
  })

  return <group name="unwrap-christmas-presents">
    {PRESENTS.map((gift, i) => <Gift key={gift.toy} gift={gift} index={i} opened={state.opened} selected={target === i} />)}
    {target >= 0 && <group ref={anchor}>
      <Html fullscreen calculatePosition={(_object, _camera, size) => [size.width / 2, size.height / 2]}
        zIndexRange={[10, 10]} style={{ pointerEvents: 'none' }}>
        <div role="status" style={{ position: 'absolute', bottom: 120, left: '50%', transform: 'translateX(-50%)',
          background: '#152f2bef', color: '#fff5df', border: '1px solid #f6cf80', borderRadius: 14,
          padding: '10px 14px', font: 'bold 14px system-ui', whiteSpace: 'nowrap' }}>
          Unwrap present · F / X (□) / Use
        </div>
      </Html>
    </group>}
  </group>
}
