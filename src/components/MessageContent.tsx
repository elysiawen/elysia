import type { CSSProperties } from 'react'
import { parseMessage, splitBubbles, type Segment } from '../lib/media'

/** 渲染单个片段：文本 / 图片 / 语音 / 视频 / 文件下载 */
function SegmentContent({ segment }: { segment: Segment }) {
  if (segment.type === 'text') {
    return <span>{segment.text}</span>
  }

  if (segment.type === 'image') {
    return (
      <img
        className="chat-media chat-media-image"
        src={segment.url}
        alt={segment.label || '图片'}
        loading="lazy"
      />
    )
  }

  if (segment.type === 'record') {
    return (
      <audio
        className="chat-media chat-media-audio"
        src={segment.url}
        controls
        preload="none"
      />
    )
  }

  if (segment.type === 'video') {
    return (
      <video
        className="chat-media chat-media-video"
        src={segment.url}
        controls
        preload="none"
      />
    )
  }

  return (
    <a
      className="chat-media chat-media-file"
      href={segment.url}
      target="_blank"
      rel="noreferrer"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 10v6m0 0l-3-3m3 3l3-3M4 19h16" />
      </svg>
      <span>{segment.label || '文件'}</span>
    </a>
  )
}

/** 单气泡内的内容（文本 + 媒体混排） */
export function MessageContent({ content }: { content: string }) {
  const segments = parseMessage(content)

  return (
    <>
      {segments.map((segment, i) => (
        <SegmentContent key={i} segment={segment} />
      ))}
    </>
  )
}

/** 助手消息：按行拆成多个气泡，媒体独立成气泡 */
export function MessageBubbles({ content }: { content: string }) {
  const bubbles = splitBubbles(content)

  if (!bubbles.length) {
    return (
      <div className="chat-msg-bubble">
        <div className="chat-msg-typing">
          <span /><span /><span />
        </div>
      </div>
    )
  }

  return (
    <div className="chat-msg-stack">
      {bubbles.map((segment, i) => (
        <div
          key={`${segment.type}-${i}-${segment.type === 'text' ? segment.text : segment.url}`}
          className={
            segment.type === 'text'
              ? 'chat-msg-bubble chat-msg-bubble-enter'
              : 'chat-msg-bubble chat-msg-bubble-media chat-msg-bubble-enter'
          }
          style={{ '--bubble-delay': `${Math.min(i * 90, 450)}ms` } as CSSProperties}
        >
          <SegmentContent segment={segment} />
        </div>
      ))}
    </div>
  )
}
