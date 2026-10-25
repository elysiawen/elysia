import { parseMessage } from '../lib/media'

/** 把消息正文渲染成文本 + 媒体（图片 / 语音 / 视频 / 文件下载） */
export function MessageContent({ content }: { content: string }) {
  const segments = parseMessage(content)

  return (
    <>
      {segments.map((segment, i) => {
        if (segment.type === 'text') {
          return <span key={`t-${i}`}>{segment.text}</span>
        }

        if (segment.type === 'image') {
          return (
            <img
              key={`img-${i}`}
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
              key={`audio-${i}`}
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
              key={`video-${i}`}
              className="chat-media chat-media-video"
              src={segment.url}
              controls
              preload="none"
            />
          )
        }

        return (
          <a
            key={`file-${i}`}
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
      })}
    </>
  )
}
