import { useEffect, useRef, useState } from 'react'

/* ------------------------------------------------------------------
   Domain Expansion: Infinite Void.
   One full-screen WebGL fragment shader draws the whole scene:
   a logarithmic-spiral nebula around a blinding core, an iridescent
   halo, three parallax star layers, stars streaming outward through
   the void, and a rift that tears open from the center.
   The visitor stays as long as they like, then presses Enter.
------------------------------------------------------------------ */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAG = `
precision highp float;

uniform vec2  uRes;
uniform float uTime;
uniform float uTravel;  // integrated flight distance (drives streaming stars)
uniform float uSeed;    // the single point of light before the rift opens
uniform float uOpen;    // 0..1 rift radius
uniform float uWarp;    // 0..1 hyperspace streak length
uniform float uZoom;    // 0..1 dive into the core on exit
uniform float uFlash;   // 0..1 white-out
uniform vec2  uMouse;   // smoothed pointer, -1..1
uniform vec3  uRipple;  // xy = position, z = start time (<0 = none)

#define TAU 6.28318530718

float fall(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }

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
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 starLayer(vec2 uv, float scale, float seed) {
  vec2 g = uv * scale;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(id + seed);
  if (h < 0.8) return vec3(0.0);
  vec2 o = vec2(hash21(id + seed + 7.1), hash21(id + seed + 3.7)) - 0.5;
  float d = length(f - o * 0.7);
  float b = clamp(0.012 / d - 0.1, 0.0, 3.0);
  float tw = 0.55 + 0.45 * sin(uTime * (0.6 + h * 2.5) + h * 91.0);
  vec3 c = mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.85, 0.97), fract(h * 13.0));
  return c * b * tw * (h - 0.8) * 5.0;
}

// stars streaming outward from the core; stretch into light trails when warping
vec3 streams(vec2 p) {
  float a = atan(p.y, p.x);
  float r = length(p);
  vec3 col = vec3(0.0);
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float N = 90.0 + fl * 70.0;
    float sa = (a + fl * 1.3) / TAU * N;
    float id = floor(sa);
    float fa = fract(sa) - 0.5;
    float h = hash21(vec2(id, fl * 17.0 + 1.0));
    float speed = 0.35 + h * 0.65;
    float z = fract(h * 7.3 + uTravel * speed);
    float head = z * z * z * 1.5;
    float len = 0.004 + uWarp * 0.55 * z * z;
    float d = head - r;
    float along = smoothstep(-0.004, 0.0, d) * fall(0.0, len, d);
    float w = 0.0012 + 0.0025 * z;
    float across = fall(0.0, w, abs(fa) * TAU / N * r);
    float on = step(0.45, h);
    vec3 c = mix(vec3(0.55, 0.8, 1.0), vec3(0.9, 0.72, 1.0), hash21(vec2(id, fl + 3.0)));
    col += c * along * across * z * on * (1.6 + uWarp * 2.0);
  }
  return col;
}

void main() {
  vec2 uv0 = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec2 uv = uv0 * (1.0 - 0.92 * uZoom);
  float t = uTime;

  // shockwave from a click: bends space itself
  float rippleGlow = 0.0;
  if (uRipple.z >= 0.0) {
    float age = t - uRipple.z;
    vec2 dv = uv - uRipple.xy;
    float d = length(dv);
    float wave = age * 0.75;
    float k = exp(-abs(d - wave) * 16.0) * exp(-age * 1.3);
    uv += (dv / (d + 1e-4)) * sin((d - wave) * 42.0) * k * 0.03;
    rippleGlow = exp(-pow((d - wave) * 60.0, 2.0)) * exp(-age * 1.6);
  }

  vec2 m = uMouse;
  vec2 p = uv - m * 0.03;          // core / nebula space (far)
  float r = length(p);
  float a = atan(p.y, p.x);

  // background depth
  vec3 col = vec3(0.006, 0.01, 0.03) + vec3(0.02, 0.04, 0.14) * exp(-r * 1.4);

  // --- spiral nebula ---
  float twist = -2.4 * log(r + 0.05) + t * 0.035;
  vec2 q = rot(twist) * p;
  float n = fbm(q * 3.0 + fbm(q * 2.0 - t * 0.02) * 1.6);
  float arms = pow(0.5 + 0.5 * cos(2.0 * atan(q.y, q.x)), 2.5);
  float density = n * (0.35 + 0.9 * arms) * exp(-r * 1.7);
  float dust = smoothstep(0.55, 0.78, fbm(q * 6.0 + 3.1)) * smoothstep(0.05, 0.3, r);

  vec3 cyan   = vec3(0.45, 0.85, 1.0);
  vec3 blue   = vec3(0.10, 0.33, 1.0);
  vec3 violet = vec3(0.50, 0.22, 1.0);
  vec3 pink   = vec3(1.0, 0.36, 0.78);
  vec3 neb = mix(blue, violet, smoothstep(0.15, 0.85, r + (n - 0.5) * 0.6));
  neb = mix(neb, pink, smoothstep(0.58, 0.85, n) * 0.4 * smoothstep(0.25, 0.75, r));
  neb = mix(cyan, neb, smoothstep(0.0, 0.32, r));
  col += neb * pow(density, 1.5) * 2.2;
  col *= 1.0 - 0.55 * dust;

  // --- iridescent halo and outward pulses ---
  vec3 irid = 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + a / TAU + t * 0.05));
  float halo = exp(-pow((r - 0.16) * 55.0, 2.0));
  col += halo * mix(vec3(0.6, 0.8, 1.0), irid, 0.55) * 0.4 * (0.7 + 0.3 * noise(vec2(a * 6.0, t)));
  float pulse = pow(0.5 + 0.5 * sin(r * 18.0 - t * 1.1), 14.0) * exp(-r * 2.0) * smoothstep(0.12, 0.3, r);
  col += pulse * irid * 0.09;

  // --- the core ---
  col += vec3(0.75, 0.9, 1.0) * (0.0035 / (r * r + 0.0006)) * 0.6;
  col += vec3(0.3, 0.55, 1.0) * exp(-r * 5.0) * 0.5;
  col += fall(0.0, 0.03, r) * 1.5;
  // anamorphic flare
  col += vec3(0.4, 0.65, 1.0) * exp(-abs(p.y) * 95.0) * exp(-abs(p.x) * 1.8) * 0.4;
  col += vec3(0.5, 0.7, 1.0) * exp(-abs(p.x) * 160.0) * exp(-abs(p.y) * 7.0) * 0.12;

  // --- stars (rotate ever so slowly) ---
  vec2 su = rot(t * 0.004) * uv;
  col += starLayer(su - m * 0.010, 60.0, 1.0) * 0.7;
  col += starLayer(su - m * 0.025, 28.0, 5.0);
  col += starLayer(su - m * 0.050, 13.0, 9.0) * 1.2;
  col += streams(uv - m * 0.08);

  col += rippleGlow * vec3(0.55, 0.8, 1.0) * 0.5;

  // --- the rift opening from the center ---
  float R = uOpen * 2.2;
  float mask = fall(R - 0.08, R, r);
  col *= mask;
  col += vec3(0.6, 0.85, 1.0) * exp(-abs(r - R) * 28.0) * step(0.001, uOpen) * fall(0.7, 1.0, uOpen) * 1.4;
  col += (1.0 - mask) * vec3(0.75, 0.9, 1.0) * (0.0012 / (r * r + 0.0003)) * uSeed;

  // --- grade ---
  col = 1.0 - exp(-col * 1.15);
  col *= 1.0 - 0.45 * dot(uv0, uv0);
  col += (hash21(gl_FragCoord.xy + fract(t) * 100.0) - 0.5) * 0.025;
  col = mix(col, vec3(0.914, 0.925, 0.969), uFlash);

  gl_FragColor = vec4(col, 1.0);
}
`

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3)
const easeInCubic = (x) => Math.pow(clamp01(x), 3)

