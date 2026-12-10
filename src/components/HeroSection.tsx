interface HeroSectionProps {
  titleText: string
  greeting: string
  engrave: string
  heroImg: string
}

export default function HeroSection({ titleText, greeting, engrave, heroImg }: HeroSectionProps) {
  return (
    <section className="hero">
      <div className="hero-inner">
        <div className="hero-text">
          <div className="hero-rank"><span className="rank-num">II</span><span className="rank-label">逐火十三英桀</span></div>
          <h1 className="title"><span className="title-cn">{titleText}</span><span className="title-en">Elysia</span></h1>
          <p className="subtitle">如飞花般绚丽的少女</p>
          <p className="greeting">{greeting}</p>
        </div>
        <div className="hero-art">
          <div className="art-ring art-ring-1" /><div className="art-ring art-ring-2" /><div className="art-glow" />
          <img className="art-engrave-back" src={engrave} alt="" aria-hidden />
          <img className="art-shadow" src={heroImg} alt="" aria-hidden />
          <img className="art-hero" src={heroImg} alt="爱莉希雅" fetchPriority="high" />
        </div>
      </div>
      <a className="scroll-hint" href="#profile"><span>Scroll</span><svg width="16" height="24" viewBox="0 0 16 24" fill="none"><rect x="1" y="1" width="14" height="22" rx="7" stroke="currentColor" strokeWidth="1.5" /><circle className="scroll-dot" cx="8" cy="8" r="2" fill="currentColor" /></svg></a>
    </section>
  )
}
