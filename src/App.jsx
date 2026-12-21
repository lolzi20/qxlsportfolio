import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, Volume2, VolumeX } from 'lucide-react'
import Intro from './Intro'
import VoidBackground from './VoidBackground'
import Powers from './Powers'
import { MODES, MODE_KEYS } from './modes'
import './intro.css'

/* ------------------------------------------------------------------
   EDIT THIS BLOCK: everything personal lives here.
------------------------------------------------------------------ */
const PROFILE = {
  name: 'qxl',
  role: 'Web Designer & Roblox Trailer Creator',
  lede: 'I build websites and cinematic Roblox trailers that make people stop scrolling.',
  discordUsername: 'richoffsalah',
  discordUserId: '1492291973334437970',
  about: 'I’m qxl. I make websites and Roblox trailers, and I care about the details: the timing of a cut, the weight of an animation, the feel of a page the moment it opens.',
  aboutMore: 'Whether it’s a trailer for your game or a site for your brand, I’ll make something that looks and feels like nothing else on the platform.',
  skills: ['Web design', 'Front-end development', 'Roblox trailers', 'Cinematics', 'Motion', 'Editing'],
}

// "What fuels me": each panel switches the site to that power style.
// quote = a short credited line from the series; note = your own words.
const FUELS = [
  {
    mode: 'flame', kanji: '炎', label: 'Flame',
    quote: 'Set your heart ablaze.', jp: '心を燃やせ',
    credit: 'Kyojuro Rengoku · Demon Slayer',
    note: 'Go all in. Every project gets the full flame, no matter how small the brief.',
  },
  {
    mode: 'sun', kanji: '日', label: 'Sun',
    title: 'The first and strongest style.', jp: '日の呼吸',
    credit: 'Inspired by Yoriichi Tsugikuni · Demon Slayer',
    note: 'Effortless on screen, because of a thousand hours nobody saw. That’s the bar for every frame I cut.',
  },
  {
    mode: 'blade', kanji: '翼', label: 'Freedom',
    quote: 'Dedicate your hearts!', jp: '心臓を捧げよ',
    credit: 'Erwin Smith · Attack on Titan',
    note: 'Fly past the walls. Never settle for the template everyone else is using.',
  },
]

// color = the card's energy color. glyph = big character on the cover.
// image (optional) = path to a thumbnail, e.g. '/work/trailer-one.jpg' in /public
const PROJECTS = [
  // EDIT: replace these placeholders with your real work
  { title: 'Trailer One', kind: 'Roblox trailer', year: '2026', color: '#4AA8FF', glyph: '映', href: '#' },
  {
    title: 'Rootwake Games',
    kind: 'Game website',
    year: '2026',
    color: '#91D66B',
    glyph: 'R',
    href: 'https://rootwakegamess.vercel.app/',
    note: 'Unfinished: waiting for the owner to create and grow their games.',
  },
  { title: 'Trailer Two', kind: 'Roblox trailer', year: '2025', color: '#FF3B5C', glyph: '動', href: '#' },
  { title: 'Website Two', kind: 'Website', year: '2025', color: '#7BE0C3', glyph: '創', href: '#' },
]
/* ---------------------------------------------------------------- */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const lerp = (a, b, t) => a + (b - a) * t
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* Hero name: letters get heavier and wider near the cursor,
   and ripple on their own when there is no cursor (touch screens). */