// timeline (seconds)
const OPEN_AT = 1.4
const OPEN_FOR = 2.4
const ENTER_READY = 4.2

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(s))
    gl.deleteShader(s)
    return null
  }
  return s
}

export default function Intro({ onCover, onDone, onUserGesture }) {
  const canvasRef = useRef(null)
  const exitRef = useRef(null) // set by the effect; triggers the exit dive
  const [leaving, setLeaving] = useState(false)
  const [gone, setGone] = useState(false)
  const [noGl, setNoGl] = useState(false)

  // keep latest callbacks without restarting the scene
  const cb = useRef({ onCover, onDone, onUserGesture })
  useEffect(() => { cb.current = { onCover, onDone, onUserGesture } }, [onCover, onDone, onUserGesture])

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'

    const timers = []
    let exitAt = -1
    let exiting = false

    const finish = () => {
      cb.current.onCover?.()
      setGone(true)
      timers.push(setTimeout(() => cb.current.onDone?.(), 800))
    }

    const canvas = canvasRef.current
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })

    let start = performance.now()
    const now = () => (performance.now() - start) / 1000

    exitRef.current = () => {
      if (exiting) return
      exiting = true
      setLeaving(true)
      if (!gl || reduce) { timers.push(setTimeout(finish, reduce ? 200 : 400)); return }
      exitAt = now()
      timers.push(setTimeout(finish, 1150))
    }

    const onKey = (e) => {
      if (['Enter', ' ', 'Escape'].includes(e.key)) {
        e.preventDefault()
        cb.current.onUserGesture?.()
        exitRef.current()
      }
    }
    const onWheel = (e) => { if (e.deltaY > 0 && now() > ENTER_READY - 1) exitRef.current() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: true })

    const cleanupBase = () => {
      timers.forEach(clearTimeout)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
      root.style.overflow = prevOverflow
    }

    if (!gl) { setNoGl(true); return cleanupBase }

    const prog = gl.createProgram()
    const vs = compile(gl, gl.VERTEX_SHADER, VERT)
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
    if (!vs || !fs) { setNoGl(true); return cleanupBase }
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog))
      setNoGl(true)
      return cleanupBase
    }
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const U = {}
    ;['uRes', 'uTime', 'uTravel', 'uSeed', 'uOpen', 'uWarp', 'uZoom', 'uFlash', 'uMouse', 'uRipple']
      .forEach((n) => { U[n] = gl.getUniformLocation(prog, n) })

    // resolution: start sharp, step down if the GPU struggles
    let scale = Math.min(window.devicePixelRatio || 1, 1.5)
    const resize = () => {
      canvas.width = Math.max(1, Math.round(window.innerWidth * scale))
      canvas.height = Math.max(1, Math.round(window.innerHeight * scale))
      gl.viewport(0, 0, canvas.width, canvas.height)
    }
    resize()
    window.addEventListener('resize', resize)

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
    const ripple = [0, 0, -1]
    const onMove = (e) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1
      mouse.ty = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    const onDown = (e) => {
      if (e.target.closest('button')) return
      const h = window.innerHeight
      ripple[0] = (e.clientX - window.innerWidth / 2) / h
      ripple[1] = -(e.clientY - h / 2) / h
      ripple[2] = now()
    }
    window.addEventListener('pointermove', onMove)
    canvas.parentElement.addEventListener('pointerdown', onDown)

    if (reduce) start -= (OPEN_AT + OPEN_FOR + 2) * 1000 // jump straight to the calm scene

    let travel = 0
    let last = performance.now()
    let frames = 0
    let slowTime = 0
    let raf

    const frame = (ms) => {
      const dt = Math.min(0.05, (ms - last) / 1000)
      last = ms
      const t = now()
      const tScene = reduce ? t * 0.3 : t

      // adaptive quality
      frames++
      slowTime += dt
      if (frames === 45) {
        if (slowTime / frames > 0.021 && scale > 0.55) { scale *= 0.8; resize() }
        frames = 0
        slowTime = 0
      }

      // intro timeline
      const seed = clamp01((t - 0.2) / 0.7)
      const open = easeOutCubic((t - OPEN_AT) / OPEN_FOR)
      let warp = t < OPEN_AT ? 0 : Math.exp(-(t - OPEN_AT) * 0.9)
      let flash = t < OPEN_AT ? 0 : Math.exp(-(t - OPEN_AT) * 4.5) * 0.85
      let zoom = 0

      // exit: dive into the light
      if (exitAt >= 0) {
        const e = t - exitAt
        warp = Math.max(warp, easeInCubic(e / 0.8))
        zoom = easeInCubic(e / 1.1)
        flash = Math.max(flash, clamp01((e - 0.55) / 0.55))
      }
      if (reduce) warp = 0

      travel += dt * (reduce ? 0.01 : 0.045 + warp * 1.4)

      const k = 1 - Math.exp(-dt * 2.5)
      mouse.x += (mouse.tx - mouse.x) * k
      mouse.y += (mouse.ty - mouse.y) * k

      gl.uniform2f(U.uRes, canvas.width, canvas.height)
      gl.uniform1f(U.uTime, tScene)
      gl.uniform1f(U.uTravel, travel)
      gl.uniform1f(U.uSeed, seed)
      gl.uniform1f(U.uOpen, open)
      gl.uniform1f(U.uWarp, warp)
      gl.uniform1f(U.uZoom, zoom)
      gl.uniform1f(U.uFlash, flash)
      gl.uniform2f(U.uMouse, mouse.x, mouse.y)
      gl.uniform3f(U.uRipple, ripple[0], ripple[1], ripple[2] < 0 ? -1 : (reduce ? ripple[2] * 0.3 : ripple[2]))
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      cleanupBase()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      canvas.parentElement?.removeEventListener('pointerdown', onDown)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [])

  return (
    <div
      className={`intro${leaving ? ' leaving' : ''}${gone ? ' out' : ''}${noGl ? ' no-gl' : ''}`}
      role="dialog"
      aria-label="Domain Expansion: Infinite Void"
    >
      <canvas ref={canvasRef} aria-hidden="true" />

      <div className="intro-text" aria-hidden="true">
        <p className="label"><span lang="ja">領域展開</span> · Domain Expansion</p>
        <p className="kanji" lang="ja">無量空処</p>
        <p className="en">Infinite Void</p>
      </div>

      <div className="enter-wrap">
        <button type="button" className="enter" onClick={() => {
          onUserGesture?.()
          exitRef.current?.()
        }}>
          Enter
        </button>
        <p className="hint">Move to look around · Click to bend space</p>
      </div>
    </div>
  )
}
