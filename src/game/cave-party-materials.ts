import type { Show } from './party-dmx'
import { isPartyAir } from './cave-party-room'
import { isWithinCaveFootprint, caveFloorAt } from './adventure-caves'
import type { TerrainLevelDocument } from './terrain/level-document'
import * as THREE from 'three'

const palette = `vec3 galaxy(float t) {
  return 0.48 + 0.45 * cos(6.28318 * (t + vec3(0.02, 0.36, 0.66)));
}`
const worldVertex = `varying vec3 vWorld;
  void main(){vWorld=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.0);}`
export function createGalaxyMaterial(show: Show) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, amount: { value: 0 }, beat: { value: 0 }, mirror: { value: 0 },
      colorA: { value: show.colors[0] }, colorB: { value: show.colors[2] }, colorC: { value: show.colors[4] } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: worldVertex,
    fragmentShader: `uniform float beat, amount, mirror; varying vec3 vWorld;
      uniform vec3 colorA, colorB, colorC;
      void main() {
        vec2 p=vec2(vWorld.x + 6.6, vWorld.y - vWorld.z * .54);
        float t = beat * .098175;
        float flow = sin(p.x * .31 + t + sin(p.y * .38 - t));
        float cloud = cos(p.y * .54 + flow * 1.4 - t * .8);
        float curtain = pow(.5 + .5 * sin(p.x * .59 + cloud * .86 - t), 5.);
        vec3 color=mix(colorA, colorB, flow * .5 + .5);
        color=mix(color, colorC, .36 + .34 * cloud);
        color = vec3(.004, .003, .027) + color * (.026 + .058 * cloud * cloud + curtain * .15);
        // Rotating field of pinpoints cast by the mirror tiles on the actual cave shell.
        vec2 grid = vec2(vWorld.x + .42*vWorld.z, vWorld.y - .72*vWorld.z) * .88;
        grid += vec2(t * 2.5, sin(t + vWorld.x * .1));
        vec2 id = floor(grid);
        float seed = fract(sin(dot(id, vec2(25.31, 4.13))) * 4743.12);
        vec2 q = fract(grid) - .5 + .3 * vec2(sin(seed * 17.), cos(seed * 45.));
        float sparkle = 1. - smoothstep(.009, .091, length(q));
        float glint = 1. - smoothstep(0., .18, abs(q.x) + abs(q.y)*6.);
        float power = pow(.5 + .5 * sin(seed * 47. + t * 3.), 3.);
        color += mirror * (sparkle + glint * .6) * power * mix(colorA, vec3(1.), .72);
        float edge=1.-smoothstep(-176.,-172.,vWorld.z);
        gl_FragColor=vec4(color, min(1., amount * 1.12)*edge);
        #include <colorspace_fragment>
      }`,
  })
}
export function createPartyRGBMaterial(show: Show) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, amount: { value: 0 }, beat: { value: 0 }, mirror: { value: 0 },
      colorA: { value: show.colors[0] }, colorB: { value: show.colors[2] }, colorC: { value: show.colors[4] } }, transparent: true, depthWrite: false,
    vertexShader: worldVertex,
    fragmentShader: `uniform float beat, amount;varying vec3 vWorld;
      uniform vec3 colorA, colorB;
      void main(){
        float chase = .5 + .5 * sin(vWorld.x * .8 + vWorld.z * .6 - beat * 1.57);
        gl_FragColor=vec4(mix(colorA, colorB, chase), amount * (.45 + .55 * chase));
        #include <colorspace_fragment>
      }`,
  })
}
export function createPartyStarGeometry(level: TerrainLevelDocument) {
  const positions: number[] = [], seeds: number[] = []
  const levelFloor = caveFloorAt(level, 0, -187)!
  // Stable, softly radial cool stars related to the existing sky, not flashing pixels.
  for (let i = 0; i < 132; i++) {
    const x = Math.sin(i * 78.233) * 19, z = -180 - (Math.sin(i * 12.9898) * .5 + .5) * 9
    const y = levelFloor + 7 + (Math.sin(i * 9.2) * .5 + .5) * 6
    if (!isPartyAir(level, { x, y, z }, 1) || !isWithinCaveFootprint(x - .6, z - .6) || !isWithinCaveFootprint(x + .6, z + .6)) continue
    positions.push(x, y, z)
    seeds.push(i * .618033 % 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1))
  return geometry
}
export function createPartyStarMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, amount: { value: 0 }, pixelRatio: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time;uniform float pixelRatio;attribute float seed;varying float vTwinkle;
      void main(){vec3 p=position;
        p.x+=sin(time*.3+seed*19.0)*.45;p.z+=cos(time*.25+seed*31.0)*.4;p.y+=sin(time*.4+seed*21.0)*.28;
        vec4 view=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(80.0/max(1.0,-view.z),2.0,7.0)*pixelRatio;
        vTwinkle=.72+.28*sin(time*.5+seed*40.0);}`,
    fragmentShader: `uniform float amount;varying float vTwinkle;
      void main(){float d=length(gl_PointCoord-.5)*2.0;if(d>1.0)discard;
        float alpha=1.0-smoothstep(0.0,1.0,d);
        gl_FragColor=vec4(vec3(.71,.83,1.0)*vTwinkle,alpha*amount*.85);
        #include <colorspace_fragment>
      }`,
  })
}
export function createPartyBalloonMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, amount: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vNormal;varying vec3 vView;varying vec3 vWorld;
      void main(){vec4 world=modelMatrix*instanceMatrix*vec4(position,1.0);vWorld=world.xyz;
        vNormal=normalize(mat3(modelMatrix*instanceMatrix)*normal);vView=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader: `uniform float time;uniform float amount;varying vec3 vNormal;varying vec3 vView;varying vec3 vWorld;${palette}
      void main(){vec3 n=normalize(vNormal),v=normalize(vView);float facing=abs(dot(n,v));float rim=pow(1.0-facing,2.0);
        vec3 color=galaxy(n.y*.35+n.x*.2+vWorld.x*.04+time*.014);
        float gloss=pow(max(0.0,dot(reflect(-v,n),normalize(vec3(-.4,.9,.3)))),28.0);
        color=mix(color,vec3(.9,.98,1.0),gloss*.85);
        gl_FragColor=vec4(color,amount*(.10+rim*.46+gloss*.25));
        #include <colorspace_fragment>
      }`,
  })
}
