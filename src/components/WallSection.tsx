import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import './WallSection.css'
import {
  addOwnWallRecord,
  deleteOwnWallMessage,
  fetchOwnWallMessages,
  fetchWallMessages,
  getFloweredIds,
  getOwnWallIds,
  getOwnWallRecords,
  getOwnWallToken,
  getWallClientId,
  markFlowered,
  postWallMessage,
  removeOwnWallRecord,
  sendWallFlower,
  type OwnWallEntry,
  type WallMessage,
  type WallMood,
} from '../lib/wall'

const MOODS: { key: WallMood; label: string; symbol: string }[] = [
  { key: 'wish', label: '祝愿', symbol: '✦' },
  { key: 'memory', label: '回忆', symbol: '❀' },
  { key: 'confess', label: '告白', symbol: '♡' },
  { key: 'promise', label: '约定', symbol: '✧' },
  { key: 'flower', label: '花语', symbol: '❁' },
]

const VIEW_KEY = 'elysia-wall-view'
const BATCH_SIZE = 10
const MAX_SEEN = 60

type ViewMode = 'cards' | 'danmaku' | 'starry'

/** 满天星里每颗星的位置与大小（按顺序循环使用） */
const STAR_SLOTS = [
  { x: 9, y: 18, size: 18 },
  { x: 24, y: 9, size: 12 },
  { x: 42, y: 22, size: 22 },
  { x: 61, y: 10, size: 14 },
  { x: 80, y: 20, size: 19 },
  { x: 91, y: 38, size: 12 },
  { x: 13, y: 44, size: 14 },
  { x: 33, y: 37, size: 20 },
  { x: 55, y: 47, size: 13 },
  { x: 74, y: 40, size: 16 },
]

const DANMAKU_LANES = 6

