import { useEffect, useRef } from 'react'
import { MODES } from './modes'

/* A calmer, dimmer Infinite Void that lives behind the whole site.
   The core drifts across the screen as you scroll the page. */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uScroll;
uniform vec2 uMouse;
uniform vec3 uA, uB, uC, uD; // palette: inner, main, outer, accent

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), u.x),
             mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 stars(vec2 uv, float scale, float seed) {
  vec2 g = uv * scale;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(id + seed);
  if (h < 0.82) return vec3(0.0);
  vec2 o = vec2(hash21(id + seed + 7.1), hash21(id + seed + 3.7)) - 0.5;
  float d = length(f - o * 0.7);
  float b = clamp(0.014 / d - 0.12, 0.0, 2.5);
  float tw = 0.5 + 0.5 * sin(uTime * (0.5 + h * 2.0) + h * 91.0);
  return mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.85, 0.97), fract(h * 13.0)) * b * tw * (h - 0.82) * 5.0;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float asp = uRes.x / uRes.y;
  float s = uScroll;
  float t = uTime;

  vec2 c = vec2(cos(s * 3.1416) * 0.3 * asp, 0.16 - s * 0.32);
  vec2 p = uv - c - uMouse * 0.02;
  float r = length(p);

  vec3 col = vec3(0.008, 0.01, 0.03) + uB * 0.11 * exp(-r * 1.3);

  float twist = -2.2 * log(r + 0.05) + t * 0.03 + s * 2.5;
  vec2 q = rot(twist) * p;
  float n = fbm(q * 2.6 + fbm(q * 1.8 - t * 0.015) * 1.5);
  float arms = pow(0.5 + 0.5 * cos(2.0 * atan(q.y, q.x)), 2.5);
  float density = n * (0.3 + 0.9 * arms) * exp(-r * 1.5);
  vec3 neb = mix(uB, uC, smoothstep(0.15, 0.9, r + (n - 0.5) * 0.6));
  neb = mix(neb, uD, smoothstep(0.6, 0.85, n) * 0.35);
  neb = mix(uA, neb, smoothstep(0.0, 0.3, r));
  col += neb * pow(density, 1.5) * 1.5;

  col += mix(uA, vec3(1.0), 0.5) * (0.0016 / (r * r + 0.0008)) * 0.5;
  col += uB * exp(-r * 6.0) * 0.3;
  col += mix(uA, uB, 0.5) * exp(-abs(p.y) * 120.0) * exp(-abs(p.x) * 2.5) * 0.18;

  float halo = exp(-pow((r - 0.11) * 60.0, 2.0));
  vec3 irid = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + atan(p.y, p.x) / 6.2832 + t * 0.05));
  col += halo * irid * 0.15;

  vec2 su = rot(t * 0.003) * uv;
  col += stars(su - uMouse * 0.01 + vec2(0.0, s * 0.3), 55.0, 1.0) * 0.6;
  col += stars(su - uMouse * 0.03 + vec2(0.0, s * 0.7), 24.0, 5.0);
  col += stars(su - uMouse * 0.06 + vec2(0.0, s * 1.4), 11.0, 9.0) * 1.1;

  col = 1.0 - exp(-col * 1.1);
  col *= 0.9 - 0.4 * dot(uv, uv);
  col += (hash21(gl_FragCoord.xy + fract(t) * 100.0) - 0.5) * 0.02;
  gl_FragColor = vec4(col, 1.0);
}
`

export default function VoidBackground({ paused, mode = 'void' }) {
  const ref = useRef(null)
  const pausedRef = useRef(paused)
  useEffect(() => { pausedRef.current = paused }, [paused])
  const modeRef = useRef(mode)
  useEffect(() => { modeRef.current = mode }, [mode])

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false })
    if (!gl) return

    const mk = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
      return s
    }
    const vs = mk(gl.VERTEX_SHADER, VERT)
    const fs = mk(gl.FRAGMENT_SHADER, FRAG)
    const prog = gl.createProgram()
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const U = {}
    ;['uRes', 'uTime', 'uScroll', 'uMouse', 'uA', 'uB', 'uC', 'uD'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n) })
    // current palette, eased toward the active style's palette
    const pal = (MODES[modeRef.current] || MODES.void).bg.map((c) => [...c])

    let scale = Math.min(window.devicePixelRatio || 1, 1.25)
    const resize = () => {
      canvas.width = Math.round(window.innerWidth * scale)
      canvas.height = Math.round(window.innerHeight * scale)
      gl.viewport(0, 0, canvas.width, canvas.height)
    }
    resize()
    window.addEventListener('resize', resize)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const m = { x: 0, y: 0, tx: 0, ty: 0 }
    const onMove = (e) => {
      m.tx = (e.clientX / window.innerWidth) * 2 - 1
      m.ty = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove)

    let scroll = 0
    let last = performance.now()
    let frames = 0
    let acc = 0
    let raf
    const frame = (ms) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (ms - last) / 1000)
      last = ms
      if (pausedRef.current) return

      frames++
      acc += dt
      if (frames === 60) {
        if (acc / frames > 0.021 && scale > 0.5) { scale *= 0.8; resize() }
        frames = 0
        acc = 0
      }

      const max = document.documentElement.scrollHeight - window.innerHeight
      const target = max > 0 ? window.scrollY / max : 0
      const k = 1 - Math.exp(-dt * 4)
      scroll += (target - scroll) * k
      m.x += (m.tx - m.x) * k * 0.6
      m.y += (m.ty - m.y) * k * 0.6

      gl.uniform2f(U.uRes, canvas.width, canvas.height)
      gl.uniform1f(U.uTime, (ms / 1000) * (reduce ? 0.2 : 1))
      gl.uniform1f(U.uScroll, scroll)
      gl.uniform2f(U.uMouse, m.x, m.y)
      const goal = (MODES[modeRef.current] || MODES.void).bg
      const pk = 1 - Math.exp(-dt * 2.2)
      pal.forEach((c, i) => {
        for (let j = 0; j < 3; j++) c[j] += (goal[i][j] - c[j]) * pk
      })
      gl.uniform3fv(U.uA, pal[0])
      gl.uniform3fv(U.uB, pal[1])
      gl.uniform3fv(U.uC, pal[2])
      gl.uniform3fv(U.uD, pal[3])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      canvas.classList.add('on')
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [])

  return <canvas ref={ref} className="void-bg" aria-hidden="true" />
}
