import * as THREE from 'three'

// A camera-facing section along each 3D shaft gives it a soft profile from
// every angle, with no full-screen bloom pass. X/Z scale encode exit/lens radii.
export function createShaftMaterial(laser: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { amount: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix * vec4(0., position.y, 0., 1.);
        vec3 axis = normalize(mat3(modelViewMatrix) * instanceMatrix[1].xyz);
        vec3 across = cross(axis, center.xyz);
        float radius = mix(length(instanceMatrix[2].xyz), length(instanceMatrix[0].xyz), uv.y);
        center.xyz += position.x * radius * across / max(length(across), .0001);
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.);
        #endif
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform float amount;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        float d = abs(vUv.x * 2. - 1.);
        float t = vUv.y;
        float edge = 1. - smoothstep(.90, 1., t);
        ${laser ? `
        float core = 1. - smoothstep(.035, .075 + min(.25, fwidth(d)), d);
        float halo = exp(-d * 4.) * .48 + .10 * (1. - d);
        vec3 tint = mix(vColor, vec3(1.), .12 * core);
        gl_FragColor = vec4(tint, amount * edge * (core + halo) * (1. - .32 * t));` : `
        float haze = pow(max(0., 1. - d*d), 2.) * (.29 + .56 * exp(-4. * t));
        gl_FragColor = vec4(vColor, amount * haze * edge);`}
        #include <colorspace_fragment>
      }`,
  })
}

export function createLensMaterial(spot: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { amount: { value: 0 }, beat: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.);
        #endif
        ${spot ? 'vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);' : `
        vec4 p = modelViewMatrix * instanceMatrix[3];
        p.xy += position.xy * instanceMatrix[0].x;`}
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float amount, beat;
      void main() {
        vec2 p = 2. * vUv - 1.;
        float r = length(p);
        ${spot ? `
        float a = atan(p.y, p.x + .0001);
        float petals = pow(.5 + .5 * cos(8. * a - beat * 1.57), 3.);
        float ring = 1. - smoothstep(.015, .055, abs(r - .73));
        float light = (.32 + .52 * petals) * (1. - smoothstep(.38, .94, r)) + ring * .42;
        gl_FragColor = vec4(vColor, amount * light);` : `
        float star = exp(-abs(p.x * p.y) * 120.) * max(0., 1. - r);
        float glow = exp(-4. * r) + .6 * star + 2. * exp(-18. * r);
        gl_FragColor = vec4(mix(vColor, vec3(1.), exp(-r*6.)), amount * glow * (1. - smoothstep(.7, 1., r)));`}
        #include <colorspace_fragment>
      }`,
  })
}
