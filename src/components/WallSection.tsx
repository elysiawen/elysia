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

/** 留空昵称时使用的默认署名 */
const ANON_NAME = '拾花客'

type ViewMode = 'cards' | 'danmaku' | 'starry'

const MODES: { key: ViewMode; label: string; glyph: string }[] = [
  { key: 'cards', label: '卡片墙', glyph: '❖' },
  { key: 'danmaku', label: '弹幕', glyph: '➤' },
  { key: 'starry', label: '满天星', glyph: '✧' },
]

/** 满天星里每颗星的位置与大小（按顺序循环使用） */
const STAR_SLOTS = [
  { x: 9, y: 22, size: 17 },
  { x: 23, y: 42, size: 11 },
  { x: 16, y: 60, size: 14 },
  { x: 37, y: 26, size: 21 },
  { x: 45, y: 52, size: 12 },
  { x: 59, y: 17, size: 15 },
  { x: 64, y: 43, size: 22 },
  { x: 76, y: 58, size: 12 },
  { x: 85, y: 31, size: 18 },
  { x: 93, y: 50, size: 13 },
]

/** 星座连线（索引对应 STAR_SLOTS） */
const CONSTELLATION_EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [1, 3],
  [3, 4],
  [3, 5],
  [4, 6],
  [5, 6],
  [6, 7],
  [6, 8],
  [8, 9],
  [7, 9],
]

const DANMAKU_LANES = 6

/** 每次进入随机挑一种展示样式，并避开上一次用过的那种 */
function pickRandomMode(): ViewMode {
  const all = MODES.map((item) => item.key)
  let last: string | null = null
  try {
    last = localStorage.getItem(VIEW_KEY)
  } catch {
    // 存储不可用时纯随机
  }
  const pool = last ? all.filter((key) => key !== last) : all
  return pool[Math.floor(Math.random() * pool.length)]
}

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

function WallAvatar({ message }: { message: WallMessage }) {
  return (
    <span className="wall-avatar">
      <span className="wall-avatar-fallback" aria-hidden>
        {(message.nickname || '无').slice(0, 1)}
      </span>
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
  )
}

function MoodTag({ mood }: { mood: WallMood | null }) {
  const item = MOODS.find((entry) => entry.key === mood)
  if (!item) return null
  return (
    <span className="wall-mood" data-mood={item.key}>
      <span aria-hidden>{item.symbol}</span>
      {item.label}
    </span>
  )
}

function FlowerButton({
  count,
  flowered,
  onFlower,
  compact = false,
}: {
  count: number
  flowered: boolean
  onFlower: () => void
  compact?: boolean
}) {
  return (
    <button
      type="button"
      className={`wall-flower${flowered ? ' is-active' : ''}${compact ? ' is-compact' : ''}`}
      onClick={onFlower}
      disabled={flowered}
      aria-label={flowered ? '已经献过花了' : '献上一朵花'}
    >
      <span className="wall-flower-icon" aria-hidden>❀</span>
      <span className="wall-flower-count">{count}</span>
    </button>
  )
}

function DeleteButton({ onAsk }: { onAsk: () => void }) {
  return (
    <button type="button" className="wall-delete" onClick={onAsk}>
      删除
    </button>
  )
}

interface WallCardProps {
  message: WallMessage
  index: number
  own: boolean
  flowered: boolean
  onFlower: (id: string) => void
  onAskDelete: () => void
}

function WallCard({
  message,
  index,
  own,
  flowered,
  onFlower,
  onAskDelete,
}: WallCardProps) {
  return (
    <article
      className="wall-card"
      data-mood={message.mood ?? undefined}
      style={{ '--i': index } as CSSProperties}
    >
      <span className="wall-card-glow" aria-hidden />
      <span className="wall-card-quote" aria-hidden>“</span>

      <header className="wall-card-head">
        <WallAvatar message={message} />
        <span className="wall-card-who">
          <strong>{message.nickname}</strong>
          <time dateTime={message.createdAt}>{formatWallTime(message.createdAt)}</time>
        </span>
        <MoodTag mood={message.mood} />
      </header>

      <p className="wall-card-text">{message.content}</p>

      <footer className="wall-card-foot">
        <FlowerButton
          count={message.flowers}
          flowered={flowered}
          onFlower={() => onFlower(message.id)}
        />
        {own && <DeleteButton onAsk={onAskDelete} />}
      </footer>
    </article>
  )
}

