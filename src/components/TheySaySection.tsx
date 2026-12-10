interface TheySayItem { name: string; role: string; quote: string }

export default function TheySaySection({ items }: { items: readonly TheySayItem[] }) {
  return (
    <section className="section theysay-section" id="voices">
      <div className="section-heading" data-reveal>
        <div><span className="section-index">05 / VOICES</span><h2>关于她，<span>他们这样说</span></h2></div>
        <p>在那些并肩作战的岁月里，<br />每个人都记住了她不同的样子。</p>
      </div>
      <div className="theysay-grid">
        {items.map((item, i) => (
          <article className={`theysay-card glass-panel ${i === 1 || i === 4 ? 'theysay-card-wide' : ''}`} key={item.name} data-reveal>
            <span className="theysay-mark" aria-hidden>“</span>
            <p className="theysay-quote">{item.quote}</p>
            <div className="theysay-author"><span className="author-gem" aria-hidden /><div><h3>{item.name}</h3><span>{item.role}</span></div></div>
          </article>
        ))}
      </div>
    </section>
  )
}