function HeroName({ text }) {
  const letters = useRef([])

  useEffect(() => {
    if (reducedMotion()) return

    const pointer = { x: 0, y: 0, active: false }
    const onMove = (e) => {
      if (e.pointerType === 'touch') return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
    }
    const onLeave = () => { pointer.active = false }
    window.addEventListener('pointermove', onMove)
    document.documentElement.addEventListener('pointerleave', onLeave)

    const current = letters.current.map(() => ({ wght: 300, wdth: 75 }))
    let frame
    const tick = (t) => {
      const reach = clamp(window.innerWidth * 0.22, 140, 340)
      letters.current.forEach((el, i) => {
        if (!el) return
        let influence
        if (pointer.active) {
          const b = el.getBoundingClientRect()
          const d = Math.hypot(b.left + b.width / 2 - pointer.x, b.top + b.height / 2 - pointer.y)
          influence = clamp(1 - d / reach, 0, 1)
        } else {
          influence = ((Math.sin(t / 900 + i * 0.55) + 1) / 2) * 0.65
        }
        const s = current[i]
        s.wght = lerp(s.wght, 300 + 500 * influence, 0.12)
        s.wdth = lerp(s.wdth, 75 + 25 * influence, 0.12)
        el.style.fontVariationSettings = `"wght" ${s.wght.toFixed(1)}, "wdth" ${s.wdth.toFixed(1)}`
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  let n = 0
  return (
    <h1 className="name" aria-label={text} data-short={text.length <= 5 ? '' : undefined}>
      {text.split(' ').map((word) => (
        <span className="word" key={word} aria-hidden="true">
          {[...word].map((char) => {
            const i = n++
            return (
              <span
                key={i}
                className="ch"
                data-push
                style={{ '--i': i }}
                ref={(el) => { letters.current[i] = el }}
              >
                {char}
              </span>
            )
          })}
        </span>
      ))}
    </h1>
  )
}

/* Rotating ring of text around a tiny void core. */
function Orbit() {
  const text = 'Websites ✦ Roblox trailers ✦ Cinematics ✦ '
  return (
    <a href="#work" className="orbit" aria-label="See my work" data-push>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <path id="orbit-path" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <text><textPath href="#orbit-path" textLength="488">{text}</textPath></text>
      </svg>
      <span className="orbit-core" lang="ja" aria-hidden="true">空</span>
    </a>
  )
}

/* Scrolling strips that lean with scroll speed. */
function Marquee() {
  const ref = useRef(null)

  useEffect(() => {
    if (reducedMotion()) return
    let lastY = window.scrollY
    let skew = 0
    let raf
    const tick = () => {
      const v = window.scrollY - lastY
      lastY = window.scrollY
      skew = lerp(skew, clamp(v * 0.12, -6, 6), 0.1)
      ref.current?.style.setProperty('--skew', skew.toFixed(3))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const words = ['Websites', '無量空処', 'Roblox trailers', '領域展開', 'Cinematics', '∞', 'Motion']
  const row = (cls) => (
    <div className={`marquee-row ${cls}`} aria-hidden="true">
      {[0, 1].map((k) => words.map((w, i) => (
        <span key={`${k}-${i}`} className={i % 2 ? 'solid' : ''}>{w}</span>
      )))}
    </div>
  )

  return (
    <div className="marquee" ref={ref}>
      {row('')}
      {row('rev')}
    </div>
  )
}

function SectionTitle({ num, children, jp }) {
  return (
    <h2 className="section-title" data-reveal data-push>
      <span className="num">{num}</span>
      {children}
      <span className="jp" lang="ja" aria-hidden="true">{jp}</span>
    </h2>
  )
}

/* A card that tilts toward the cursor, with a moving glare and a glowing border. */
function ProjectCard({ p, i }) {
  const ref = useRef(null)

  const move = (e) => {
    if (e.pointerType === 'touch' || reducedMotion()) return
    const el = ref.current
    const b = el.getBoundingClientRect()
    const x = (e.clientX - b.left) / b.width
    const y = (e.clientY - b.top) / b.height
    el.style.setProperty('--rx', `${((0.5 - y) * 12).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${((x - 0.5) * 16).toFixed(2)}deg`)
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
  }
  const leave = () => {
    const el = ref.current
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }

  return (
    <li data-reveal style={{ '--d': `${i * 90}ms` }}>
      <a
        ref={ref}
        href={p.href}
        target={p.href === '#' ? undefined : '_blank'}
        rel={p.href === '#' ? undefined : 'noopener noreferrer'}
        className="card"
        style={{ '--c': p.color }}
        onPointerMove={move}
        onPointerLeave={leave}
        data-push
      >
        <div className="card-in">
          <div className="cover">
            {p.image
              ? <img src={p.image} alt="" loading="lazy" />
              : <span className="glyph" lang="ja" aria-hidden="true">{p.glyph}</span>}
            <span className="glare" aria-hidden="true" />
          </div>
          <div className="meta">
            <span className="p-title">{p.title}</span>
            <span className="p-kind">{p.kind} · {p.year}</span>
          </div>
          {p.note && <p className="p-note">{p.note}</p>}
          <span className="arrow" aria-hidden="true"><ArrowUpRight size={20} /></span>
        </div>
      </a>
    </li>
  )
}

function Work() {
  return (
    <section id="work" className="work">
      <SectionTitle num="01" jp="作品">Selected work</SectionTitle>
      <ul className="cards">
        {PROJECTS.map((p, i) => <ProjectCard key={p.title} p={p} i={i} />)}
      </ul>
    </section>
  )
}

/* Words light up one by one as the paragraph scrolls through the screen. */
function ScrubText({ text }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    const words = [...el.querySelectorAll('.w')]
    if (reducedMotion()) { words.forEach((w) => { w.style.opacity = 1 }); return }

    let raf = 0
    const update = () => {
      raf = 0
      const b = el.getBoundingClientRect()
      const vh = window.innerHeight
      const p = clamp((vh * 0.85 - b.top) / (b.height + vh * 0.35), 0, 1)
      const lit = p * words.length
      words.forEach((w, i) => { w.style.opacity = (0.14 + 0.86 * clamp(lit - i, 0, 1)).toFixed(3) })
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])

  return (
    <p ref={ref} className="scrub">
      {text.split(' ').map((w, i) => <span className="w" key={i}>{w} </span>)}
    </p>
  )
}

function RengokuPortrait() {
  const portraitRef = useRef(null)
  const [burnStage, setBurnStage] = useState(0)
  const [burning, setBurning] = useState(false)

  useEffect(() => {
    const portrait = portraitRef.current
    if (!portrait || reducedMotion() || !window.IntersectionObserver) return

    let firstBurn
    let burnInterval
    let flameTimeout
    const burn = () => {
      setBurning(true)
      setBurnStage((stage) => Math.min(stage + 1, 6))
      window.clearTimeout(flameTimeout)
      flameTimeout = window.setTimeout(() => setBurning(false), 5200)
    }
    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(firstBurn)
      window.clearInterval(burnInterval)
      if (entry.isIntersecting) {
        firstBurn = window.setTimeout(burn, 1800)
        burnInterval = window.setInterval(burn, 10800)
      } else {
        window.clearTimeout(flameTimeout)
        setBurning(false)
      }
    }, { threshold: 0.25 })

    observer.observe(portrait)
    return () => {
      observer.disconnect()
      window.clearTimeout(firstBurn)
      window.clearInterval(burnInterval)
      window.clearTimeout(flameTimeout)
    }
  }, [])

  return (
    <figure
      ref={portraitRef}
      className={`about-portrait${burning ? ' burning' : ''}`}
      style={{ '--portrait-zoom': 1 + burnStage * 0.018 }}
    >
      <img
        src="/rengoku.png"
        alt="Kyojuro Rengoku, the Flame Hashira, kneeling in a dark battlefield"
        loading="lazy"
      />
      <span className={`portrait-flames${burning ? ' burst' : ''}`} aria-hidden="true">
        <span className="fire-bed" />
        {[0, 1, 2, 3, 4, 5, 6].map((flame) => (
          <i
            className="flame-lick"
            key={flame}
            style={{
              left: `${6 + flame * 14}%`,
              height: `${Math.min(42 + (flame % 3) * 11 + burnStage * 4, 88)}%`,
              animationDelay: `${flame * .13}s`,
            }}
          />
        ))}
        {Array.from({ length: 12 }, (_, ember) => (
          <i
            className="portrait-ember"
            key={ember}
            style={{
              left: `${8 + (ember * 37) % 84}%`,
              bottom: `${4 + (ember * 23) % 24}%`,
              animationDelay: `${ember * .09}s`,
            }}
          />
        ))}
      </span>
      <figcaption>
        <span className="portrait-name">Kyojuro Rengoku</span>
        <span className="portrait-title">Flame Hashira · 炎柱</span>
        <a href="https://wall.alphacoders.com/big.php?i=1321251" target="_blank" rel="noopener noreferrer">
          Image source
        </a>
        <a
          className="portrait-gif-link"
          href="https://tenor.com/bGaMM.gif"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Watch Rengoku's final scene on Tenor"
        >
          Watch his final scene <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </figcaption>
    </figure>
  )
}

function About() {
  return (
    <section id="about" className="about">
      <SectionTitle num="02" jp="紹介">About</SectionTitle>
      <div className="about-grid">
        <RengokuPortrait />
        <div className="about-body">
          <ScrubText text={PROFILE.about} />
          <p className="about-more" data-reveal>{PROFILE.aboutMore}</p>
          <ul className="chips" aria-label="Skills">
            {PROFILE.skills.map((s, i) => (
              <li key={s} className="chip" data-reveal data-push style={{ '--d': `${i * 60}ms` }}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Fuel({ mode, setMode }) {
  return (
    <section id="fuel" className="fuel">
      <SectionTitle num="03" jp="魂">What fuels me</SectionTitle>
      <ul className="fuel-grid">
        {FUELS.map((f, i) => {
          const m = MODES[f.mode]
          const active = mode === f.mode
          return (
            <li key={f.mode} data-reveal style={{ '--d': `${i * 110}ms` }}>
              <button
                type="button"
                className={`fuel-card fuel-${f.mode}${active ? ' active' : ''}`}
                style={{ '--f1': m.accent[0], '--f2': m.accent[1] }}
                onClick={() => setMode(active ? 'void' : f.mode)}
                aria-pressed={active}
                data-push
              >
                <span className="fuel-fx" aria-hidden="true" />
                <span className="fuel-kanji" lang="ja" aria-hidden="true">{f.kanji}</span>
                <span className="fuel-label">{f.label} <span lang="ja">{f.jp}</span></span>
                {f.quote
                  ? <span className="fuel-quote">“{f.quote}”</span>
                  : <span className="fuel-quote is-title">{f.title}</span>}
                <span className="fuel-credit">{f.credit}</span>
                <span className="fuel-note">{f.note}</span>
                <span className="fuel-cta">{active ? 'Return to the void' : `Wield the ${f.label.toLowerCase()} style`} →</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* Floating switcher for the power styles (also keys 1–4). */
function ModeDock({ mode, setMode }) {
  return (
    <div className="dock" role="radiogroup" aria-label="Power style">
      {MODE_KEYS.map((k) => {
        const m = MODES[k]
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={mode === k}
            className={`dock-btn${mode === k ? ' on' : ''}`}
            style={{ '--f1': m.accent[0], '--f2': m.accent[1] }}
            onClick={() => setMode(k)}
            title={`${m.name} (${m.key})`}
          >
            <span className="dock-kanji" lang="ja" aria-hidden="true">{m.kanji}</span>
            <span className="dock-name">{m.name}</span>
          </button>
        )
      })}
    </div>
  )
}

function BackgroundMusic({ enabled, onToggle, audioRef }) {
  return (
    <aside className="music-widget" aria-label="Background music">
      <audio ref={audioRef} className="music-audio" src="/space-track.mp3" loop preload="auto" autoPlay />
      <button
        className="music-toggle"
        type="button"
        onClick={onToggle}
        aria-label={enabled ? 'Turn background music off' : 'Turn background music on'}
        title={enabled ? 'Turn background music off' : 'Turn background music on'}
      >
        {enabled ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
      </button>
    </aside>
  )
}

function Contact() {
  return (
    <section id="contact" className="contact">
      <SectionTitle num="04" jp="連絡">Contact</SectionTitle>
      <div className="contact-body">
        <p className="contact-big" data-reveal data-push>
          Let’s make<br />something <em>unreal</em>
        </p>

        <a
          className="discord-link"
          href={`https://discord.com/users/${PROFILE.discordUserId}`}
          target="_blank"
          rel="noopener noreferrer"
          data-reveal
        >
          <span className="discord-handle">@{PROFILE.discordUsername}</span>
          <span className="discord-cta">Add me or send a message on Discord <ArrowUpRight size={18} /></span>
        </a>
      </div>
    </section>
  )
}

export default function App() {
  useEffect(() => {
    document.title = `${PROFILE.name} – ${PROFILE.role}`
  }, [])

  // add ?skip to the URL to jump straight past the intro while editing
  const skip = new URLSearchParams(window.location.search).has('skip')
  const [intro, setIntro] = useState(!skip)
  const [ready, setReady] = useState(skip)
  const [run, setRun] = useState(0) // bumps to replay the hero animation
  const [scrolled, setScrolled] = useState(false)
  // Start enabled for each visit. Browsers still require the visitor's Enter
  // click/key before audio can begin; keeping this session-only avoids a stale
  // saved "off" choice silencing future visits.
  const [musicEnabled, setMusicEnabled] = useState(true)
  const [musicStarted, setMusicStarted] = useState(false)
  const musicAudioRef = useRef(null)
  const audioContextRef = useRef(null)
  const [mode, setMode] = useState(() => {
    const saved = localStorage.getItem('power-style')
    return MODES[saved] ? saved : 'void'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('ready', ready)
  }, [ready])

  // Attempt audible autoplay as soon as the page mounts. Browsers may reject
  // this until the visitor interacts; the intro and speaker button retry it.
  useEffect(() => {
    const audio = musicAudioRef.current
    if (!audio || !musicEnabled) return
    audio.play()
      .then(() => setMusicStarted(true))
      .catch(() => setMusicStarted(false))
  }, [])

  // apply the style: site accents + remember it
  useEffect(() => {
    const root = document.documentElement
    const m = MODES[mode]
    root.dataset.mode = mode
    root.style.setProperty('--blue', m.accent[0])
    root.style.setProperty('--violet', m.accent[1])
    localStorage.setItem('power-style', mode)
  }, [mode])

  // keys 1–4 switch style
  useEffect(() => {
    if (intro) return
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return
      const k = MODE_KEYS.find((key) => MODES[key].key === e.key)
      if (k) setMode(k)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [intro])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // fade + rise elements in as they scroll into view
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) }
      })
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' })
    // hero items reveal as soon as the intro ends (CSS holds them until html.ready)
    document.querySelectorAll('.hero [data-reveal]').forEach((el) => el.classList.add('in'))
    document.querySelectorAll('main > :not(.hero) [data-reveal]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [run])

  const startMusic = useCallback(() => {
    const audio = musicAudioRef.current
    if (!audio) return

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (AudioContextClass && !audioContextRef.current) {
        const context = new AudioContextClass()
        const source = context.createMediaElementSource(audio)
        const dry = context.createGain()
        const delay = context.createDelay(2)
        const echo = context.createGain()
        const wet = context.createGain()

        // A quiet, single-feeling space echo; stronger feedback sounds like a beat.
        dry.gain.value = 0.9
        delay.delayTime.value = 0.24
        echo.gain.value = 0.12
        wet.gain.value = 0.16

        source.connect(dry)
        dry.connect(context.destination)
        source.connect(delay)
        delay.connect(wet)
        wet.connect(context.destination)
        delay.connect(echo)
        echo.connect(delay)

        audioContextRef.current = context
      }
      audioContextRef.current?.resume().catch(() => {})
    } catch (error) {
      // If Web Audio effects are unavailable, play the local track directly.
      console.warn('Audio echo is unavailable; playing without effects.', error)
    }

    if (!audio.paused && !audio.ended) {
      setMusicStarted(true)
      return
    }
    audio.play().then(() => setMusicStarted(true)).catch(() => setMusicStarted(false))
  }, [])
  const startMusicOnEnter = useCallback(() => {
    if (musicEnabled) startMusic()
  }, [musicEnabled, startMusic])
  const toggleMusic = useCallback(() => {
    if (musicEnabled && musicStarted) {
      musicAudioRef.current?.pause()
      setMusicStarted(false)
      setMusicEnabled(false)
      return
    }

    if (!musicEnabled) {
      setMusicEnabled(true)
    }
    startMusic()
  }, [musicEnabled, musicStarted, startMusic])

  // If unmuted autoplay is blocked, start on the visitor's first general
  // interaction so they never have to locate the small speaker control.
  useEffect(() => {
    if (!musicEnabled) return
    const onPointerDown = (event) => {
      if (event.target.closest?.('.music-toggle')) return
      startMusic()
    }
    const onKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') startMusic()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [musicEnabled, startMusic])

  return (
    <>
      {intro && <Intro onUserGesture={startMusicOnEnter} onCover={() => setReady(true)} onDone={() => setIntro(false)} />}
      <VoidBackground paused={intro && !ready} mode={mode} />
      <Powers enabled={ready} mode={mode} />
      {ready && <ModeDock mode={mode} setMode={setMode} />}
      <BackgroundMusic enabled={musicEnabled} onToggle={toggleMusic} audioRef={musicAudioRef} />

      <header className={`top${scrolled ? ' scrolled' : ''}`}>
        <a href="#top" className="mark">{PROFILE.name}</a>
        <nav aria-label="Main">
          <a href="#work">Work</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-meta" data-reveal>
            <span>{PROFILE.role}</span>
            <span className="hero-year">Portfolio ©{new Date().getFullYear()}</span>
          </div>

          <HeroName key={run} text={PROFILE.name} />

          <div className="hero-bottom">
            <p className="lede" data-reveal style={{ '--d': '600ms' }}>{PROFILE.lede}</p>
            <Orbit />
          </div>

          <div className="hero-foot" data-reveal style={{ '--d': '900ms' }}>
            <span className="power-hint">
              <kbd>Click</kbd> to strike <span className="sep">·</span> <kbd>Hold</kbd> to charge <span className="sep">·</span> <kbd>1–4</kbd> switch style
            </span>
            <a href="#work" className="scroll-cue" aria-label="Scroll to work"><ArrowDown size={18} /></a>
          </div>
        </section>

        <Marquee />
        <Work />
        <About />
        <Fuel mode={mode} setMode={setMode} />
        <Contact />
      </main>

      <footer className="foot">
        <span>© {new Date().getFullYear()} {PROFILE.name}</span>
        <button
          type="button"
          onClick={() => { window.scrollTo(0, 0); setReady(false); setRun((n) => n + 1); setIntro(true) }}
        >
          Replay intro
        </button>
      </footer>
    </>
  )
}