type DeleteTarget =
  | { kind: 'wall'; id: string; nickname: string }
  | { kind: 'mine'; entry: OwnWallEntry; exists: boolean }

export default function WallSection() {
  const [mode, setMode] = useState<ViewMode>(() => pickRandomMode())
  const [messages, setMessages] = useState<WallMessage[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [shuffling, setShuffling] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [ownIds, setOwnIds] = useState<string[]>(() => getOwnWallIds())
  const [floweredIds, setFloweredIds] = useState<string[]>(() => getFloweredIds())
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [activeStar, setActiveStar] = useState<string | null>(null)
  const [showMine, setShowMine] = useState(false)
  const [mineEntries, setMineEntries] = useState<OwnWallEntry[]>([])
  const [mineMessages, setMineMessages] = useState<WallMessage[]>([])
  const [mineLoading, setMineLoading] = useState(false)
  const [mineError, setMineError] = useState('')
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
  }

  // 记下当前样式，供下次进入时避开，保证每次进来看到的不一样
  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, mode)
    } catch {
      // 存储不可用时忽略
    }
  }, [mode])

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

  const askDeleteWall = (message: WallMessage) => {
    setDeleteTarget({ kind: 'wall', id: message.id, nickname: message.nickname })
  }

  const confirmDelete = async (id: string) => {
    setDeleteTarget(null)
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

  const confirmDeleteTarget = () => {
    const target = deleteTarget
    if (!target) return
    setDeleteTarget(null)
    if (target.kind === 'wall') confirmDelete(target.id)
    else removeMine(target.entry)
  }

  useEffect(() => {
    if (!deleteTarget) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDeleteTarget(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [deleteTarget])

  useEffect(() => {
    if (!showMine) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowMine(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [showMine])

  const activeMessage = messages.find((item) => item.id === activeStar)
  const modeIndex = Math.max(0, MODES.findIndex((item) => item.key === mode))

  // 留言较少时收缩展示区，避免大片空白
  const danmakuHeight = Math.max(
    220,
    Math.min(460, 104 + Math.min(messages.length, DANMAKU_LANES) * 56)
  )
  const starryHeight = Math.max(360, Math.min(520, 200 + Math.ceil(messages.length / 3) * 86))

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

      <div className="wall-compose" data-reveal>
        <span className="wall-compose-aurora" aria-hidden />
        <div className="wall-compose-label">
          <span className="mini-label">LEAVE A NOTE</span>
          <span className="wall-compose-tip">留言会公开留在墙上，随时可以删除</span>
        </div>

        <div className="wall-compose-identity">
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
              placeholder={`昵称（留空即「${ANON_NAME}」）`}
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

        <div className="wall-compose-body">
          <span className="wall-compose-mark" aria-hidden>“</span>
          <textarea
            className="wall-textarea"
            rows={3}
            maxLength={800}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="写下你想留下的话，关于她，关于你，关于还未到来的故事……"
            aria-label="留言内容"
          />
        </div>

        <div className="wall-compose-foot">
          <span className="wall-counter">
            <span className="wall-counter-track" aria-hidden>
              <i style={{ width: `${Math.min(100, (content.length / 800) * 100)}%` }} />
            </span>
            {content.length} / 800
          </span>
          <button type="button" className="wall-submit" onClick={submit} disabled={posting}>
            <span>{posting ? '正在写下…' : '留在故事里'}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M5 12h13M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>

        {error && <p className="wall-error" role="alert">{error}</p>}
        {notice && <p className="wall-notice" role="status">{notice}</p>}
      </div>

      <div className="wall-controls" data-reveal>
        <span className="wall-total">
          <span className="wall-total-dot" aria-hidden />
          已有 <strong>{total}</strong> 段故事留在墙上
        </span>

        <div className="wall-view-toggle" role="group" aria-label="切换展示样式">
          <span
            className="wall-view-thumb"
            style={{ '--idx': modeIndex } as CSSProperties}
            aria-hidden
          />
          {MODES.map((item) => (
            <button
              key={item.key}
              type="button"
              className={mode === item.key ? 'is-active' : ''}
              onClick={() => switchMode(item.key)}
            >
              <span className="wall-view-glyph" aria-hidden>{item.glyph}</span>
              {item.label}
            </button>
          ))}
        </div>

        <div className="wall-tools">
          <button type="button" className="wall-mine-btn" onClick={openMine}>
            我的留言
            {ownIds.length > 0 && <span className="wall-mine-count">{ownIds.length}</span>}
          </button>
          <button
            type="button"
            className="wall-shuffle"
            onClick={() => loadBatch()}
            disabled={shuffling || loading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="M4 7h4l8 10h4M4 17h4l8-10h4M17 4l3 3-3 3M17 14l3 3-3 3" />
            </svg>
            {shuffling ? '翻阅中…' : '换一批'}
          </button>
        </div>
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
            <div className="wall-state">
              <span className="wall-state-orb" aria-hidden />
              <p>正在翻阅大家的留言…</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="wall-state">
              <span className="wall-state-orb is-idle" aria-hidden>✦</span>
              <p>还没有人留下故事，第一句就交给你了。</p>
            </div>
          ) : mode === 'cards' ? (
            messages.map((message, index) => (
              <WallCard
                key={message.id}
                index={index}
                message={message}
                own={ownIds.includes(message.id)}
                flowered={floweredIds.includes(message.id)}
                onFlower={flower}
                onAskDelete={() => askDeleteWall(message)}
              />
            ))
          ) : mode === 'danmaku' ? (
            messages.map((message, index) => {
              const lane = index % DANMAKU_LANES
              const laneMembers = messages.filter((_, i) => i % DANMAKU_LANES === lane).length
              const laneOrder = messages
                .slice(0, index)
                .filter((_, i) => i % DANMAKU_LANES === lane).length
              // 同一轨道共用速度，按轨道内序号均分相位，避免互相追尾
              const duration = 22 + lane * 1.6
              const delay = -((laneOrder / laneMembers) * duration + lane * 1.7)
              return (
                <div
                  key={message.id}
                  className="wall-danmaku"
                  data-mood={message.mood ?? undefined}
                  style={{
                    '--lane': lane,
                    '--dur': `${duration}s`,
                    '--delay': `${delay}s`,
                  } as CSSProperties}
                >
                  <WallAvatar message={message} />
                  <strong>{message.nickname}</strong>
                  <span className="wall-danmaku-text">{message.content}</span>
                  <FlowerButton
                    count={message.flowers}
                    flowered={floweredIds.includes(message.id)}
                    onFlower={() => flower(message.id)}
                    compact
                  />
                  {ownIds.includes(message.id) && (
                    <button
                      type="button"
                      className="wall-danmaku-delete"
                      onClick={() => askDeleteWall(message)}
                      aria-label="删除我的留言"
                    >
                      ✕
                    </button>
                  )}
                </div>
              )
            })
          ) : (
            <div
              className={`wall-starry${activeStar ? ' is-focused' : ''}`}
              onClick={(event) => {
                if (event.target === event.currentTarget) setActiveStar(null)
              }}
            >
              <span className="wall-starry-nebula" aria-hidden />
              <span className="wall-starry-dust" aria-hidden />
              <span className="wall-starry-hint" aria-hidden>轻点星光 · 读一段故事</span>

              <svg
                className="wall-constellation"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden
              >
                {CONSTELLATION_EDGES.map(([from, to]) => {
                  const a = STAR_SLOTS[from % STAR_SLOTS.length]
                  const b = STAR_SLOTS[to % STAR_SLOTS.length]
                  return (
                    <line
                      key={`${from}-${to}`}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      vectorEffect="non-scaling-stroke"
                    />
                  )
                })}
              </svg>

              {messages.map((message, index) => {
                const slot = STAR_SLOTS[index % STAR_SLOTS.length]
                const isActive = activeStar === message.id
                return (
                  <button
                    key={message.id}
                    type="button"
                    className={`wall-star${isActive ? ' is-active' : ''}`}
                    data-mood={message.mood ?? undefined}
                    style={{
                      '--sx': `${slot.x}%`,
                      '--sy': `${slot.y}%`,
                      '--ssize': `${slot.size}px`,
                      '--twinkle': `${-(index * 0.8)}s`,
                    } as CSSProperties}
                    onClick={() => setActiveStar(isActive ? null : message.id)}
                    aria-label={`查看 ${message.nickname} 的留言`}
                    aria-pressed={isActive}
                  >
                    <span className="wall-star-core" aria-hidden />
                    <span className="wall-star-label">{message.nickname}</span>
                  </button>
                )
              })}

              {activeMessage && (
                <div
                  key={activeMessage.id}
                  className="wall-star-card"
                  data-mood={activeMessage.mood ?? undefined}
                >
                  <button
                    type="button"
                    className="wall-star-close"
                    onClick={() => setActiveStar(null)}
                    aria-label="收起"
                  >
                    ✕
                  </button>
                  <div className="wall-star-card-body">
                    <header className="wall-card-head">
                      <WallAvatar message={activeMessage} />
                      <span className="wall-card-who">
                        <strong>{activeMessage.nickname}</strong>
                        <time dateTime={activeMessage.createdAt}>
                          {formatWallTime(activeMessage.createdAt)}
                        </time>
                      </span>
                      <MoodTag mood={activeMessage.mood} />
                    </header>
                    <p className="wall-card-text">{activeMessage.content}</p>
                    <footer className="wall-card-foot">
                      <FlowerButton
                        count={activeMessage.flowers}
                        flowered={floweredIds.includes(activeMessage.id)}
                        onFlower={() => flower(activeMessage.id)}
                      />
                      {ownIds.includes(activeMessage.id) && (
                        <DeleteButton onAsk={() => askDeleteWall(activeMessage)} />
                      )}
                    </footer>
                  </div>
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
            <span className="wall-mine-aurora" aria-hidden />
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
                  return (
                    <article key={entry.id} className="wall-mine-item">
                      <div className="wall-mine-meta">
                        <span className="wall-mine-name">{message?.nickname || '我的留言'}</span>
                        {message && <MoodTag mood={message.mood} />}
                        {message && (
                          <time dateTime={message.createdAt}>{formatWallTime(message.createdAt)}</time>
                        )}
                      </div>
                      <p className="wall-mine-text">
                        {message ? message.content : '这条留言已不存在或已被删除。'}
                      </p>
                      <div className="wall-mine-actions">
                        <button
                          type="button"
                          className="wall-delete"
                          onClick={() =>
                            setDeleteTarget({ kind: 'mine', entry, exists: Boolean(message) })
                          }
                        >
                          {message ? '删除' : '移除记录'}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {deleteTarget && (
        <div className="wall-mine-overlay" onClick={() => setDeleteTarget(null)}>
          <div
            className="wall-confirm"
            role="dialog"
            aria-modal="true"
            aria-label="确认删除"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="wall-confirm-mark" aria-hidden>✦</span>
            <h3>
              {deleteTarget.kind === 'mine' && !deleteTarget.exists ? '移除记录' : '删除留言'}
            </h3>
            <p>
              {deleteTarget.kind === 'mine' && !deleteTarget.exists
                ? '这条留言已经不存在了，确认从本机记录中移除吗？'
                : deleteTarget.kind === 'wall'
                  ? `删除后无法恢复，确定要删除「${deleteTarget.nickname}」的这条留言吗？`
                  : '删除后无法恢复，确定要删除这条留言吗？'}
            </p>
            <div className="wall-confirm-actions">
              <button
                type="button"
                className="wall-confirm-cancel"
                onClick={() => setDeleteTarget(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="wall-confirm-ok"
                onClick={confirmDeleteTarget}
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
