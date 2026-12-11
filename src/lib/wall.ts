import { API_BASE, resolveError, signRequest } from './crypto'

export type WallMood = 'wish' | 'memory' | 'confess' | 'promise' | 'flower'

export interface WallMessage {
  id: string
  nickname: string
  avatarUrl: string | null
  content: string
  mood: WallMood | null
  flowers: number
  createdAt: string
}

interface WallMessageInput {
  nickname: string
  avatarUrl: string
  content: string
  mood: WallMood | null
  clientId: string
}

interface OwnWallRecord {
  id: string
  deleteToken: string
}

export interface OwnWallEntry {
  id: string
  deleteToken: string
}

const CLIENT_KEY = 'elysia-wall-client'
const OWN_KEY = 'elysia-wall-own'
const FLOWER_KEY = 'elysia-wall-flowered'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 存储不可用时静默忽略
  }
}

/** 游客标识，用于献花去重 */
export function getWallClientId(): string {
  try {
    const stored = localStorage.getItem(CLIENT_KEY)
    if (stored) return stored
    const id = crypto.randomUUID()
    localStorage.setItem(CLIENT_KEY, id)
    return id
  } catch {
    return 'anonymous'
  }
}

export function getOwnWallIds(): string[] {
  return readJson<OwnWallRecord[]>(OWN_KEY, []).map((record) => record.id)
}

/** 本地只保存发布凭据，正文内容仍然从服务器读取 */
export function getOwnWallRecords(): OwnWallEntry[] {
  return readJson<OwnWallRecord[]>(OWN_KEY, []).map((record) => ({
    id: record.id,
    deleteToken: record.deleteToken,
  }))
}

export function getOwnWallToken(id: string): string | null {
  return readJson<OwnWallRecord[]>(OWN_KEY, []).find((record) => record.id === id)?.deleteToken ?? null
}

export function addOwnWallRecord(id: string, deleteToken: string) {
  const list = readJson<OwnWallRecord[]>(OWN_KEY, []).filter((record) => record.id !== id)
  list.unshift({ id, deleteToken })
  writeJson(OWN_KEY, list.slice(0, 50))
}

export function removeOwnWallRecord(id: string) {
  writeJson(
    OWN_KEY,
    readJson<OwnWallRecord[]>(OWN_KEY, []).filter((record) => record.id !== id),
  )
}

export function getFloweredIds(): string[] {
  return readJson<string[]>(FLOWER_KEY, [])
}

export function markFlowered(id: string) {
  const ids = getFloweredIds()
  if (!ids.includes(id)) writeJson(FLOWER_KEY, [...ids, id].slice(-200))
}

export async function fetchWallMessages(
  limit = 10,
  excludeIds: string[] = [],
): Promise<{ data: WallMessage[]; total: number }> {
  const params = new URLSearchParams()
  params.set('limit', String(limit))
  if (excludeIds.length > 0) params.set('exclude', excludeIds.join(','))

  const path = `/api/v1/wall/messages?${params.toString()}`
  const headers = await signRequest('GET', path)
  const res = await fetch(`${API_BASE}${path}`, { headers })
  const json = await res.json()
  if (!res.ok) throw new Error(resolveError(json.error))
  return json as { data: WallMessage[]; total: number }
}

export async function postWallMessage(
  input: WallMessageInput,
): Promise<{ message: WallMessage; deleteToken: string }> {
  const path = '/api/v1/wall/messages'
  const body = JSON.stringify(input)
  const headers = await signRequest('POST', path, body)
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body })
  const json = await res.json()
  if (!res.ok) throw new Error(resolveError(json.error))
  return { message: json.data as WallMessage, deleteToken: json.deleteToken as string }
}

/** 按本地记录的 ID 从服务器取回自己发布过的留言内容 */
export async function fetchOwnWallMessages(ids: string[]): Promise<WallMessage[]> {
  const path = '/api/v1/wall/messages/mine'
  const body = JSON.stringify({ ids })
  const headers = await signRequest('POST', path, body)
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body })
  const json = await res.json()
  if (!res.ok) throw new Error(resolveError(json.error))
  return (json.data ?? []) as WallMessage[]
}

export async function deleteOwnWallMessage(id: string, deleteToken: string): Promise<boolean> {
  const path = '/api/v1/wall/messages/delete'
  const body = JSON.stringify({ id, deleteToken })
  const headers = await signRequest('POST', path, body)
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body })
  const json = await res.json()
  // 留言可能已被后台删除，这种情况返回 false 由调用方清理本地记录
  if (res.status === 404) return false
  if (!res.ok) throw new Error(resolveError(json.error))
  return true
}

export async function sendWallFlower(messageId: string, clientId: string): Promise<number> {
  const path = '/api/v1/wall/flowers'
  const body = JSON.stringify({ messageId, clientId })
  const headers = await signRequest('POST', path, body)
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body })
  const json = await res.json()
  if (!res.ok) throw new Error(resolveError(json.error))
  return Number(json.data?.flowers ?? 0)
}
