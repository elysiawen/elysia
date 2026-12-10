export default function RelationsSection() {
  return (
    <section className="section relations-section" id="relations">
      <div className="section-heading" data-reveal>
        <div><span className="section-index">04 / CONNECTIONS</span><h2>十三颗孤星，<span>因她相连</span></h2></div>
        <p>每一位英桀都有自己的命运。<br />而爱莉希雅，是让这些命运交汇的人。</p>
      </div>
      <div className="relations-shell glass-panel" data-reveal>
        <div className="relations-toolbar">
          <div className="window-dots" aria-hidden><i /><i /><i /></div>
          <span>ELYSIAN REALM / RELATIONSHIP ARCHIVE</span>
          <span className="relations-live"><i />INTERACTIVE</span>
        </div>
        <div className="relations-frame-wrap"><iframe className="relations-frame" src="/rolemap/index.html" title="逐火十三英桀互动关系网，可切换角色、缩放和拖拽" loading="lazy" /></div>
        <div className="relations-caption"><span>THE THIRTEEN FLAME-CHASERS</span><p>选择底部头像切换角色 · 滚轮或双指缩放 · 拖拽移动</p></div>
      </div>
    </section>
  )
}
