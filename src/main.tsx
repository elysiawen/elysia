import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if (import.meta.env.PROD) {
  const umamiScript = document.createElement('script');
  umamiScript.defer = true;
  umamiScript.src = 'https://umami.elysia.cc/script.js';
  umamiScript.dataset.websiteId = '7112bf4d-0d2f-4a9c-8bba-f9522e8faf57';
  document.head.appendChild(umamiScript);

  type ClarityWindow = Window & { clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] } }
  const clarityWindow = window as ClarityWindow
  clarityWindow.clarity = clarityWindow.clarity || Object.assign(
    (...args: unknown[]) => { clarityWindow.clarity?.q?.push(args) },
    { q: [] as unknown[][] },
  )
  const clarityScript = document.createElement('script')
  clarityScript.async = true
  clarityScript.src = 'https://www.clarity.ms/tag/wtvlyscw2e'
  document.head.appendChild(clarityScript)
}

console.log(
  '%c♡ · · · · · · · · · · · · · · ♡\n' +
  '  嗨，又见面啦～\n' +
  '  你居然找到了这里，真厉害呢。\n' +
  '  看到你我会很开心的～♪\n' +
  '                    —— 爱莉希雅\n' +
  '♡ · · · · · · · · · · · · · · ♡',
  'color: #ffb8e0; font-size: 13px; line-height: 1.8;'
)
console.log(
  '%c💖 有时间的话，多来看看我，好吗？',
  'color: #d4a0ff; font-size: 12px;'
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
