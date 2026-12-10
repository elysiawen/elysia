interface HeroSectionProps {
  titleText: string
  greeting: string
  engrave: string
  heroImg: string
}

export default function HeroSection({ titleText, greeting, engrave, heroImg }: HeroSectionProps) {
  return (
    <section className="hero" id="home" aria-label="爱莉希雅">
      <div className="hero-ghost" aria-hidden>ELYSIA</div>
      <div className="hero-layout">
        <div className="hero-copy">
          <div className="hero-eyebrow hero-enter hero-enter-1">
            <span className="eyebrow-gem" />
            <span>HONKAI IMPACT 3RD</span>
            <span className="eyebrow-separator" />
            <span>FLAME-CHASER Ⅱ</span>
          </div>

          <h1 className="hero-title hero-enter hero-enter-2" aria-label="爱莉希雅 Elysia">
            <span className="hero-title-note">如飞花般绚丽的少女</span>
            <span className="hero-title-cn" aria-hidden>{titleText}</span>
            <span className="hero-title-en" aria-hidden>Elysia<span className="title-star">✦</span></span>
          </h1>

          <div className="hero-intro hero-enter hero-enter-3">
            <p className="hero-catchphrase">「嗨，想我了吗？」</p>
            <p className="hero-description">逐火十三英桀第二位，「真我」之铭。<br />她是最初的律者，也是深爱着每一个人的人类。</p>
          </div>

          <div className="hero-note hero-enter hero-enter-4">
            <span className="hero-note-label"><i aria-hidden /> A MESSAGE FOR YOU</span>
            <p className="hero-note-text">{greeting}</p>
          </div>
        </div>

        <div className="hero-visual hero-enter hero-enter-visual" aria-hidden={false}>
          <div className="hero-aura" aria-hidden />
          <div className="hero-orbit hero-orbit-outer" aria-hidden><i /><i /><i /></div>
          <div className="hero-orbit hero-orbit-inner" aria-hidden />
          <div className="hero-crosshair" aria-hidden><span /><span /></div>
          <img className="hero-engrave" src={engrave} alt="" aria-hidden />
          <div className="hero-character-wrap">
            <img className="hero-character hero-character-shadow" src={heroImg} alt="" aria-hidden />
            <img className="hero-character" src={heroImg} alt="爱莉希雅，逐火十三英桀第二位" fetchPriority="high" />
          </div>
          <div className="hero-floating-tag hero-tag-signet" aria-hidden><span>SIGNET</span><strong>「真我」</strong></div>
          <div className="hero-floating-tag hero-tag-origin" aria-hidden><span>ORIGIN</span><strong>Herrscher of Human</strong></div>
          <span className="crystal crystal-a" aria-hidden /><span className="crystal crystal-b" aria-hidden /><span className="crystal crystal-c" aria-hidden />
        </div>
      </div>

      <div className="hero-bottom hero-enter hero-enter-5">
        <a className="scroll-cue" href="#profile"><span>SCROLL TO BLOOM</span><i /></a>
        <span className="hero-coordinate">MEMORY ARCHIVE · CM-002</span>
      </div>
    </section>
  )
}