function formatWallTime(iso: string) {
  const date = new Date(iso)
  const diff = Date.now() - date.getTime()
  if (!Number.isFinite(diff)) return ''
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

/** 按当前头像来源解析出可用的头像地址 */
function resolveAvatarUrl(input: string, mode: 'url' | 'qq'): string {
  const value = input.trim()
  if (!value) return ''
  if (mode === 'qq') {
    return /^\d{5,12}$/.test(value) ? `https://q1.qlogo.cn/g?b=qq&nk=${value}&s=640` : ''
  }
  return /^https?:\/\//i.test(value) ? value : ''
}

interface WallCardProps {
  message: WallMessage
  own: boolean
  flowered: boolean
  pendingDelete: boolean
  onFlower: (id: string) => void
  onAskDelete: (id: string | null) => void
  onConfirmDelete: (id: string) => void
}

function WallCard({
  message,
  own,
  flowered,
  pendingDelete,
  onFlower,
  onAskDelete,
  onConfirmDelete,
}: WallCardProps) {
  const mood = MOODS.find((item) => item.key === message.mood)

  return (
    <article className="wall-card" data-mood={message.mood ?? undefined}>
      <header className="wall-card-head">
        <span className="wall-avatar">
          <span className="wall-avatar-fallback" aria-hidden>{message.nickname.slice(0, 1)}</span>
          {message.avatarUrl && (
            <img
              src={message.avatarUrl}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />
          )}
        </span>
        <span className="wall-card-who">
          <strong>{message.nickname}</strong>
          <time dateTime={message.createdAt}>{formatWallTime(message.createdAt)}</time>
        </span>
        {mood && (
          <span className="wall-mood" data-mood={mood.key}>
            <span aria-hidden>{mood.symbol}</span> {mood.label}
          </span>
        )}
      </header>

      <p className="wall-card-text">{message.content}</p>

      <footer className="wall-card-foot">
        <button
          type="button"
          className={`wall-flower${flowered ? ' is-active' : ''}`}
          onClick={() => onFlower(message.id)}
          disabled={flowered}
          aria-label={flowered ? '已经献过花了' : '献上一朵花'}
        >
          <span aria-hidden>❀</span>
          <span>{message.flowers}</span>
        </button>

        {own && (
          pendingDelete ? (
            <span className="wall-delete-confirm">
              <button type="button" onClick={() => onConfirmDelete(message.id)}>确认删除</button>
              <button type="button" onClick={() => onAskDelete(null)}>取消</button>
            </span>
          ) : (
            <button type="button" className="wall-delete" onClick={() => onAskDelete(message.id)}>
              删除
            </button>
          )
        )}
      </footer>
    </article>
  )
}

export default function WallSection() {
  const [mode, setMode] = useState<ViewMode>(() => {
    try {
      const stored = localStorage.getItem(VIEW_KEY)
      if (stored === 'stars') return 'starry'
      return stored === 'danmaku' || stored === 'starry' ? stored : 'cards'
    } catch {
      return 'cards'
    }
  })
  const [messages, setMessages] = useState<WallMessage[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [shuffling, setShuffling] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [ownIds, setOwnIds] = useState<string[]>(() => getOwnWallIds())
  const [floweredIds, setFloweredIds] = useState<string[]>(() => getFloweredIds())
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [activeStar, setActiveStar] = useState<string | null>(null)
  const [showMine, setShowMine] = useState(false)
  const [mineEntries, setMineEntries] = useState<OwnWallEntry[]>([])
  const [mineMessages, setMineMessages] = useState<WallMessage[]>([])
  const [mineLoading, setMineLoading] = useState(false)
  const [mineError, setMineError] = useState('')
  const [minePendingDelete, setMinePendingDelete] = useState<string | null>(null)
  const [nickname, setNickname] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [avatarPreview, setAvatarPreview] = useState('')
  const [avatarMode, setAvatarMode] = useState<'url' | 'qq'>('url')
  const [mood, setMood] = useState<WallMood | null>(null)
  const [content, setContent] = useState('')
  const [posting, setPosting] = useState(false)
  const seenRef = useRef<string[]>([])
  const bootedRef = useRef(false)
  const sectionRef = useRef<HTMLElement>(null)
  const noticeTimer = useRef<number | null>(null)

  const loadBatch = useCallback(async (reset = false) => {
    setShuffling(true)
    setError('')
    try {
      const exclude = reset ? [] : seenRef.current.slice(-MAX_SEEN)
      let result = await fetchWallMessages(BATCH_SIZE, exclude)
      if (result.data.length === 0 && exclude.length > 0) {
        seenRef.current = []
        result = await fetchWallMessages(BATCH_SIZE, [])
      }
      seenRef.current = Array.from(new Set([...seenRef.current, ...result.data.map((item) => item.id)]))
      setMessages(result.data)
      setActiveStar(null)
      setTotal(result.total)
    } catch (err) {
      setError(err instanceof Error ? err.message : '留言加载失败')
    } finally {
      setLoading(false)
      setShuffling(false)
    }
  }, [])

  // 滚动到留言墙附近再加载，避免首屏就请求接口和头像
  useEffect(() => {
    const node = sectionRef.current
    if (!node || bootedRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        bootedRef.current = true
        observer.disconnect()
        loadBatch(true)
      },
      { rootMargin: '600px 0px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [loadBatch])

  useEffect(() => () => {
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
  }, [])

  const showNotice = (text: string) => {
    setNotice(text)
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 4200)
  }

  const switchMode = (next: ViewMode) => {
    setMode(next)
    setActiveStar(null)
    try {
      localStorage.setItem(VIEW_KEY, next)
    } catch {
      // 存储不可用时忽略
    }
  }

  const switchAvatarMode = (next: 'url' | 'qq') => {
    if (next === avatarMode) return
    setAvatarMode(next)
    setAvatarUrl('')
    setAvatarPreview('')
  }

  const submit = async () => {
    if (posting) return
    const text = content.trim()
    if (!text) {
      setError('先写下你的故事吧')
      return
    }
    if (text.length > 800) {
      setError('留言最多 800 字')
      return
    }
    if (nickname.trim().length > 20) {
      setError('昵称最多 20 字')
      return
    }
    const avatar = resolveAvatarUrl(avatarUrl, avatarMode)
    if (avatarUrl.trim() && !avatar) {
      setError(avatarMode === 'qq' ? 'QQ 号需要是 5–12 位数字' : '头像需要是 http(s) 链接')
      return
    }

    setPosting(true)
    setError('')
    try {
      const result = await postWallMessage({
        nickname: nickname.trim(),
        avatarUrl: avatar,
        content: text,
        mood,
        clientId: getWallClientId(),
      })
      addOwnWallRecord(result.message.id, result.deleteToken)
      setOwnIds(getOwnWallIds())
      setMessages((prev) => [result.message, ...prev.filter((item) => item.id !== result.message.id)])
      setTotal((prev) => prev + 1)
      seenRef.current = Array.from(new Set([...seenRef.current, result.message.id]))
      setContent('')
      setMood(null)
      showNotice('你的故事已经留在墙上了')
    } catch (err) {
      setError(err instanceof Error ? err.message : '留言发布失败')
    } finally {
      setPosting(false)
    }
  }

  const flower = async (id: string) => {
    if (floweredIds.includes(id)) return
    const previous = messages.find((item) => item.id === id)?.flowers ?? 0

    setFloweredIds((prev) => [...prev, id])
    setMessages((prev) => prev.map((item) => (
      item.id === id ? { ...item, flowers: item.flowers + 1 } : item
    )))

    try {
      const count = await sendWallFlower(id, getWallClientId())
      markFlowered(id)
      setMessages((prev) => prev.map((item) => (item.id === id ? { ...item, flowers: count } : item)))
    } catch {
      setFloweredIds((prev) => prev.filter((value) => value !== id))
      setMessages((prev) => prev.map((item) => (item.id === id ? { ...item, flowers: previous } : item)))
    }
  }

  const confirmDelete = async (id: string) => {
    setPendingDelete(null)
    const token = getOwnWallToken(id)
    if (!token) {
      setError('找不到这条留言的删除凭据')
      return
    }
    try {
      const removed = await deleteOwnWallMessage(id, token)
      removeOwnWallRecord(id)
      setOwnIds(getOwnWallIds())
      setMineEntries(getOwnWallRecords())
      setMessages((prev) => prev.filter((item) => item.id !== id))
      if (removed) setTotal((prev) => Math.max(0, prev - 1))
      showNotice(removed ? '留言已删除' : '这条留言已不存在，已从本地记录移除')
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败')
    }
  }

  const openMine = async () => {
    const records = getOwnWallRecords()
    setMineEntries(records)
    setMineMessages([])
    setMineError('')
    setMinePendingDelete(null)
    setShowMine(true)
    if (records.length === 0) return

    setMineLoading(true)
    try {
      const data = await fetchOwnWallMessages(records.map((record) => record.id))
      setMineMessages(data)
    } catch (err) {
      setMineError(err instanceof Error ? err.message : '留言加载失败')
    } finally {
      setMineLoading(false)
    }
  }

  const removeMine = async (entry: OwnWallEntry) => {
    setMinePendingDelete(null)
    try {
      const removed = await deleteOwnWallMessage(entry.id, entry.deleteToken)
      removeOwnWallRecord(entry.id)
      setMineEntries(getOwnWallRecords())
      setMineMessages((prev) => prev.filter((item) => item.id !== entry.id))
      setOwnIds(getOwnWallIds())
      setMessages((prev) => prev.filter((item) => item.id !== entry.id))
      if (removed) setTotal((prev) => Math.max(0, prev - 1))
      showNotice(removed ? '留言已删除' : '这条留言已不存在，已从本地记录移除')
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败')
    }
  }

  useEffect(() => {
    if (!showMine) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowMine(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [showMine])

  const activeMessage = messages.find((item) => item.id === activeStar)
  const activeMood = activeMessage ? MOODS.find((item) => item.key === activeMessage.mood) : undefined

  // 留言较少时收缩展示区，避免大片空白
  const danmakuHeight = Math.max(
    200,
    Math.min(420, 90 + Math.min(messages.length, DANMAKU_LANES) * 54)
  )
  const starryHeight = Math.max(320, Math.min(470, 160 + Math.ceil(messages.length / 3) * 90))

  return (
    <section ref={sectionRef} className="section wall-section" id="wall">
      <div className="wall-ghost" aria-hidden>YOUR STORY</div>

      <div className="section-heading wall-heading" data-reveal>
        <div>
          <span className="section-index">06 / YOUR STORY</span>
          <h2>从今以后，把<span>你的故事</span>留在这里</h2>
        </div>
        <p>故事结束了，而你没有。<br />写下一句话，让她也听见。</p>
      </div>

      <div className="wall-compose glass-panel" data-reveal>
        <div className="wall-compose-row">
          <span className="wall-compose-avatar" aria-hidden>
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setAvatarPreview('')}
              />
            ) : (
              (nickname.trim() || '你').slice(0, 1)
            )}
          </span>
          <div className="wall-compose-fields">
            <input
              className="wall-input"
              type="text"
              maxLength={20}
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="昵称（留空即「无名旅人」）"
              aria-label="昵称"
            />
            <div className="wall-avatar-field">
              <div className="wall-avatar-switch" role="group" aria-label="头像来源">
                <button
                  type="button"
                  className={avatarMode === 'url' ? 'is-active' : ''}
                  onClick={() => switchAvatarMode('url')}
                >
                  外链
                </button>
                <button
                  type="button"
                  className={avatarMode === 'qq' ? 'is-active' : ''}
                  onClick={() => switchAvatarMode('qq')}
                >
                  QQ
                </button>
              </div>
              <input
                className="wall-input"
                type={avatarMode === 'qq' ? 'text' : 'url'}
                inputMode={avatarMode === 'qq' ? 'numeric' : 'url'}
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                onBlur={() => setAvatarPreview(resolveAvatarUrl(avatarUrl, avatarMode))}
                placeholder={avatarMode === 'qq' ? '输入 QQ 号自动获取头像' : '头像链接（可选）'}
                aria-label={avatarMode === 'qq' ? 'QQ 号' : '头像图片链接'}
              />
            </div>
          </div>
        </div>

        <div className="wall-moods" role="group" aria-label="心情标签">
          {MOODS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`wall-mood-chip${mood === item.key ? ' is-active' : ''}`}
              data-mood={item.key}
              onClick={() => setMood((prev) => (prev === item.key ? null : item.key))}
            >
              <span aria-hidden>{item.symbol}</span>{item.label}
            </button>
          ))}
        </div>

        <textarea
          className="wall-textarea"
          rows={3}
          maxLength={800}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="写下你想留下的话，关于她，关于你，关于还未到来的故事……"
          aria-label="留言内容"
        />

        <div className="wall-compose-foot">
          <span className="wall-counter">{content.length} / 800</span>
          <button type="button" className="wall-submit" onClick={submit} disabled={posting}>
            {posting ? '正在写下…' : '留在墙上'}
          </button>
        </div>

        {error && <p className="wall-error" role="alert">{error}</p>}
        {notice && <p className="wall-notice" role="status">{notice}</p>}
      </div>

      <div className="wall-controls" data-reveal>
        <span className="wall-total">已有 <strong>{total}</strong> 段故事留在墙上</span>
        <div className="wall-view-toggle" role="group" aria-label="切换展示样式">
          {([
            ['cards', '卡片墙'],
            ['danmaku', '弹幕'],
            ['starry', '满天星'],
          ] as [ViewMode, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={mode === value ? 'is-active' : ''}
              onClick={() => switchMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="wall-mine-btn" onClick={openMine}>
          我的留言
          {ownIds.length > 0 && <span>{ownIds.length}</span>}
        </button>
        <button
          type="button"
          className="wall-shuffle"
          onClick={() => loadBatch()}
          disabled={shuffling || loading}
        >
          {shuffling ? '翻阅中…' : '换一批'}
        </button>
      </div>

      <div className="wall-stage-wrap" data-reveal>
        <div
          className={`wall-stage is-${mode}`}
          style={{
            '--danmaku-height': `${danmakuHeight}px`,
            '--starry-height': `${starryHeight}px`,
          } as CSSProperties}
        >
          {loading ? (
            <div className="wall-state">正在翻阅大家的留言…</div>
          ) : messages.length === 0 ? (
            <div className="wall-state">还没有人留下故事，第一句就交给你了。</div>
          ) : mode === 'cards' ? (
            messages.map((message) => (
              <WallCard
                key={message.id}
                message={message}
                own={ownIds.includes(message.id)}
                flowered={floweredIds.includes(message.id)}
                pendingDelete={pendingDelete === message.id}
                onFlower={flower}
                onAskDelete={setPendingDelete}
                onConfirmDelete={confirmDelete}
              />
            ))
          ) : mode === 'danmaku' ? (
            messages.map((message, index) => {
              const duration = 18 + (index % 5) * 2.4
              const offset = ((index * 0.618 + 0.18) % 1) * duration
              return (
                <div
                  key={message.id}
                  className="wall-danmaku"
                  style={{
                    '--lane': index % DANMAKU_LANES,
                    '--dur': `${duration}s`,
                    '--delay': `${-offset}s`,
                  } as CSSProperties}
                >
                  <span className="wall-danmaku-avatar" aria-hidden>{message.nickname.slice(0, 1)}</span>
                  <strong>{message.nickname}</strong>
                  <span className="wall-danmaku-text">{message.content}</span>
                  <button
                    type="button"
                    className={`wall-danmaku-flower${floweredIds.includes(message.id) ? ' is-active' : ''}`}
                    onClick={() => flower(message.id)}
                    disabled={floweredIds.includes(message.id)}
                    aria-label={floweredIds.includes(message.id) ? '已经献过花了' : '献上一朵花'}
                  >
                    <span aria-hidden>❀</span>{message.flowers}
                  </button>
                  {ownIds.includes(message.id) && (
                    pendingDelete === message.id ? (
                      <button
                        type="button"
                        className="wall-danmaku-delete is-confirm"
                        onClick={() => confirmDelete(message.id)}
                      >
                        确认删除
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="wall-danmaku-delete"
                        onClick={() => setPendingDelete(message.id)}
                        aria-label="删除我的留言"
                      >
                        ✕
                      </button>
                    )
                  )}
                </div>
              )
            })
          ) : (
            <div
              className="wall-starry"
              onClick={(event) => {
                if (event.target === event.currentTarget) setActiveStar(null)
              }}
            >
              {messages.map((message, index) => {
                const slot = STAR_SLOTS[index % STAR_SLOTS.length]
                const isActive = activeStar === message.id
                return (
                  <button
                    key={message.id}
                    type="button"
                    className={`wall-star${isActive ? ' is-active' : ''}`}
                    style={{
                      '--sx': `${slot.x}%`,
                      '--sy': `${slot.y}%`,
                      '--ssize': `${slot.size}px`,
                      '--twinkle': `${-(index * 0.8)}s`,
                    } as CSSProperties}
                    onClick={() => setActiveStar(isActive ? null : message.id)}
                    aria-label={`查看 ${message.nickname} 的留言`}
                  >
                    <span className="wall-star-core" aria-hidden>✦</span>
                    <span className="wall-star-label">{message.nickname}</span>
                  </button>
                )
              })}

              {activeMessage && (
                <div className="wall-star-card glass-panel">
                  <button
                    type="button"
                    className="wall-star-close"
                    onClick={() => setActiveStar(null)}
                    aria-label="收起"
                  >
                    ✕
                  </button>
                  <header className="wall-card-head">
                    <span className="wall-avatar">
                      <span className="wall-avatar-fallback" aria-hidden>{activeMessage.nickname.slice(0, 1)}</span>
                      {activeMessage.avatarUrl && (
                        <img
                          src={activeMessage.avatarUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(event) => {
                            event.currentTarget.style.display = 'none'
                          }}
                        />
                      )}
                    </span>
                    <span className="wall-card-who">
                      <strong>{activeMessage.nickname}</strong>
                      <time dateTime={activeMessage.createdAt}>{formatWallTime(activeMessage.createdAt)}</time>
                    </span>
                    {activeMood && (
                      <span className="wall-mood" data-mood={activeMood.key}>
                        <span aria-hidden>{activeMood.symbol}</span> {activeMood.label}
                      </span>
                    )}
                  </header>
                  <p className="wall-card-text">{activeMessage.content}</p>
                  <footer className="wall-card-foot">
                    <button
                      type="button"
                      className={`wall-flower${floweredIds.includes(activeMessage.id) ? ' is-active' : ''}`}
                      onClick={() => flower(activeMessage.id)}
                      disabled={floweredIds.includes(activeMessage.id)}
                      aria-label={floweredIds.includes(activeMessage.id) ? '已经献过花了' : '献上一朵花'}
                    >
                      <span aria-hidden>❀</span>
                      <span>{activeMessage.flowers}</span>
                    </button>
                    {ownIds.includes(activeMessage.id) && (
                      pendingDelete === activeMessage.id ? (
                        <span className="wall-delete-confirm">
                          <button type="button" onClick={() => confirmDelete(activeMessage.id)}>确认删除</button>
                          <button type="button" onClick={() => setPendingDelete(null)}>取消</button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="wall-delete"
                          onClick={() => setPendingDelete(activeMessage.id)}
                        >
                          删除
                        </button>
                      )
                    )}
                  </footer>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showMine && (
        <div className="wall-mine-overlay" onClick={() => setShowMine(false)}>
          <div
            className="wall-mine-panel"
            role="dialog"
            aria-modal="true"
            aria-label="我的留言"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="wall-mine-head">
              <div>
                <span className="mini-label">MY STORIES</span>
                <h3>我的留言</h3>
              </div>
              <button
                type="button"
                className="wall-mine-close"
                onClick={() => setShowMine(false)}
                aria-label="关闭"
              >
                ✕
              </button>
            </header>

            <p className="wall-mine-hint">
              这里只列出在这台设备上发布过的留言，内容会从服务器读取。更换设备或清除浏览器数据后，将找不到自己的留言记录。
            </p>

            {mineEntries.length === 0 ? (
              <div className="wall-mine-empty">
                这台设备上还没有发布过留言。<br />发布留言后会自动记录在这里。
              </div>
            ) : mineLoading ? (
              <div className="wall-mine-empty">正在读取留言内容…</div>
            ) : mineError ? (
              <div className="wall-mine-empty">
                {mineError}<br />请稍后重试。
              </div>
            ) : (
              <div className="wall-mine-list">
                {mineEntries.map((entry) => {
                  const message = mineMessages.find((item) => item.id === entry.id)
                  const entryMood = message
                    ? MOODS.find((item) => item.key === message.mood)
                    : undefined
                  return (
                    <article key={entry.id} className="wall-mine-item">
                      <div className="wall-mine-meta">
                        <span className="wall-mine-name">{message?.nickname || '我的留言'}</span>
                        {entryMood && (
                          <span className="wall-mood" data-mood={entryMood.key}>
                            <span aria-hidden>{entryMood.symbol}</span> {entryMood.label}
                          </span>
                        )}
                        {message && (
                          <time dateTime={message.createdAt}>{formatWallTime(message.createdAt)}</time>
                        )}
                      </div>
                      <p className="wall-mine-text">
                        {message ? message.content : '这条留言已不存在或已被删除。'}
                      </p>
                      <div className="wall-mine-actions">
                        {minePendingDelete === entry.id ? (
                          <span className="wall-delete-confirm">
                            <button type="button" onClick={() => removeMine(entry)}>确认删除</button>
                            <button type="button" onClick={() => setMinePendingDelete(null)}>取消</button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="wall-delete"
                            onClick={() => setMinePendingDelete(entry.id)}
                          >
                            {message ? '删除' : '移除记录'}
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
