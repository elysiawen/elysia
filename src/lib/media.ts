import { API_BASE } from './crypto'

/**
 * webchat 消息正文里的附件占位语法：
 *   ![图片](/api/astrbot/attachment/<id>)
 *   [语音](/api/astrbot/attachment/<id>?type=record)
 *   [视频](/api/astrbot/attachment/<id>?type=video)
 *   [文件名](/api/astrbot/attachment/<id>?type=file)
 */
const MEDIA_PATTERN = /(!?)\[([^\]]*)\]\(([^)\s]+)\)/g

/** AstrBot 表情包插件的标签，插件没换成图片时会以纯文本透传 */
const MEME_TAG = /&&[^&\n]{1,24}&&/g

/** 流式输出时末尾可能只有半截标记 */
const INCOMPLETE_LINK = /!?\[[^\]]*\]\([^)]*$/
const INCOMPLETE_LABEL = /!?\[[^\]]*$/

export type MediaKind = 'image' | 'record' | 'video' | 'file'

export type Segment =
  | { type: 'text'; text: string }
  | { type: MediaKind; url: string; label: string }

/** 只处理由 webchat 代理的附件，避免正文里出现任意外链媒体 */
function isAttachment(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.origin)
    const apiOrigin = new URL(API_BASE || window.location.origin, window.location.origin).origin
    return (parsed.origin === window.location.origin || parsed.origin === apiOrigin) &&
      parsed.pathname.startsWith('/api/astrbot/attachment/')
  } catch {
    return false
  }
}

function resolveUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url
  return API_BASE.replace(/\/+$/, '') + url
}

function mediaKind(bang: string, url: string): MediaKind {
  if (bang === '!') return 'image'
  const type = new URLSearchParams(url.split('?')[1] ?? '').get('type')
  if (type === 'record' || type === 'video') return type
  return 'file'
}

function trimIncomplete(text: string): string {
  const link = INCOMPLETE_LINK.exec(text)
  if (link) return text.slice(0, link.index)

  const label = INCOMPLETE_LABEL.exec(text)
  // 只处理刚出现、还没等到 ']' 的片段，避免误伤正文里的普通方括号
  if (label && text.length - label.index < 80) return text.slice(0, label.index)

  return text
}

/** 把消息正文切成「文本 / 图片 / 语音 / 视频 / 文件」片段 */
export function parseMessage(content: string): Segment[] {
  // AstrBot 表情包插件的 &&标签&&：插件没替换成图片时以纯文本透传，这里兜底剥掉
  const text = trimIncomplete(content.replace(MEME_TAG, "").trimEnd())
  const segments: Segment[] = []
  let cursor = 0

  for (const match of text.matchAll(MEDIA_PATTERN)) {
    const index = match.index ?? 0
    const [, bang, label, url] = match
    if (!isAttachment(url)) continue

    if (index > cursor) {
      segments.push({ type: 'text', text: text.slice(cursor, index) })
    }

    segments.push({
      type: mediaKind(bang, url),
      url: resolveUrl(url),
      label: label || '',
    })
    cursor = index + match[0].length
  }

  if (cursor < text.length) {
    segments.push({ type: 'text', text: text.slice(cursor) })
  }

  return segments
}

/**
 * 把消息正文拆成多个气泡：每个非空行是一个文本气泡，
 * 图片 / 语音 / 视频 / 文件各自独立成一个气泡
 */
export function splitBubbles(content: string): Segment[] {
  const bubbles: Segment[] = []

  for (const line of content.split(/\r?\n/)) {
    for (const segment of parseMessage(line)) {
      if (segment.type === 'text') {
        const text = segment.text.trim()
        if (!text) continue
        bubbles.push({ type: 'text', text })
      } else {
        bubbles.push(segment)
      }
    }
  }

  return bubbles
}

/** 历史会话预览：把附件标记换成简短文字 */
export function plainText(content: string): string {
  return content
    .replace(MEME_TAG, '')
    .replace(MEDIA_PATTERN, (whole, bang: string, label: string) => {
      if (bang === '!') return '[图片]'
      return label ? `[${label}]` : whole
    })
    .trim()
}
