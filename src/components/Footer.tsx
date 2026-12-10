function LinkIcon({ kind }: { kind: 'home' | 'video' | 'music' }) {
  if (kind === 'home') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
  if (kind === 'video') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m10 9 5 3-5 3z" /></svg>
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M9 18V5l10-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" /></svg>
}

export default function Footer({ engrave }: { engrave: string }) {
  return (
    <footer className="footer">
      <div className="footer-main">
        <a className="footer-brand" href="#home"><img src={engrave} alt="" /><span><strong>ELYSIA</strong><small>EVERLASTING BEAUTY</small></span></a>
        <p>非官方角色同人纪念站 · 献给如飞花般绚丽的少女</p>
        <div className="footer-links">
          <a href="https://sakura.elysia.cc/" target="_blank" rel="noopener noreferrer"><LinkIcon kind="home" /><span>主页</span></a>
          <a href="https://space.bilibili.com/22750961" target="_blank" rel="noopener noreferrer"><LinkIcon kind="video" /><span>Bilibili</span></a>
          <a href="https://www.douyin.com/user/MS4wLjABAAAAoTAuAfXYKNUkqrWirhNF5iw-sP-7sTUqCvaBYWk8Y0s" target="_blank" rel="noopener noreferrer"><LinkIcon kind="music" /><span>抖音</span></a>
        </div>
      </div>
      <div className="footer-bottom"><span>CRAFTED WITH ♡ BY SAKURA.小文</span><span>HONKAI IMPACT 3RD · FAN PROJECT</span><a href="#home">BACK TO TOP ↑</a></div>
    </footer>
  )
}
