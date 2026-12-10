import { useCallback, useEffect, useRef } from 'react'

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function useQuotePool(quotes: readonly string[], birthdayQuote?: string) {
  const poolRef = useRef<{ pool: string[]; idx: number } | null>(null)

  useEffect(() => {
    const pool = birthdayQuote ? [...quotes, birthdayQuote] : [...quotes]
    poolRef.current = { pool: shuffle(pool), idx: 0 }
  }, [quotes, birthdayQuote])

  return useCallback((skip?: string): string => {
    const state = poolRef.current ?? { pool: shuffle(quotes), idx: 0 }
    if (state.pool.length === 0) return ''
    const pool = state.idx >= state.pool.length ? shuffle(state.pool) : state.pool
    const index = state.idx >= state.pool.length ? 0 : state.idx
    let quote = pool[index]
    let nextIndex = index + 1
    if (quote === skip && pool.length > 1) {
      quote = pool[nextIndex % pool.length]
      nextIndex += 1
    }
    poolRef.current = { pool, idx: nextIndex }
    return quote
  }, [quotes])
}
