interface StoryItem { title: string; text: string }
export default function StorySection({ items }: { items: readonly StoryItem[] }) {
  return <section className="story-section anim-in" id="story"><div className="section-label">Story</div><h2 className="section-title">故事</h2><div className="story-list">{items.map((item, i) => <article key={item.title} className="story-card" style={{ animationDelay: `${i * 0.1}s` }}><span className="story-num">{String(i + 1).padStart(2, '0')}</span><div><h3>{item.title}</h3><p>{item.text}</p></div></article>)}</div></section>
}
