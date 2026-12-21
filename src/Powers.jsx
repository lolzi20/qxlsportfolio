import { useEffect, useRef } from 'react'
import { MODES } from './modes'

/* ------------------------------------------------------------------
   Cursor powers, drawn on a transparent canvas over the page.
   Built from a few clean primitives instead of particle soup:
   tapered blade strokes (arcs and straight slashes), crisp
   shockwave rings, radial rays, light disks and velocity-aligned
   sparks. Each style (Void / Flame / Sun / Blade) composes them.

   Click          -> a quick technique, nearby elements get shoved
   Hold, release  -> charge up, then the full technique + quake
------------------------------------------------------------------ */

const TAU = Math.PI * 2
const rand = (a, b) => a + Math.random() * (b - a)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x))
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3)
const easeInCubic = (x) => Math.pow(clamp01(x), 3)
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

const spriteCache = new Map()
function sprite(c) {
  const k = c.join()
  if (spriteCache.has(k)) return spriteCache.get(k)
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const x = cv.getContext('2d')
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, rgba(c, 1))
  g.addColorStop(0.2, rgba(c, 0.6))
  g.addColorStop(0.5, rgba(c, 0.15))
  g.addColorStop(1, rgba(c, 0))
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  spriteCache.set(k, cv)
  return cv
}

