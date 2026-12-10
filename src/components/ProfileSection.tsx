interface ProfileItem { label: string; value: string }
export default function ProfileSection({ items }: { items: readonly ProfileItem[] }) {
  return <section className="profile-section anim-in" id="profile"><div className="section-label">Profile</div><h2 className="section-title">档案</h2><div className="profile-grid">{items.map((item) => <div key={item.label} className="profile-card"><span className="profile-label">{item.label}</span><span className="profile-value">{item.value.split('\n').map((line, i) => <span key={i}>{i > 0 && <br />}{line}</span>)}</span></div>)}</div><p className="profile-desc">凡事任凭心意而为，自由自在，与副首领的身份格格不入的少女。亦是逐火英桀的创立者，聚集并维系此十三人的核心人物。</p></section>
}
