import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { caveCeilingAt, CAVE_MOUTH } from './adventure-caves'
import { isInRabbitHoleShaft } from './cave-rabbit-hole'
import { loadTerrainLevel } from './terrain/level-document'
import { waterSurfaceAt } from './terrain/water-physics'

declare global {
    interface Window {
        __localPlayerPosition?: THREE.Vector3
    }
}

const skyVertex = /* glsl */ `
    varying vec3 vDirection;
    void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`

const skyFragment = /* glsl */ `
    varying vec3 vDirection;
    uniform vec3 zenith;
    uniform vec3 horizon;
    uniform vec3 nadir;
    uniform vec3 dusk;
    void main() {
        vec3 direction = normalize(vDirection);
        float height = direction.y;
        // A broad, continuous twilight falloff, without bands or a visible sun.
        float overhead = pow(clamp(height, 0.0, 1.0), 0.48);
        vec3 color = mix(horizon, zenith, overhead);
        color = mix(color, nadir, smoothstep(0.0, 0.65, -height));
        float rim = exp(-pow((height - 0.065) / 0.24, 2.0));
        float west = pow(max(dot(direction, normalize(vec3(-0.8, 0.0, -0.6))), 0.0), 4.0);
        color += dusk * rim * west * 0.28;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
    }
`

// Wrap in world space so snow keeps falling past the camera during turns and jumps.
const snowVertex = /* glsl */ `
    uniform float elapsed;
    uniform float pixelRatio;
    attribute float seed;
    varying float vAlpha;
    void main() {
        vec3 world = position;
        world.x += elapsed * 0.32 + sin(elapsed * 0.75 + seed * 19.0) * 0.55;
        world.z += cos(elapsed * 0.56 + seed * 31.0) * 0.38;
        world.y -= elapsed * (1.0 + seed * 1.5);
        vec3 bounds = vec3(48.0, 28.0, 48.0);
        vec3 offset = mod(world - cameraPosition + bounds * 0.5, bounds) - bounds * 0.5;
        vec4 view = viewMatrix * vec4(cameraPosition + offset, 1.0);
        vAlpha = (1.0 - smoothstep(16.0, 23.5, length(offset.xz))) *
            (1.0 - smoothstep(11.0, 14.0, abs(offset.y))) * smoothstep(0.6, 2.5, -view.z);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp((21.0 + seed * 36.0) / max(1.0, -view.z), 1.5, 9.0) * pixelRatio;
    }
`

const snowFragment = /* glsl */ `
    varying float vAlpha;
    void main() {
        float radius = length(gl_PointCoord - 0.5) * 2.0;
        float softEdge = 1.0 - smoothstep(0.28, 1.0, radius);
        gl_FragColor = vec4(0.93, 0.97, 1.0, softEdge * vAlpha * 0.89);
        #include <colorspace_fragment>
    }
`

export function AdventureAtmosphere({ lowQuality = false }: { lowQuality?: boolean }) {
    const snow = useRef<THREE.Points>(null)
    const level = useMemo(() => loadTerrainLevel(), [])
    const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), [])
    const count = lowQuality ? 2200 : 3800
    const sky = useRef<THREE.Mesh>(null)
    const skyUniforms = useMemo(() => ({
        zenith: { value: new THREE.Color('#080f23') },
        horizon: { value: new THREE.Color('#344f61') },
        nadir: { value: new THREE.Color('#142d39') },
        dusk: { value: new THREE.Color('#aa8270') },
    }), [])
    const snowUniforms = useMemo(() => ({
        elapsed: { value: 0 },
        pixelRatio: { value: 1 },
    }), [])
    const particles = useMemo(() => {
        const positions = new Float32Array(count * 3)
        const seeds = new Float32Array(count)
        // Stable scatter: reloads and React renders never relocate the particles.
        let randomState = 7919
        const random = () => {
            randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0
            return randomState / 4294967296
        }
        for (let index = 0; index < seeds.length; index++) {
            positions[index * 3] = random() * 48
            positions[index * 3 + 1] = random() * 28
            positions[index * 3 + 2] = random() * 48
            seeds[index] = random()
        }
        return { positions, seeds }
    }, [count])

    useFrame(({ camera, gl }, delta) => {
        if (sky.current) {
            sky.current.position.copy(camera.position)
            // Always remain inside the active camera's far clip, including editor zoom.
            const far = (camera as THREE.PerspectiveCamera).far
            sky.current.scale.setScalar(far * 0.9)
        }
        if (!snow.current) return
        const { x, y, z } = camera.position
        const roof = z <= CAVE_MOUTH.backZ ? caveCeilingAt(level, x, z) : null
        const water = waterSurfaceAt(level, x, z)
        const underground = (roof !== null && y < roof) || isInRabbitHoleShaft(level, camera.position)
        snow.current.visible = !underground && (water === null || y >= water)
        if (!reducedMotion.matches) snowUniforms.elapsed.value += Math.min(delta, 0.1)
        snowUniforms.pixelRatio.value = Math.min(gl.getPixelRatio(), 2)
    })

    return <group userData={{ holographicSkip: true }}>
        <mesh ref={sky} frustumCulled={false} renderOrder={-1000} raycast={() => {}}>
            <sphereGeometry args={[1, 32, 16]} />
            <shaderMaterial
                uniforms={skyUniforms} vertexShader={skyVertex} fragmentShader={skyFragment}
                side={THREE.BackSide} depthWrite={false} depthTest={false} fog={false} toneMapped={false}
            />
        </mesh>
        <points name="adventure-snowfall" ref={snow} frustumCulled={false} raycast={() => {}}>
            <bufferGeometry>
                <bufferAttribute attach="attributes-position" count={count} array={particles.positions} itemSize={3} />
                <bufferAttribute attach="attributes-seed" count={count} array={particles.seeds} itemSize={1} />
            </bufferGeometry>
            <shaderMaterial
                uniforms={snowUniforms} vertexShader={snowVertex} fragmentShader={snowFragment}
                transparent depthWrite={false} fog={false} toneMapped={false}
            />
        </points>
    </group>
}
