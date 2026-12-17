import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import WallSection from './components/WallSection'
import { useQuotePool } from './hooks/useQuotePool'

const scrambleChars = '爱莉希雅ABCDEFGHIJKLMNOPQRSTUVWXYZあいうえお♡♪'
const BIRTHDAY_QUOTE = '今天是我的生日哦。要一起庆祝吗？就我们两个人。'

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

function useScramble(target: string, trigger: boolean, duration = 1000) {
  const [display, setDisplay] = useState(target)

  useEffect(() => {
    if (!trigger || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    const chars = target.split('')
    let raf = 0
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const revealed = Math.floor(progress * chars.length)
      setDisplay(chars.map((char, i) => {
        if (i < revealed || char === ' ') return char
        return scrambleChars[Math.floor(Math.random() * scrambleChars.length)]
      }).join(''))
      if (progress < 1) raf = requestAnimationFrame(tick)
      else setDisplay(target)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, trigger, duration])

  return display
}

function useElapsed() {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setSec((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const minutes = Math.floor(sec / 60)
  const seconds = sec % 60
  return minutes > 0 ? `${minutes}分${String(seconds).padStart(2, '0')}秒` : `${seconds}秒`
}

function useDaysSinceFirstVisit() {
  const [days] = useState(() => {
    const key = 'elysia-first-visit'
    try {
      const stored = localStorage.getItem(key)
      if (stored) {
        const first = new Date(stored).getTime()
        if (Number.isFinite(first)) return Math.max(1, Math.floor((Date.now() - first) / 86400000) + 1)
      }
      localStorage.setItem(key, new Date().toISOString())
    } catch {
      // 存储不可用时使用默认值
    }
    return 1
  })
  return days
}

export default function App() {
  const shellRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const petalCanvasRef = useRef<HTMLCanvasElement>(null)
  const trailCanvasRef = useRef<HTMLCanvasElement>(null)
  const whisperRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLParagraphElement>(null)
  const [entered, setEntered] = useState(false)
  const elapsed = useElapsed()
  const daysSinceVisit = useDaysSinceFirstVisit()
  const timeSlot = getTimeSlot(new Date().getHours())
  const greeting = useMemo(() => pick(timeQuotes[timeSlot]), [timeSlot])
  const now = new Date()
  const isBirthday = now.getMonth() === 10 && now.getDate() === 11
  const poolQuotes = useMemo(() => [...floatQuotes, ...timeQuotes[timeSlot]], [timeSlot])
  const quotePool = useQuotePool(poolQuotes, isBirthday ? BIRTHDAY_QUOTE : undefined)
  const [mainQuote, setMainQuote] = useState(isBirthday ? BIRTHDAY_QUOTE : '')
  const mainQuoteRef = useRef(mainQuote)
  const titleText = useScramble('爱莉希雅', entered)

  const cycleQuote = useCallback(() => {
    const next = quotePool(mainQuoteRef.current)
    mainQuoteRef.current = next
    setMainQuote(next)
  }, [quotePool])

  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), 80)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (mainQuoteRef.current) return
    const initial = quotePool()
    mainQuoteRef.current = initial
    setMainQuote(initial)
  }, [quotePool])

  useEffect(() => {
    const timer = window.setInterval(cycleQuote, 12000)
    return () => window.clearInterval(timer)
  }, [cycleQuote])

  useEffect(() => {
    const bar = progressRef.current
    if (!bar) return
    let raf = 0
    let max = 0
    const update = () => {
      raf = 0
      const progress = max > 0 ? Math.min(window.scrollY / max, 1) : 0
      bar.style.transform = `scaleX(${progress.toFixed(4)})`
    }
    const measure = () => {
      max = document.documentElement.scrollHeight - window.innerHeight
      update()
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    // 图片/留言等懒加载会改变页面总高度，用 ResizeObserver 同步更新进度上限
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(document.documentElement)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      observer?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
    }
  }, [])

  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>('[data-reveal]')
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' })
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const shell = shellRef.current
    if (!shell || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        shell.style.setProperty('--mx', `${(event.clientX / window.innerWidth - 0.5) * 2}`)
        shell.style.setProperty('--my', `${(event.clientY / window.innerHeight - 0.5) * 2}`)
        shell.style.setProperty('--gx', `${event.clientX}px`)
        shell.style.setProperty('--gy', `${event.clientY}px`)
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  useEffect(() => {
    const container = whisperRef.current
    const main = mainRef.current
    if (!container || !main || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timeoutIds = new Set<ReturnType<typeof setTimeout>>()
    const cleanups = new Set<() => void>()

    const spawn = () => {
      if (container.querySelectorAll('.whisper-ambient').length >= 7) return
      const containerRect = container.getBoundingClientRect()
      const mainRect = main.getBoundingClientRect()
      const toBox = (rect: DOMRect, pad: number) => ({
        l: ((rect.left - containerRect.left - pad) / containerRect.width) * 100,
        r: ((rect.right - containerRect.left + pad) / containerRect.width) * 100,
        t: ((rect.top - containerRect.top - pad) / containerRect.height) * 100,
        b: ((rect.bottom - containerRect.top + pad) / containerRect.height) * 100,
      })
      const mainBox = toBox(mainRect, 42)
      const existing = Array.from(container.querySelectorAll<HTMLElement>('.whisper-ambient')).map((el) => toBox(el.getBoundingClientRect(), 8))
      const overlaps = (a: { l: number; r: number; t: number; b: number }, l: number, t: number, r: number, b: number) => a.l < r && a.r > l && a.t < b && a.b > t
      const width = 24
      const height = 9
      let x = 3
      let y = 5
      for (let attempt = 0; attempt < 50; attempt += 1) {
        x = 2 + Math.random() * (96 - width)
        y = 4 + Math.random() * (92 - height)
        if (!overlaps(mainBox, x, y, x + width, y + height) && !existing.some((box) => overlaps(box, x, y, x + width, y + height))) break
      }

      const duration = 20 + Math.random() * 12
      const delay = Math.random() * 1.5
      const angle = Math.random() * Math.PI * 2
      const drift = 18 + Math.random() * 24
      const element = document.createElement('span')
      element.className = 'whisper-ambient'
      element.textContent = quotePool(mainQuoteRef.current)
      element.style.setProperty('--w-top', `${y}%`)
      element.style.setProperty('--w-left', `${x}%`)
      element.style.setProperty('--w-dur', `${duration}s`)
      element.style.setProperty('--w-delay', `${delay}s`)
      element.style.setProperty('--w-size', `${0.72 + Math.random() * 0.35}`)
      element.style.setProperty('--w-dx', `${(Math.cos(angle) * drift).toFixed(1)}px`)
      element.style.setProperty('--w-dy', `${(Math.sin(angle) * drift).toFixed(1)}px`)
      const cleanup = () => {
        element.removeEventListener('animationend', cleanup)
        element.remove()
        cleanups.delete(cleanup)
      }
      cleanups.add(cleanup)
      element.addEventListener('animationend', cleanup)
      const timeout = setTimeout(() => {
        cleanup()
        timeoutIds.delete(timeout)
      }, (duration + delay) * 1000 + 1000)
      timeoutIds.add(timeout)
      container.appendChild(element)
    }

    spawn()
    const interval = window.setInterval(spawn, 3200)
    return () => {
      window.clearInterval(interval)
      timeoutIds.forEach((id) => clearTimeout(id))
      cleanups.forEach((cleanup) => cleanup())
    }
  }, [quotePool])

  useEffect(() => {
    const canvas = petalCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let width = window.innerWidth
    let height = window.innerHeight
    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const stars = Array.from({ length: 70 }, () => ({
      x: Math.random(), y: Math.random(), size: 0.4 + Math.random() * 1.2, phase: Math.random() * Math.PI * 2,
    }))
    const petals = Array.from({ length: width < 720 ? 16 : 30 }, () => {
      const size = 5 + Math.random() * 11
      const hue = 315 + Math.random() * 45
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size)
      gradient.addColorStop(0, `hsla(${hue}, 95%, 91%, .95)`)
      gradient.addColorStop(1, `hsla(${hue}, 75%, 70%, .45)`)
      return {
        x: Math.random() * width, y: Math.random() * height - height, size,
        speedY: 0.18 + Math.random() * 0.3, rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.012, opacity: 0.25 + Math.random() * 0.45,
        swayAmp: 25 + Math.random() * 55, swayFreq: 0.002 + Math.random() * 0.004,
        swayPhase: Math.random() * Math.PI * 2, gradient,
      }
    })
    let frame = 0
    let raf = 0
    let running = true
    let previous = 0
    let meteorLife = 0
    let meteorX = 0
    let meteorY = 0

    const draw = (now: number) => {
      const delta = previous ? Math.min((now - previous) / 16.67, 2) : 1
      previous = now
      frame += delta
      ctx.clearRect(0, 0, width, height)

      stars.forEach((star) => {
        const alpha = 0.16 + (Math.sin(frame * 0.018 + star.phase) + 1) * 0.17
        ctx.beginPath()
        ctx.arc(star.x * width, star.y * height, star.size, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 225, 248, ${alpha})`
        ctx.fill()
      })

      if (meteorLife <= 0 && Math.random() < 0.0015) {
        meteorLife = 1
        meteorX = width * (0.25 + Math.random() * 0.7)
        meteorY = height * (0.05 + Math.random() * 0.25)
      }
      if (meteorLife > 0) {
        meteorLife -= 0.012 * delta
        meteorX -= 4.5 * delta
        meteorY += 2.2 * delta
        const gradient = ctx.createLinearGradient(meteorX, meteorY, meteorX + 130, meteorY - 65)
        gradient.addColorStop(0, `rgba(255, 220, 246, ${meteorLife * 0.7})`)
        gradient.addColorStop(1, 'rgba(255, 220, 246, 0)')
        ctx.beginPath()
        ctx.moveTo(meteorX, meteorY)
        ctx.lineTo(meteorX + 130, meteorY - 65)
        ctx.strokeStyle = gradient
        ctx.lineWidth = 1.2
        ctx.stroke()
      }

      petals.forEach((petal) => {
        petal.y += petal.speedY * delta
        petal.rot += petal.rotSpeed * delta
        if (petal.y > height + 20) {
          petal.y = -20
          petal.x = Math.random() * width
        }
        const x = petal.x + Math.sin(frame * petal.swayFreq + petal.swayPhase) * petal.swayAmp
        ctx.save()
        ctx.translate(x, petal.y)
        ctx.rotate(petal.rot)
        ctx.globalAlpha = petal.opacity
        ctx.beginPath()
        ctx.moveTo(0, -petal.size * 0.5)
        ctx.bezierCurveTo(petal.size * 0.5, -petal.size * 0.3, petal.size * 0.4, petal.size * 0.4, 0, petal.size * 0.5)
        ctx.bezierCurveTo(-petal.size * 0.4, petal.size * 0.4, -petal.size * 0.5, -petal.size * 0.3, 0, -petal.size * 0.5)
        ctx.fillStyle = petal.gradient
        ctx.fill()
        ctx.restore()
      })
      if (running) raf = requestAnimationFrame(draw)
    }
    const onVisibility = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(raf)
      } else if (!running) {
        running = true
        previous = 0
        raf = requestAnimationFrame(draw)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    raf = requestAnimationFrame(draw)
    return () => {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  useEffect(() => {
    const canvas = trailCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // 触屏设备没有鼠标拖尾，不再空跑每帧清屏
    if (window.matchMedia('(pointer: coarse)').matches) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let width = window.innerWidth
    let height = window.innerHeight
    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; size: number; hue: number; rotation: number }
    const particles: Particle[] = []
    let lastX = 0
    let lastY = 0
    let lastTime = 0
    let raf = 0
    let previous = 0
    const onMove = (event: PointerEvent) => {
      const now = performance.now()
      const dt = (now - lastTime) / 1000
      if (dt > 0 && lastTime > 0) {
        const vx = (event.clientX - lastX) / dt
        const vy = (event.clientY - lastY) / dt
        const speed = Math.hypot(vx, vy)
        if (speed > 70 && particles.length < 140) {
          const count = Math.min(Math.floor(speed / 180), 3) + 1
          for (let i = 0; i < count; i += 1) {
            const angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 1.8
            const velocity = 0.25 + Math.random() * 0.75
            particles.push({
              x: event.clientX + (Math.random() - 0.5) * 10, y: event.clientY + (Math.random() - 0.5) * 10,
              vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity,
              life: 1, maxLife: 0.45 + Math.random() * 0.45, size: 1.5 + Math.random() * 3,
              hue: 315 + Math.random() * 50, rotation: Math.random() * Math.PI,
            })
          }
        }
      }
      lastX = event.clientX
      lastY = event.clientY
      lastTime = now
      if (particles.length > 0) start()
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    const draw = (now: number) => {
      raf = 0
      const dt = previous ? Math.min((now - previous) / 1000, 0.04) : 0.016
      previous = now
      ctx.clearRect(0, 0, width, height)
      if (particles.length === 0) return
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const particle = particles[i]
        particle.life -= dt / particle.maxLife
        if (particle.life <= 0) {
          particles.splice(i, 1)
          continue
        }
        particle.x += particle.vx * dt * 60
        particle.y += particle.vy * dt * 60
        particle.vy += 0.018 * dt * 60
        particle.rotation += 0.025 * dt * 60
        ctx.save()
        ctx.translate(particle.x, particle.y)
        ctx.rotate(particle.rotation)
        ctx.globalAlpha = particle.life * 0.75
        ctx.fillStyle = `hsl(${particle.hue}, 90%, 82%)`
        const size = particle.size * particle.life
        ctx.beginPath()
        ctx.moveTo(0, -size * 1.5)
        ctx.lineTo(size, 0)
        ctx.lineTo(0, size * 1.5)
        ctx.lineTo(-size, 0)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      if (particles.length > 0) raf = requestAnimationFrame(draw)
    }
    const start = () => {
      if (raf) return
      previous = 0
      raf = requestAnimationFrame(draw)
    }
    const onVisibility = () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf)
        raf = 0
      } else if (particles.length > 0) {
        start()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <div ref={shellRef} className={`site-shell ${entered ? 'is-ready' : ''}`}>
      <div ref={progressRef} className="scroll-progress" />
      <div className="ambient-scene" aria-hidden>
        <div className="ambient-aurora" /><div className="ambient-grid" /><div className="ambient-noise" />
        <div className="ambient-orb ambient-orb-a" /><div className="ambient-orb ambient-orb-b" />
      </div>
      <canvas ref={petalCanvasRef} className="petal-canvas" aria-hidden />
      <canvas ref={trailCanvasRef} className="trail-canvas" aria-hidden />
      <div className="cursor-light" aria-hidden />

      <aside className="elapsed" aria-label={`我们相遇的第 ${daysSinceVisit} 天，已相伴 ${elapsed}`}>
        <p className="elapsed-days">我们相遇的第 <strong>{daysSinceVisit}</strong> 天</p>
        <div className="elapsed-row"><span className="elapsed-dot" aria-hidden /><span>已相伴 {elapsed}</span></div>
      </aside>

      <main>
        <HeroSection titleText={titleText} greeting={greeting} engrave={engrave} heroImg={heroImg} />

        <div className="quote-ribbon" aria-hidden>
          <div className="ribbon-track">
            {[0, 1, 2, 3].map((group) => <div className="ribbon-group" key={group}><span>TRUE SELF</span><i>✦</i><span>如飞花般绚丽</span><i>♡</i><span>HERRSCHER OF HUMAN</span><i>✦</i><span>无瑕之人</span><i>♡</i><span>ELYSIA FOREVER</span><i>✦</i></div>)}
          </div>
        </div>

        <ProfileSection items={profile} />
        <StorySection items={story} />

        <section className="section quote-section" id="quotes">
          <div className="quote-ghost" aria-hidden>SHE SAYS</div>
          <div className="section-heading quote-heading" data-reveal>
            <div><span className="section-index">03 / SHE SAYS</span><h2>听，飞花正在<span>轻声诉说</span></h2></div>
            <p>有些话穿过五万年，依然没有褪色。<br />停下来，让她再对你说一句。</p>
          </div>
          <div className="quote-stage" ref={whisperRef} data-reveal>
            <div className="quote-ring quote-ring-a" aria-hidden /><div className="quote-ring quote-ring-b" aria-hidden />
            <div className="quote-center">
              <span className="mini-label">A VOICE ACROSS TIME</span>
              <span className="quote-symbol" aria-hidden>“</span>
              <p className="whisper-main" ref={mainRef} key={mainQuote}>{mainQuote}</p>
              <button className="quote-next" type="button" onClick={cycleQuote}><span>换一句</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" /></svg></button>
            </div>
          </div>
        </section>

        <RelationsSection />
        <TheySaySection items={theySay} />

        <section className="finale-section" data-reveal>
          <div className="finale-halo" aria-hidden><div /><div /><img src={engrave} alt="" /></div>
          <div className="finale-content">
            <span className="section-index">THE STORY CONTINUES WITH YOU</span>
            <h2>至此，我们的故事结束了。<br /><span>从今以后，就是「你」的故事了。</span></h2>
            <p>愿你前行的道路有群星闪耀，愿你留下的足迹有百花绽放。</p>
          </div>
        </section>

        <WallSection />
      </main>

      <Footer engrave={engrave} />
      <ChatWidget />
    </div>
  )
}
