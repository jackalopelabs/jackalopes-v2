import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh } from 'three'
import { useCaveAtmosphere } from './CaveAtmosphere'
import { DANCE_SLOTS, FLOOR_X, FLOOR_Z } from './party-dance'

// One surface for the whole dance floor. The seams and chasing colors are
// drawn in the shader, leaving the cave floor and its collision mesh alone.
export function PartyDanceFloor({ floor, reducedMotion }: { floor: number; reducedMotion: boolean }) {
  const atmosphere = useCaveAtmosphere()
  const mesh = useRef<Mesh>(null)
  const uniforms = useMemo(() => ({
    beat: { value: 0 }, pulse: { value: 0 }, amount: { value: 0 }, marks: { value: atmosphere?.dance.marks },
  }), [atmosphere])
  useFrame(() => {
    const dance = atmosphere?.dance
    if (!mesh.current || !dance) return
    mesh.current.visible = dance.entrance > 0
    uniforms.amount.value = Math.min(1, dance.entrance * 1.6)
    uniforms.beat.value = reducedMotion ? 0 : dance.beat
    uniforms.pulse.value = reducedMotion ? 0 : dance.pulse
  })
  return <mesh ref={mesh} name="critter-dance-floor" position={[FLOOR_X, floor + .028, FLOOR_Z]}
    visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={() => {}}>
    <planeGeometry args={[16.8, 6.3]} />
    <shaderMaterial uniforms={uniforms} transparent depthWrite={false} toneMapped={false}
      vertexShader={`
        varying vec2 vUv; varying vec2 vFloor;
        void main() {
          vUv = uv;
          vFloor = (modelMatrix * vec4(position, 1.)).xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }
      `}
      fragmentShader={`
        varying vec2 vUv; varying vec2 vFloor;
        uniform float beat, pulse, amount;
        const int count = ${Object.keys(DANCE_SLOTS).length};
        uniform vec3 marks[count];
        void main() {
          vec2 grid = vUv * vec2(16., 6.);
          vec2 cell = floor(grid) - vec2(7.5, 2.5);
          vec2 edge = abs(fract(grid) - .5) - .395;
          float d = length(max(edge, 0.)) + min(max(edge.x, edge.y), 0.);
          float tile = 1. - smoothstep(.062, .08, d);
          float rim = smoothstep(.029, .061, d);
          float wave = length(cell) * .125 - beat * .125;
          float sweep = cell.x * .0625 + cell.y * .125 + beat * .125;
          float phase = mix(wave, sweep, smoothstep(-.25, .25, sin(beat * .19635)));
          float chase = pow(.5 + .5 * cos(phase * 6.283185), 3.);
          vec3 color = .51 + .49 * cos(6.283185 * (phase * .5 + beat / 32. + vec3(.08, .38, .67)));
          vec3 lit = color * (.14 + .26 * chase + .09 * pulse + .23 * rim);
          vec3 floorColor = mix(vec3(.019, .014, .055), lit, tile);
          // Contact shadows and a warm follow spot for the featured soloist.
          for (int i = 0; i < count; i++) {
            vec2 diff = vFloor - marks[i].xy;
            float r2 = dot(diff, diff);
            floorColor += marks[i].z * vec3(.76, .49, .16) * (1. - smoothstep(.44, 1.25, r2));
            floorColor *= .34 + .66 * smoothstep(0., .36, r2);
          }
          gl_FragColor = vec4(floorColor, amount * .9);
          #include <colorspace_fragment>
        }
      `} />
  </mesh>
}