export default function Powers({ enabled, mode }) {
  const ref = useRef(null)
  const modeRef = useRef(mode)
  useEffect(() => { modeRef.current = mode }, [mode])

  useEffect(() => {
    if (!enabled) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const html = document.documentElement
    const M = () => MODES[modeRef.current] || MODES.void

    let w = 0, h = 0
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const sparks = []
    const fx = []
    const trail = []
    const timers = []
    const pushTimers = new WeakMap()
    const ptr = { x: 0, y: 0, sx: 0, sy: 0, seen: false, mouse: false, down: false, downAt: 0, charging: false }
    let charge = 0
    let spin = 0
    let flash = 0
    let flashColor = [255, 255, 255]
    let pinged = false
    let emberClock = 0

    /* ---------- primitives ---------- */
    const spark = (o) => { if (sparks.length < 500) sparks.push({ life: 0, drag: 3, g: 0, w: 2, ...o }) }
    const burst = (x, y, n, s0, s1, colors, extra = {}) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU
        const sp = rand(s0, s1)
        spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, max: rand(0.35, 0.8), w: rand(1, 2.4), c: colors[i % colors.length], seed: Math.random() * 10, ...extra })
      }
    }
    const ring = (x, y, r0, r1, dur, c, lw, delay = 0) => fx.push({ type: 'ring', x, y, r0, r1, dur, c, lw, t: -delay })
    const arc = (x, y, r, a0, sweep, lw, c, dur, delay = 0) => fx.push({ type: 'arc', x, y, r, a0, sweep, lw, c, dur, t: -delay })
    const slash = (x, y, ang, len, lw, c, dur, delay = 0) => fx.push({ type: 'slash', x, y, ang, len, lw, c, dur, t: -delay })
    const rays = (x, y, n, rIn, len, c, dur, lw, rot = 0, delay = 0) => fx.push({ type: 'rays', x, y, n, rIn, len, c, dur, lw, rot, t: -delay })
    const disk = (x, y, R, c, dur, delay = 0) => fx.push({ type: 'disk', x, y, R, c, dur, t: -delay })

    // a ribbon that tapers at both ends, thickest near the leading edge
    const ribbon = (pt, s0, s1, width, color, alpha, glow) => {
      if (s1 - s0 < 0.003) return
      const N = 32
      const L = [], R = []
      for (let i = 0; i <= N; i++) {
        const u = i / N
        const [x, y, nx, ny] = pt(s0 + (s1 - s0) * u)
        const th = width * 0.5 * Math.sin(Math.PI * Math.pow(u, 1.5))
        L.push(x + nx * th, y + ny * th)
        R.push(x - nx * th, y - ny * th)
      }
      ctx.beginPath()
      ctx.moveTo(L[0], L[1])
      for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1])
      for (let i = R.length - 2; i >= 0; i -= 2) ctx.lineTo(R[i], R[i + 1])
      ctx.closePath()
      ctx.shadowBlur = glow
      ctx.shadowColor = rgba(color, 1)
      ctx.fillStyle = rgba(color, alpha)
      ctx.fill()
      ctx.shadowBlur = 0
    }
    const sweepTiming = (u) => ({
      head: easeOutCubic(u / 0.4),
      tail: easeInCubic((u - 0.12) / 0.78),
      alpha: u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3,
    })

    const drawFx = (f, u) => {
      if (f.type === 'ring') {
        const r = f.r0 + (f.r1 - f.r0) * easeOutExpo(u)
        const a = Math.pow(1 - u, 1.6)
        ctx.beginPath()
        ctx.arc(f.x, f.y, r, 0, TAU)
        ctx.lineWidth = f.lw * (1 - u) * 5 + 3
        ctx.strokeStyle = rgba(f.c, a * 0.1)
        ctx.stroke()
        ctx.lineWidth = f.lw * (1 - u) + 0.6
        ctx.strokeStyle = rgba(f.c, a)
        ctx.stroke()
      } else if (f.type === 'arc' || f.type === 'slash') {
        const { head, tail, alpha } = sweepTiming(u)
        let pt
        if (f.type === 'arc') {
          pt = (s) => {
            const a = f.a0 + f.sweep * s
            const c = Math.cos(a), sn = Math.sin(a)
            return [f.x + c * f.r, f.y + sn * f.r, c, sn]
          }
        } else {
          const dx = Math.cos(f.ang), dy = Math.sin(f.ang)
          pt = (s) => [f.x + dx * (s - 0.5) * f.len, f.y + dy * (s - 0.5) * f.len, -dy, dx]
        }
        ribbon(pt, tail, head, f.lw, f.c, alpha * 0.9, 24)
        ribbon(pt, tail, head, f.lw * 0.32, [255, 255, 255], alpha, 0)
      } else if (f.type === 'rays') {
        const e = easeOutExpo(u)
        const a = Math.pow(1 - u, 1.4)
        ctx.lineCap = 'round'
        ctx.strokeStyle = rgba(f.c, a)
        ctx.lineWidth = f.lw * (1 - u) + 0.5
        ctx.beginPath()
        for (let i = 0; i < f.n; i++) {
          const ang = f.rot + (i / f.n) * TAU
          const c = Math.cos(ang), s = Math.sin(ang)
          const r0 = f.rIn + f.len * e * 0.35
          const r1 = f.rIn + f.len * e
          ctx.moveTo(f.x + c * r0, f.y + s * r0)
          ctx.lineTo(f.x + c * r1, f.y + s * r1)
        }
        ctx.stroke()
      } else if (f.type === 'disk') {
        const R = Math.max(1, f.R * easeOutCubic(u * 1.6))
        const a = Math.pow(1 - u, 2)
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R)
        g.addColorStop(0, `rgba(255,255,255,${a})`)
        g.addColorStop(0.25, rgba(f.c, a * 0.6))
        g.addColorStop(1, rgba(f.c, 0))
        ctx.fillStyle = g
        ctx.fillRect(f.x - R, f.y - R, R * 2, R * 2)
      }
    }

    /* ---------- shove elements away; they spring back ---------- */
    const push = (x, y, radius, strength) => {
      document.querySelectorAll('[data-push]').forEach((el) => {
        const b = el.getBoundingClientRect()
        if (b.bottom < 0 || b.top > h) return
        const dx = b.left + b.width / 2 - x
        const dy = b.top + b.height / 2 - y
        const d = Math.hypot(dx, dy) || 1
        if (d > radius) return
        const f = Math.pow(1 - d / radius, 1.5) * strength
        clearTimeout(pushTimers.get(el))
        el.style.transition = 'translate .14s cubic-bezier(.2,.8,.2,1)'
        el.style.translate = `${(dx / d) * f}px ${(dy / d) * f}px`
        pushTimers.set(el, setTimeout(() => {
          el.style.transition = 'translate 1.2s cubic-bezier(.16,1.45,.4,1)'
          el.style.translate = '0px 0px'
          pushTimers.set(el, setTimeout(() => { el.style.transition = '' }, 1250))
        }, 140))
      })
    }
    const quake = () => {
      html.classList.remove('quake')
      void html.offsetWidth
      html.classList.add('quake')
      timers.push(setTimeout(() => html.classList.remove('quake'), 650))
    }

    /* ---------- techniques ---------- */
    const CLICK = {
      void(x, y, m) {
        ring(x, y, 4, 120, 0.55, m.c2, 2.5)
        ring(x, y, 2, 64, 0.4, m.core, 1.2, 0.05)
        burst(x, y, 12, 220, 620, [m.c2, m.core])
      },
      flame(x, y, m) {
        arc(x, y, 58, rand(0, TAU), TAU * 0.72, 16, m.c1, 0.6)
        arc(x, y, 40, rand(0, TAU), -TAU * 0.5, 8, m.c2, 0.5, 0.05)
        burst(x, y, 10, 60, 220, [m.c1, m.c3], { g: -260, flicker: true, max: 0.9 })
      },
      sun(x, y, m) {
        arc(x, y, 54, rand(0, TAU), TAU, 11, m.c1, 0.65)
        rays(x, y, 12, 18, 66, m.c3, 0.5, 2, rand(0, TAU))
      },
      blade(x, y, m) {
        const a = rand(0, Math.PI)
        slash(x, y, a, 220, 7, m.c1, 0.34)
        slash(x, y, a + Math.PI / 2 + rand(-0.4, 0.4), 220, 7, m.c2, 0.34, 0.06)
        burst(x, y, 10, 320, 900, [m.core, m.c1], { drag: 5 })
      },
    }

    const RELEASE = {
      void(x, y, c, m) {
        disk(x, y, 200 * c, m.c3, 0.55)
        ring(x, y, 10, 760 * c, 1.1, m.c3, 6)
        ring(x, y, 6, 420 * c, 0.85, m.core, 2, 0.05)
        ring(x, y, 4, 220 * c, 0.65, m.c1, 2, 0.1)
        rays(x, y, 28, 40, 300 * c, m.c3, 0.7, 2.5, rand(0, TAU))
        burst(x, y, Math.round(50 * c), 300, 1300 * c, [m.c3, m.core, m.c1, m.c2])
      },
      flame(x, y, c, m) {
        disk(x, y, 170 * c, m.c1, 0.5)
        for (let k = 0; k < 3; k++) {
          arc(x, y, 70 + k * 70 * c, rand(0, TAU), (k % 2 ? -1 : 1) * TAU * 0.9, 26 - k * 5, k === 1 ? m.c2 : m.c1, 0.95, k * 0.08)
        }
        ring(x, y, 10, 460 * c, 0.9, m.c3, 4, 0.05)
        burst(x, y, Math.round(45 * c), 120, 520 * c, [m.c1, m.c3, m.c2], { g: -320, flicker: true, max: 1.2, drag: 2.2 })
      },
      sun(x, y, c, m) {
        disk(x, y, 240 * c, m.c1, 0.7)
        arc(x, y, 120 * c, rand(0, TAU), TAU, 26, m.c1, 1.05)
        arc(x, y, 175 * c, rand(0, TAU), -TAU, 12, m.c2, 1.15, 0.1)
        rays(x, y, 16, 70 * c, 340 * c, m.c3, 0.9, 3)
        rays(x, y, 16, 50 * c, 200 * c, m.core, 0.7, 1.5, Math.PI / 16, 0.06)
        ring(x, y, 10, 560 * c, 1.1, m.c3, 3, 0.08)
      },
      blade(x, y, c, m) {
        const n = 4 + Math.round(5 * c)
        for (let i = 0; i < n; i++) {
          slash(x + rand(-50, 50), y + rand(-50, 50), rand(0, Math.PI), 160 + 420 * c, 9, i % 2 ? m.c2 : m.c1, 0.42, i * 0.055)
        }
        ring(x, y, 8, 380 * c, 0.7, m.core, 1.5, 0.12)
        burst(x, y, 36, 400, 1300, [m.core, m.c1], { drag: 4.5 })
      },
    }

    /* ---------- input ---------- */
    const interactive = (el) => el?.closest?.('a, button, input, textarea, select, label, [data-nopower]')
    const setPos = (e) => {
      ptr.x = e.clientX
      ptr.y = e.clientY
      ptr.mouse = e.pointerType !== 'touch'
      if (!ptr.seen) { ptr.sx = ptr.x; ptr.sy = ptr.y; ptr.seen = true; trail.length = 0 }
    }
    const onMove = (e) => setPos(e)
    const onDown = (e) => {
      if (e.button !== 0) return
      setPos(e)
      ptr.down = true
      ptr.downAt = performance.now()
      ptr.charging = e.pointerType !== 'touch' && !interactive(e.target)
    }
    const endCharge = () => {
      charge = 0
      pinged = false
      ptr.down = false
      ptr.charging = false
      html.classList.remove('charging')
      sparks.forEach((p) => { if (p.attract) p.max = p.life + 0.15 })
    }
    const onUp = (e) => {
      if (!ptr.down) return
      const c = charge
      endCharge()
      const m = M()
      const x = e.clientX, y = e.clientY
      if (c > 0.3) {
        RELEASE[modeRef.current]?.(x, y, c, m)
        flash = 0.22 * c
        flashColor = m.c3
        push(x, y, 680 * c, 150 * c)
        quake()
      } else if (interactive(e.target)) {
        ring(x, y, 2, 46, 0.4, m.c1, 1.5)
      } else {
        CLICK[modeRef.current]?.(x, y, m)
        push(x, y, 240, 42)
      }
    }
    const onLeave = () => { ptr.seen = false }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', endCharge)
    html.addEventListener('pointerleave', onLeave)

    /* ---------- loop ---------- */
    let last = performance.now()
    let raf
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const m = M()
      const md = modeRef.current

      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'

      const ease = 1 - Math.exp(-dt * 22)
      ptr.sx += (ptr.x - ptr.sx) * ease
      ptr.sy += (ptr.y - ptr.sy) * ease
      spin += dt * (2.4 + charge * 9)

      // charging: streaks of energy spiral inward
      if (ptr.down && ptr.charging && now - ptr.downAt > 170) {
        if (charge === 0) {
          html.classList.add('charging')
          window.getSelection()?.removeAllRanges()
        }
        charge = Math.min(1, charge + dt / 1.15)
        const rate = (34 + 110 * charge) * dt
        const n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0)
        for (let i = 0; i < n; i++) {
          const a = Math.random() * TAU
          const R = rand(130, 260)
          const tang = rand(120, 220)
          spark({
            x: ptr.x + Math.cos(a) * R, y: ptr.y + Math.sin(a) * R,
            vx: -Math.sin(a) * tang, vy: Math.cos(a) * tang,
            max: 2, w: rand(1, 2), c: Math.random() < 0.5 ? m.c1 : m.c2, attract: true,
          })
        }
        if (charge >= 1 && !pinged) { ring(ptr.x, ptr.y, 24, 110, 0.6, m.c3, 2); pinged = true }
      }

      // sparks
      ctx.lineCap = 'round'
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]
        p.life += dt
        let dead = p.life >= p.max
        if (!dead && p.attract && ptr.down) {
          const dx = ptr.x - p.x, dy = ptr.y - p.y
          const d = Math.hypot(dx, dy) + 0.001
          if (d < 10) dead = true
          else {
            const acc = 1400 + 4200 * charge
            p.vx += (dx / d) * acc * dt
            p.vy += (dy / d) * acc * dt
            const damp = Math.exp(-1.8 * dt)
            p.vx *= damp
            p.vy *= damp
          }
        } else if (!dead) {
          const damp = Math.exp(-p.drag * dt)
          p.vx *= damp
          p.vy = p.vy * damp + p.g * dt
        }
        if (dead) {
          sparks[i] = sparks[sparks.length - 1]
          sparks.pop()
          continue
        }
        p.x += p.vx * dt
        p.y += p.vy * dt
        const t = p.life / p.max
        let a = p.attract ? Math.min(1, p.life * 6) * 0.9 : Math.pow(1 - t, 1.2)
        if (p.flicker) a *= 0.55 + 0.45 * Math.sin(p.life * 28 + p.seed)
        const k = p.attract ? 0.045 : 0.03
        ctx.lineWidth = p.w * (p.attract ? 1 : 1 - t * 0.6)
        ctx.strokeStyle = rgba(p.c, a)
        ctx.beginPath()
        ctx.moveTo(p.x - p.vx * k, p.y - p.vy * k)
        ctx.lineTo(p.x, p.y)
        ctx.stroke()
      }

      // effects
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i]
        f.t += dt
        if (f.t < 0) continue
        const u = f.t / f.dur
        if (u >= 1) { fx.splice(i, 1); continue }
        drawFx(f, u)
      }

      // cursor
      if (ptr.seen && ptr.mouse) {
        const x = ptr.sx, y = ptr.sy

        trail.unshift(x, y)
        if (trail.length > 36) trail.length = 36
        const segs = trail.length / 2
        for (let i = 1; i < segs; i++) {
          const a = 1 - i / segs
          ctx.lineWidth = (md === 'blade' ? 2.2 : 3.2) * a
          ctx.strokeStyle = rgba(m.c1, a * 0.45)
          ctx.beginPath()
          ctx.moveTo(trail[i * 2 - 2], trail[i * 2 - 1])
          ctx.lineTo(trail[i * 2], trail[i * 2 + 1])
          ctx.stroke()
        }

        if (charge > 0) {
          const ce = easeOutCubic(charge)
          const sep = (1 - ce) * 46 + 2
          // seal rings
          ctx.lineWidth = 1
          ctx.setLineDash([2, 7])
          ctx.lineDashOffset = -spin * 10
          ctx.strokeStyle = rgba(m.c3, 0.6 * ce)
          ctx.beginPath()
          ctx.arc(x, y, 30 + ce * 26, 0, TAU)
          ctx.stroke()
          ctx.setLineDash([18, 10])
          ctx.lineDashOffset = spin * 6
          ctx.strokeStyle = rgba(m.c3, 0.35 * ce)
          ctx.beginPath()
          ctx.arc(x, y, 48 + ce * 36, 0, TAU)
          ctx.stroke()
          ctx.setLineDash([])

          // two energies orbit and fuse
          ;[m.c1, m.c2].forEach((col, k) => {
            const ang = spin * 2 + k * Math.PI
            ctx.lineWidth = 2.5
            ctx.strokeStyle = rgba(col, 0.55)
            ctx.beginPath()
            ctx.arc(x, y, sep, ang - 1.2, ang)
            ctx.stroke()
            const ox = x + Math.cos(ang) * sep, oy = y + Math.sin(ang) * sep
            const s = 16 + charge * 12
            ctx.globalAlpha = 1
            ctx.drawImage(sprite(col), ox - s, oy - s, s * 2, s * 2)
            ctx.fillStyle = 'rgba(255,255,255,.95)'
            ctx.beginPath()
            ctx.arc(ox, oy, 2.2, 0, TAU)
            ctx.fill()
          })

          if (md === 'sun' || md === 'flame') {
            const n = 12
            ctx.strokeStyle = rgba(m.c3, 0.5 * ce)
            ctx.lineWidth = 1.5
            ctx.beginPath()
            for (let i = 0; i < n; i++) {
              const a = -spin * 0.8 + (i / n) * TAU
              ctx.moveTo(x + Math.cos(a) * (18 + ce * 10), y + Math.sin(a) * (18 + ce * 10))
              ctx.lineTo(x + Math.cos(a) * (26 + ce * 22), y + Math.sin(a) * (26 + ce * 22))
            }
            ctx.stroke()
          }

          if (charge > 0.4) {
            const s = (charge - 0.4) * 140 * (0.94 + 0.06 * Math.sin(now / 45))
            ctx.globalAlpha = clamp01((charge - 0.4) * 2.5)
            ctx.drawImage(sprite(m.c3), x - s, y - s, s * 2, s * 2)
            ctx.globalAlpha = 1
            ctx.fillStyle = 'rgba(255,255,255,.95)'
            ctx.beginPath()
            ctx.arc(x, y, 2 + charge * 4, 0, TAU)
            ctx.fill()
          }
        } else {
          // idle cursor per style
          ctx.globalAlpha = 0.9
          if (md !== 'blade') {
            const s = 15 + 1.5 * Math.sin(now / 320)
            ctx.drawImage(sprite(m.c1), x - s, y - s, s * 2, s * 2)
          }
          ctx.globalAlpha = 1
          ctx.lineWidth = 1
          ctx.strokeStyle = rgba(m.c3, 0.7)
          if (md === 'void') {
            ctx.setLineDash([3, 5])
            ctx.lineDashOffset = -spin * 8
            ctx.beginPath()
            ctx.arc(x, y, 11, 0, TAU)
            ctx.stroke()
            ctx.setLineDash([])
          } else if (md === 'sun') {
            ctx.beginPath()
            for (let i = 0; i < 8; i++) {
              const a = spin * 0.6 + (i / 8) * TAU
              ctx.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9)
              ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14)
            }
            ctx.stroke()
          } else if (md === 'flame') {
            emberClock += dt
            if (emberClock > 0.07) {
              emberClock = 0
              spark({ x: x + rand(-4, 4), y, vx: rand(-15, 15), vy: rand(-60, -20), g: -90, max: rand(0.5, 0.9), w: rand(1, 1.8), c: Math.random() < 0.6 ? m.c1 : m.c3, flicker: true, seed: Math.random() * 10, drag: 1 })
            }
          } else if (md === 'blade') {
            ctx.strokeStyle = rgba(m.core, 0.85)
            ctx.beginPath()
            ctx.moveTo(x, y - 7); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 7); ctx.lineTo(x - 7, y); ctx.closePath()
            ctx.stroke()
          }
          ctx.fillStyle = 'rgba(255,255,255,.95)'
          ctx.beginPath()
          ctx.arc(x, y, 2, 0, TAU)
          ctx.fill()
        }
      } else {
        trail.length = 0
      }

      if (flash > 0) {
        ctx.globalAlpha = flash
        ctx.fillStyle = rgba(flashColor, 1)
        ctx.fillRect(0, 0, w, h)
        flash = Math.max(0, flash - dt * 1.2)
      }
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', endCharge)
      html.removeEventListener('pointerleave', onLeave)
      html.classList.remove('charging', 'quake')
      ctx.clearRect(0, 0, w, h)
    }
  }, [enabled])

  return <canvas ref={ref} className="powers" aria-hidden="true" />
}
