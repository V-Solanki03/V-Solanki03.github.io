import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute, DataTexture, FloatType, GLSL3, InstancedBufferGeometry, LinearFilter, NearestFilter,
  RGBAFormat, ShaderMaterial, UnsignedByteType, Vector2, Vector3, Vector4,
} from 'three'
import { view } from './director'
import { drive } from './drive'
import { PALETTE_W, paletteData, RAMP_W, rooms, TOP_SCALE } from './rooms'
import { stage } from './stage'

/**
 * Thousands of bars in a single draw call. The simulation writes heights,
 * colours and shadows into a small picture; the graphics chip reads one pixel
 * per bar and builds the rest from it.
 */
const vertex = /* glsl */ `
precision highp float;
precision highp sampler2D;
in float bevel;
uniform sampler2D uField;
uniform ivec2 uGrid;
uniform float uPitch;
uniform float uWidth;
uniform float uCurl;
uniform vec2 uFog;
// Centroid: where a side is seen edge-on, plain interpolation overshoots and draws bright hairlines.
centroid out vec3 vN;
centroid out vec3 vPos;
centroid out float vZ;
out float vRoom;
out float vShade;
out float vAround;
centroid out float vFog;

void main() {
  ivec2 cell = ivec2(gl_InstanceID % uGrid.x, gl_InstanceID / uGrid.x);
  vec4 f = texelFetch(uField, cell, 0);
  float floorZ = -0.55;
  float h = max(f.r, floorZ + 0.02);
  vec3 p;
  p.xy = (vec2(cell) + 0.5 - vec2(uGrid) * 0.5 + position.xy) * uPitch;
  p.z = mix(floorZ, h, position.z) - bevel * uPitch * 0.13;
  vZ = p.z;
  vec3 n = normal;

  // Bends the sheet into a tube around you.
  if (uCurl > 0.0005) {
    float R = uWidth / (6.2831853 * uCurl);
    float a = p.x / R;
    float s = sin(a), c = cos(a), r = R - p.z;
    p = vec3(s * r, p.y, R - c * r);
    n = vec3(c * n.x - s * n.z, n.y, s * n.x + c * n.z);
  }

  vN = n;
  vPos = p;
  vRoom = f.g;
  vShade = f.b;
  vAround = f.a;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  // Distance fades into the sky, and so does the rim of the field.
  vec2 rim = min(vec2(cell), vec2(uGrid - 1 - cell)) / vec2(uGrid);
  float far = 1.0 - smoothstep(0.0, 0.1, min(rim.y, rim.x + uCurl));
  vFog = max(smoothstep(uFog.x, uFog.y, -mv.z), far);
  gl_Position = projectionMatrix * mv;
}`

const fragment = /* glsl */ `
precision highp float;
uniform sampler2D uPalette;
uniform vec3 uSun;
uniform float uCurl;
uniform float uPitch;
uniform vec4 uClear;
uniform float uClearPower;
uniform float uMute;
uniform vec2 uSize;
uniform float uHeat;
centroid in vec3 vN;
centroid in vec3 vPos;
centroid in float vZ;
in float vRoom;
in float vShade;
in float vAround;
centroid in float vFog;
out vec4 color;

const float ROWS = ${rooms.length}.0;
vec4 pal(float x, float room) { return texture(uPalette, vec2(x / ${PALETTE_W}.0, (room + 0.5) / ROWS)); }
vec3 ramp(float u, float room) { return pal(clamp(u, 0.0, 1.0) * ${RAMP_W - 1}.0 + 0.5, room).rgb; }

void main() {
  float last = ROWS - 1.0;
  vec4 deep = pal(58.0, vRoom);
  float top = deep.a * ${TOP_SCALE}.0;
  vec3 dark = mix(deep.rgb, pal(58.0, last).rgb, uHeat);
  vec3 sky = mix(pal(62.0, vRoom).rgb, pal(62.0, last).rgb, uHeat);
  // Heat vision reads low shapes on the full scale, so gentle waves stay cool behind text.
  float u = vZ / mix(top, max(top, 3.4), uHeat);
  vec3 base = mix(ramp(u, vRoom), ramp(u, last), uHeat);
  vec3 low = mix(ramp(0.0, vRoom), ramp(0.0, last), uHeat);

  vec3 n = normalize(vN);
  // Inside the tube the light travels with you.
  vec3 toEye = normalize(cameraPosition - vPos);
  vec3 sunDir = normalize(mix(uSun, toEye, uCurl));
  float facing = dot(n, sunDir);
  float lit = mix(smoothstep(vShade - 0.05, vShade + 0.2, vZ), 1.0, uCurl);
  float hollow = clamp((vAround - vZ) * 0.42 / uPitch, 0.0, 1.0);
  float ambient = mix(0.62, 0.3, hollow);
  float light = ambient * (0.74 + 0.26 * n.z) + max(facing, 0.0) * lit * 0.62;
  vec3 c = mix(dark, base, clamp(light, 0.0, 1.0));
  // The rounded edge catches the sun.
  float edge = smoothstep(0.995, 0.93, n.z) * smoothstep(0.1, 0.5, n.z);
  float glint = pow(max(dot(reflect(-sunDir, n), toEye), 0.0), 14.0) * lit * edge;
  c += (vec3(1.0) - c) * (clamp(light - 1.0, 0.0, 1.0) * 0.5 + glint * 0.35);

  // Behind text the bars give way to plain colour.
  vec2 s = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  vec2 d = max(abs(s - uClear.xy) - uClear.zw, 0.0);
  float quiet = uClearPower * smoothstep(0.42, 0.0, length(d));
  c = mix(c, low, quiet * mix(smoothstep(1.3, 0.3, vZ), 1.0, uMute));

  color = vec4(mix(c, sky, vFog), 1.0);
}`

