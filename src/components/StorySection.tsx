import type { CSSProperties } from 'react'

interface StoryItem { title: string; en: string; era: string; text: string; quote: string }

export default function StorySection({ items }: { items: readonly StoryItem[] }) {
  return (
    <section className="section story-section" id="story">
      <div className="section-heading" data-reveal>
        <div><span className="section-index">02 / HER STORY</span><h2>一场跨越<span>五万年</span>的告别</h2></div>
        <p>从降临世界的那一刻，到往世乐土的最后之舞。<br />她始终在做同一件事——深爱着这个世界。</p>
      </div>

      <div className="story-timeline">
        <div className="timeline-line" aria-hidden />
        {items.map((item, i) => (
          <article className="story-chapter" key={item.title} data-reveal style={{ '--chapter-index': i } as CSSProperties}>
            <div className="chapter-marker"><span>{String(i + 1).padStart(2, '0')}</span><i /></div>
            <div className="chapter-card glass-panel">
              <div className="chapter-meta"><span>{item.era}</span><span>{item.en}</span></div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <blockquote><span>“</span>{item.quote}</blockquote>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
