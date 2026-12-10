interface TheySayItem { name: string; quote: string }
export default function TheySaySection({ items }: { items: readonly TheySayItem[] }) {
  return <section className="theysay-section anim-in"><div className="section-label">They Say</div><h2 className="section-title">他们说</h2><div className="theysay-grid">{items.map((item) => <article key={item.name} className="theysay-card"><h3 className="theysay-name">{item.name}</h3><p className="theysay-quote">{item.quote}</p></article>)}</div></section>
}