/** A square pillar standing on the floor of its cell. From detail 1 its corners are rounded, and at 2 its top edge is too. */
function pillar(detail: number) {
  const fine = detail > 1
  const round = detail > 0
  const pos: number[] = []
  const nor: number[] = []
  const bev: number[] = []
  const idx: number[] = []
  const ring = (s: number, c: number) =>
    round
      ? [[s, c - s], [s, s - c], [s - c, s], [c - s, s], [-s, s - c], [-s, c - s], [c - s, -s], [s - c, -s]]
      : [[s, -s], [s, s], [-s, s], [-s, -s]]
  const foot = ring(0.5, 0.02)
  const rim = ring(0.445, 0.14)
  const cap = ring(fine ? 0.35 : 0.445, fine ? 0.1 : 0.14)
  const k = foot.length
  const push = (x: number, y: number, z: number, n: number[], b: number) => {
    const l = Math.hypot(n[0], n[1], n[2])
    pos.push(x, y, z)
    nor.push(n[0] / l, n[1] / l, n[2] / l)
    bev.push(b)
    return pos.length / 3 - 1
  }
  const band = (a: number[][], b: number[][], az: number, bz: number, ab: number, bb: number, up: [number, number]) => {
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k
      const nx = a[i][0] + a[j][0]
      const ny = a[i][1] + a[j][1]
      const l = Math.hypot(nx, ny)
      // Each face is nearly flat, with its ends leaning into the corner.
      const lean = (p: number[], z: number) => (round ? [nx / l + p[0] * 0.7, ny / l + p[1] * 0.7, z] : [nx / l, ny / l, z])
      const v0 = push(a[i][0], a[i][1], az, lean(a[i], up[0]), ab)
      const v1 = push(a[j][0], a[j][1], az, lean(a[j], up[0]), ab)
      const v2 = push(b[j][0], b[j][1], bz, lean(b[j], up[1]), bb)
      const v3 = push(b[i][0], b[i][1], bz, lean(b[i], up[1]), bb)
      idx.push(v0, v1, v2, v0, v2, v3)
    }
  }
  band(foot, rim, 0, 1, 0, fine ? 1 : 0, [0, 0])
  if (fine) band(rim, cap, 1, 1, 1, 0, [0.7, 2.4])
  const first = cap.map(([x, y]) => push(x, y, 1, [0, 0, 1], 0))
  for (let i = 1; i < k - 1; i++) idx.push(first[0], first[i], first[i + 1])
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), bev: new Float32Array(bev), idx }
}

export function Bars({ cols, rows, detail }: { cols: number; rows: number; detail: number }) {
  const geometry = useMemo(() => {
    const p = pillar(detail)
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(p.pos, 3))
    g.setAttribute('normal', new BufferAttribute(p.nor, 3))
    g.setAttribute('bevel', new BufferAttribute(p.bev, 1))
    g.setIndex(p.idx)
    g.instanceCount = cols * rows
    return g
  }, [cols, rows, detail])
  useEffect(() => () => geometry.dispose(), [geometry])

  const { material, texture, data } = useMemo(() => {
    const data = new Float32Array(cols * rows * 4)
    const texture = new DataTexture(data, cols, rows, RGBAFormat, FloatType)
    texture.minFilter = texture.magFilter = NearestFilter
    const palette = new DataTexture(paletteData(), PALETTE_W, rooms.length, RGBAFormat, UnsignedByteType)
    palette.minFilter = palette.magFilter = LinearFilter
    palette.needsUpdate = true

    const m = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uField: { value: texture },
        uPalette: { value: palette },
        uGrid: { value: new Vector2(cols, rows) },
        uPitch: { value: 0.2 },
        uWidth: { value: 40 },
        uCurl: { value: 0 },
        uFog: { value: new Vector2(40, 80) },
        uSun: { value: new Vector3(0, 0, 1) },
        uClear: { value: new Vector4() },
        uClearPower: { value: 0 },
        uMute: { value: 0 },
        uSize: { value: new Vector2(1, 1) },
        uHeat: { value: 0 },
      },
    })
    return { material: m, texture, data }
  }, [cols, rows])

  useEffect(
    () => () => {
      material.uniforms.uPalette.value.dispose()
      material.dispose()
      texture.dispose()
    },
    [material, texture],
  )

  const px = useRef(new Vector2())
  useFrame(({ gl }) => {
    const { spec } = drive.field
    if (stage.covered || spec.cols !== cols || spec.rows !== rows) return
    drive.field.pack(data)
    texture.needsUpdate = true
    const u = material.uniforms
    u.uPitch.value = spec.pitch
    u.uWidth.value = spec.w
    u.uCurl.value = view.curl
    u.uFog.value.set(...view.fog)
    u.uSun.value.copy(view.sun)
    u.uClear.value.set(view.clear[0], view.clear[1], view.clear[2], view.clear[3])
    u.uClearPower.value = view.clear[4]
    u.uMute.value = view.mute
    u.uHeat.value = stage.heat
    u.uSize.value.copy(gl.getDrawingBufferSize(px.current))
  }, 0)

  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
