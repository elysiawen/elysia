import { useEffect, useMemo, useRef, useState } from 'react'
import ChatWidget from './ChatWidget'
import engrave from './assets/elysia-engrave.png'
import heroImg from './assets/elysia-hero.png'
import './App.css'
import { profile } from './data/profile'
import { floatQuotes, theySay, timeQuotes } from './data/quotes'
import { story } from './data/story'
import HeroSection from './components/HeroSection'
import ProfileSection from './components/ProfileSection'
import StorySection from './components/StorySection'
import RelationsSection from './components/RelationsSection'
import TheySaySection from './components/TheySaySection'
import Footer from './components/Footer'
import { useQuotePool } from './hooks/useQuotePool'

const scrambleChars = '爱莉希雅ABCDEFGHIJKLMNOPQRSTUVWXYZあいうえお♡♪'

function getTimeSlot(h: number) {
  if (h >= 6 && h < 12) return 'morning'
  if (h >= 12 && h < 18) return 'afternoon'
  if (h >= 18 && h < 21) return 'evening'
  if (h >= 21) return 'night'
  return 'dawn'
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function useScramble(target: string, trigger: boolean, duration = 1200) {
  const [display, setDisplay] = useState(target)

  useEffect(() => {
    if (!trigger) return
    const start = performance.now()
    const chars = target.split('')
    let raf: number

    const tick = (now: number) => {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const revealed = Math.floor(progress * chars.length)
      const text = chars.map((c, i) => {
        if (i < revealed) return c
        if (c === ' ') return ' '
        return scrambleChars[Math.floor(Math.random() * scrambleChars.length)]
      }).join('')
      setDisplay(text)
      if (progress < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        setDisplay(target)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, trigger, duration])

  return display
}

function useElapsed() {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m}分${String(s).padStart(2, '0')}秒` : `${s}秒`
}

function useDaysSinceFirstVisit() {
  const [days] = useState(() => {
    const key = 'elysia-first-visit'
    try {
      const stored = localStorage.getItem(key)
      if (stored) {
        const first = new Date(stored).getTime()
        if (Number.isFinite(first)) {
          return Math.max(1, Math.floor((Date.now() - first) / 86400000) + 1)
        }
      }
      localStorage.setItem(key, new Date().toISOString())
    } catch {
      // 存储不可用时使用默认值
    }
    return 1
  })
  return days
}

function App() {
  const shellRef = useRef<HTMLDivElement>(null)
  const petalCanvasRef = useRef<HTMLCanvasElement>(null)
  const trailCanvasRef = useRef<HTMLCanvasElement>(null)
  const whisperRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLParagraphElement>(null)
  const [entered, setEntered] = useState(false)
  const [scrollProgress, setScrollProgress] = useState(0)
  const elapsed = useElapsed()
  const daysSinceVisit = useDaysSinceFirstVisit()

  const timeSlot = getTimeSlot(new Date().getHours())

  const greeting = useMemo(() => pick(timeQuotes[timeSlot]), [timeSlot])

  // shared time-filtered quote pool — shuffle once, draw sequentially, reshuffle when exhausted
  const now = new Date()
  const isBirthday = now.getMonth() === 10 && now.getDate() === 11 // 11月11日
  const birthdayQuote = '今天是我的生日哦。要一起庆祝吗？就我们两个人。'
  const poolQuotes = useMemo(
    () => [...floatQuotes, ...timeQuotes[timeSlot]],
    [timeSlot],
  )
  const quotePool = useQuotePool(
    poolQuotes,
    isBirthday ? birthdayQuote : undefined,
  )
  const [mainQuote, setMainQuote] = useState(isBirthday ? birthdayQuote : '')
  const mainQuoteRef = useRef(mainQuote)

  useEffect(() => {
    if (mainQuoteRef.current) return
    const initial = quotePool()
    mainQuoteRef.current = initial
    setMainQuote(initial)
  }, [quotePool])

  const titleText = useScramble('爱莉希雅', entered, 1000)

  useEffect(() => {
    const t = setTimeout(() => setEntered(true), 200)
    return () => clearTimeout(t)
  }, [])

  // main quote: slow breathe cycle
  useEffect(() => {
    const t = setInterval(() => {
      const next = quotePool(mainQuoteRef.current)
      mainQuoteRef.current = next
      setMainQuote(next)
    }, 10000)
    return () => clearInterval(t)
  }, [quotePool])

  // ambient whispers — drifting starlight around the main quote
  useEffect(() => {
    const container = whisperRef.current
    const main = mainRef.current
    if (!container || !main) return

    const timeoutIds = new Set<ReturnType<typeof setTimeout>>()
    const cleanups = new Set<() => void>()

    const spawn = () => {
      if (container.childElementCount >= 9) return

      const text = quotePool(mainQuoteRef.current)

      // measure main quote bounds relative to container
      const cr = container.getBoundingClientRect()
      const mr = main.getBoundingClientRect()
      const pad = 40
      const mBox = {
        l: ((mr.left - cr.left - pad) / cr.width) * 100,
        r: ((mr.right - cr.left + pad) / cr.width) * 100,
        t: ((mr.top - cr.top - pad) / cr.height) * 100,
        b: ((mr.bottom - cr.top + pad) / cr.height) * 100,
      }

      // measure existing whispers
      const siblings = Array.from(container.querySelectorAll<HTMLElement>('.whisper-ambient'))
      const hitPad = 3
      const existing = siblings.map((el) => {
        const r = el.getBoundingClientRect()
        return {
          l: ((r.left - cr.left - hitPad) / cr.width) * 100,
          r: ((r.right - cr.left + hitPad) / cr.width) * 100,
          t: ((r.top - cr.top - hitPad) / cr.height) * 100,
          b: ((r.bottom - cr.top + hitPad) / cr.height) * 100,
        }
      })

      // estimated new whisper size in %
      const nw = 22  // ~22% width
      const nh = 10  // ~10% height

      // rectangle-rectangle overlap test
      const overlaps = (a: {l:number;r:number;t:number;b:number}, bl:number, bt:number, br:number, bb: number) =>
        a.l < br && a.r > bl && a.t < bb && a.b > bt

      let cx = 0, cy = 0
      for (let attempt = 0; attempt < 50; attempt++) {
        cx = 3 + Math.random() * (94 - nw)
        cy = 5 + Math.random() * (90 - nh)
        const hitMain = overlaps(mBox, cx, cy, cx + nw, cy + nh)
        const hitExisting = existing.some((r) => overlaps(r, cx, cy, cx + nw, cy + nh))
        if (!hitMain && !hitExisting) break
      }

      const dur = 25 + Math.random() * 15
      const delay = Math.random() * 2
      const size = 0.7 + Math.random() * 0.5
      // drift direction: slow, elegant, random angle
      const angle = Math.random() * Math.PI * 2
      const drift = 12 + Math.random() * 20
      const dx = Math.cos(angle) * drift
      const dy = Math.sin(angle) * drift

      const el = document.createElement('span')
      el.className = 'whisper-ambient'
      el.textContent = text
      el.style.setProperty('--w-top', `${cy}%`)
      el.style.setProperty('--w-left', `${cx}%`)
      el.style.setProperty('--w-dur', `${dur}s`)
      el.style.setProperty('--w-delay', `${delay}s`)
      el.style.setProperty('--w-size', `${size}`)
      el.style.setProperty('--w-dx', `${dx.toFixed(1)}px`)
      el.style.setProperty('--w-dy', `${dy.toFixed(1)}px`)
      const cleanup = () => {
        el.removeEventListener('animationend', cleanup)
        el.remove()
        cleanups.delete(cleanup)
      }
      cleanups.add(cleanup)
      el.addEventListener('animationend', cleanup)
      const tid = setTimeout(() => {
        cleanup()
        timeoutIds.delete(tid)
      }, (dur + delay) * 1000 + 1000)
      timeoutIds.add(tid)
      container.appendChild(el)
    }

    spawn()
    const t = setInterval(spawn, 3000)
    return () => {
      clearInterval(t)
      timeoutIds.forEach(id => clearTimeout(id))
      cleanups.forEach(fn => fn())
    }
  }, [quotePool])

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setScrollProgress(max > 0 ? Math.min(window.scrollY / max, 1) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const el = shellRef.current
    if (!el) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / window.innerWidth - 0.5) * 2
        const y = (e.clientY / window.innerHeight - 0.5) * 2
        el.style.setProperty('--mx', `${x}`)
        el.style.setProperty('--my', `${y}`)
        el.style.setProperty('--gx', `${e.clientX}px`)
        el.style.setProperty('--gy', `${e.clientY}px`)
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove) }
  }, [])

  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('.anim-in')
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        e.target.classList.toggle('visible', e.isIntersecting)
      }),
      { threshold: 0.12, rootMargin: '0px 0px -50px 0px' },
    )
    els.forEach((el) => obs.observe(el))

    const footer = document.querySelector<HTMLElement>('.footer')
    if (footer && !footer.classList.contains('visible')) {
      const footObs = new IntersectionObserver(
        ([e]) => { if (e.isIntersecting) footer.classList.add('visible') },
        { threshold: 0.1 },
      )
      footObs.observe(footer)
      return () => { obs.disconnect(); footObs.disconnect() }
    }

    return () => obs.disconnect()
  }, [])


  useEffect(() => {
    const canvas = petalCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    let w = 0, h = 0
    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    interface Petal {
      x: number; y: number; size: number; speedY: number
      rot: number; rotSpeed: number; opacity: number
      swayAmp: number; swayFreq: number; swayPhase: number
      grad: CanvasGradient
    }

    const petals: Petal[] = Array.from({ length: 25 }, () => {
      const size = 6 + Math.random() * 10
      const hue = 330 + Math.random() * 30
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, size)
      grad.addColorStop(0, `hsla(${hue}, 80%, 88%, 0.9)`)
      grad.addColorStop(1, `hsla(${hue}, 70%, 75%, 0.6)`)
      return {
        x: Math.random() * w,
        y: Math.random() * h - h,
        size,
        speedY: 0.15 + Math.random() * 0.25,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.008,
        opacity: 0.35 + Math.random() * 0.35,
        swayAmp: 30 + Math.random() * 50,
        swayFreq: 0.003 + Math.random() * 0.004,
        swayPhase: Math.random() * Math.PI * 2,
        grad,
      }
    })

    let frame = 0
    let raf = 0
    let running = true
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      frame++

      for (const p of petals) {
        p.y += p.speedY
        p.rot += p.rotSpeed
        const swayX = Math.sin(frame * p.swayFreq + p.swayPhase) * p.swayAmp

        if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w }
        if (p.x < -40) p.x = w + 20
        if (p.x > w + 40) p.x = -20

        const px = p.x + swayX
        ctx.save()
        ctx.translate(px, p.y)
        ctx.rotate(p.rot)
        ctx.globalAlpha = p.opacity

        // petal shape
        ctx.beginPath()
        ctx.moveTo(0, -p.size * 0.5)
        ctx.bezierCurveTo(p.size * 0.5, -p.size * 0.3, p.size * 0.4, p.size * 0.4, 0, p.size * 0.5)
        ctx.bezierCurveTo(-p.size * 0.4, p.size * 0.4, -p.size * 0.5, -p.size * 0.3, 0, -p.size * 0.5)

        ctx.fillStyle = p.grad
        ctx.fill()

        ctx.restore()
      }

      raf = requestAnimationFrame(draw)
    }

    // pause animation when tab is not visible
    const onVisibility = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(raf)
      } else if (!running) {
        running = true
        raf = requestAnimationFrame(draw)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    draw()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  // mouse trail particles
  useEffect(() => {
    const canvas = trailCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    let w = 0, h = 0
    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    interface Particle {
      x: number; y: number
      vx: number; vy: number
      life: number; maxLife: number
      size: number
      hue: number
    }

    const particles: Particle[] = []
    let lastX = 0, lastY = 0
    let lastTime = 0
    let raf = 0

    const spawnAt = (x: number, y: number, vx: number, vy: number) => {
      const speed = Math.sqrt(vx * vx + vy * vy)
      const count = Math.min(Math.floor(speed / 6), 4) + 1
      for (let i = 0; i < count; i++) {
        const angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 1.2
        const v = 0.3 + Math.random() * 0.8
        particles.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v,
          life: 1,
          maxLife: 0.5 + Math.random() * 0.5,
          size: 2 + Math.random() * 3,
          hue: 330 + Math.random() * 30,
        })
      }
    }

    const onMove = (e: PointerEvent) => {
      const now = performance.now()
      const dt = (now - lastTime) / 1000
      if (dt > 0 && lastTime > 0) {
        const vx = (e.clientX - lastX) / dt
        const vy = (e.clientY - lastY) / dt
        const speed = Math.sqrt(vx * vx + vy * vy)
        if (speed > 80) spawnAt(e.clientX, e.clientY, vx, vy)
      }
      lastX = e.clientX
      lastY = e.clientY
      lastTime = now
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    let prev = 0
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      const dt = prev ? (now - prev) / 1000 : 0.016
      prev = now

      ctx.clearRect(0, 0, w, h)
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.life -= dt / p.maxLife
        if (p.life <= 0) { particles.splice(i, 1); continue }
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.02 // gentle gravity
        const alpha = p.life * 0.7
        const s = p.size * p.life
        ctx.beginPath()
        ctx.arc(p.x, p.y, s, 0, Math.PI * 2)
        ctx.fillStyle = `hsla(${p.hue}, 80%, 82%, ${alpha})`
        ctx.fill()
      }
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <div ref={shellRef} className={`shell ${entered ? 'entered' : ''}`}>
      <div className="scroll-progress" style={{ transform: `scaleX(${scrollProgress})` }} />

      <div className="bg-aurora" />
      <div className="bg-grid" />
      <div className="glow-cursor" />

      <canvas ref={petalCanvasRef} className="petal-canvas" aria-hidden />
      <canvas ref={trailCanvasRef} className="trail-canvas" aria-hidden />

      <div className="elapsed" aria-hidden>
        <div className="elapsed-days">我们相遇的第 {daysSinceVisit} 天</div>
        <div className="elapsed-row">
          <span className="elapsed-dot" />
          <span>已相伴 {elapsed}</span>
        </div>
      </div>

      <HeroSection titleText={titleText} greeting={greeting} engrave={engrave} heroImg={heroImg} />
      <ProfileSection items={profile} />
      <div className="divider anim-in"><span className="divider-line" /><img className="divider-mark" src={engrave} alt="" /><span className="divider-line" /></div>
      <StorySection items={story} />
      <div className="divider anim-in"><span className="divider-line" /><img className="divider-mark" src={engrave} alt="" /><span className="divider-line" /></div>
      <section className="whisper-section anim-in" id="quotes">
        <div className="section-label">She Says</div><h2 className="section-title">她说...</h2>
        <div className="whisper-space"><div className="whisper-ambient-layer" ref={whisperRef} /><p key={mainQuote} className="whisper-main" ref={mainRef}>{mainQuote}</p></div>
      </section>
      <div className="divider anim-in"><span className="divider-line" /><img className="divider-mark" src={engrave} alt="" /><span className="divider-line" /></div>
      <RelationsSection />
      <div className="divider anim-in"><span className="divider-line" /><img className="divider-mark" src={engrave} alt="" /><span className="divider-line" /></div>
      <TheySaySection items={theySay} />
      <div className="divider anim-in"><span className="divider-line" /><img className="divider-mark" src={engrave} alt="" /><span className="divider-line" /></div>
      <section className="signet-section anim-in"><div className="signet-hero"><img className="signet-img" src={engrave} alt="" aria-hidden /><div className="signet-glow" /></div><h2 className="section-title">「真我」之铭</h2><p className="signet-sub">Realme</p></section>
      <Footer />      <ChatWidget />
    </div>
  )
}

export default App

