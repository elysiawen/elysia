import { profileStats } from '../data/profile'

interface ProfileItem { label: string; en: string; value: string }

export default function ProfileSection({ items }: { items: readonly ProfileItem[] }) {
  return (
    <section className="section profile-section" id="profile">
      <div className="section-heading" data-reveal>
        <div><span className="section-index">01 / PROFILE</span><h2>不止于<span>「律者」</span></h2></div>
        <p>她喜欢有趣的人，热爱有趣的事。<br />而她心中最有趣的，始终是「人类」。</p>
      </div>

      <div className="profile-bento">
        <article className="profile-manifesto glass-panel" data-reveal>
          <span className="manifesto-number" aria-hidden>02</span>
          <div className="manifesto-content">
            <span className="mini-label">THE SECOND FLAME-CHASER</span>
            <h3>自由自在，<br />却将所有人紧密相连。</h3>
            <p>凡事任凭心意而为，与副首领的身份格格不入的少女。亦是逐火英桀的创立者，聚集并维系此十三人的核心人物。</p>
            <div className="identity-tags"><span>人之律者</span><span>始源之律者</span><span>无瑕之人</span></div>
          </div>
          <div className="manifesto-quote">“在喜欢的人上花时间，在有趣的事上花心思。”</div>
        </article>

        <div className="profile-grid">
          {items.map((item) => (
            <article className="profile-card glass-panel" key={item.label} data-reveal>
              <div className="profile-card-top"><span>{item.en}</span><i aria-hidden /></div>
              <span className="profile-label">{item.label}</span>
              <strong className="profile-value">{item.value.split('\n').map((line, i) => <span key={i}>{i > 0 && <br />}{line}</span>)}</strong>
            </article>
          ))}
        </div>
      </div>

      <div className="profile-stats" data-reveal>
        {profileStats.map((stat) => <div className="profile-stat" key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>)}
      </div>
    </section>
  )
}
