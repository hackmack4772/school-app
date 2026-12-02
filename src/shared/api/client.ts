// The one fetch wrapper: bearer token, X-Request-Id, problem+json -> ApiError, 401 -> refresh once then sign out.
import { randomUUID } from 'expo-crypto'
import type { z } from 'zod'
import { env } from '@/config/env'
import { ApiError, NetworkError, type Problem } from './errors'

const TIMEOUT_MS = 20_000 // a request that hangs longer is treated as no network (retried by the outbox)

type AuthHooks = {
  getAccessToken: () => Promise<string | null>
  refresh: () => Promise<boolean>
  onUnauthorized: () => void
}

let auth: AuthHooks = {
  getAccessToken: async () => null,
  refresh: async () => false,
  onUnauthorized: () => {},
}

// Called once by the AuthProvider so this module does not import auth (no cycle)
export function configureApiAuth(hooks: AuthHooks) {
  auth = hooks
}

export type RequestOptions<T> = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  schema?: z.ZodType<T>
}

export async function apiRequest<T = unknown>(path: string, opts: RequestOptions<T> = {}): Promise<T> {
  let res = await send(path, opts)
  if (res.status === 401 && (await auth.refresh())) res = await send(path, opts)
  if (res.status === 401) auth.onUnauthorized()
  if (!res.ok) throw new ApiError(res.status, await readProblem(res))
  const data: unknown = res.status === 204 ? undefined : await res.json()
  return opts.schema ? opts.schema.parse(data) : (data as T)
}

async function send(path: string, opts: RequestOptions<unknown>): Promise<Response> {
  const token = await auth.getAccessToken()
  const headers: Record<string, string> = {
    Accept: 'application/json, application/problem+json',
    'X-Request-Id': randomUUID(),
    ...opts.headers,
  }
  if (token) headers.Authorization = `Bearer ${token}`
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(`${env.apiUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
    })
  } catch (e) {
    throw new NetworkError(controller.signal.aborted ? 'timeout' : e instanceof Error ? e.message : 'network')
  } finally {
    clearTimeout(timer)
  }
}

async function readProblem(res: Response): Promise<Problem> {
  try {
    return (await res.json()) as Problem
  } catch {
    return { status: res.status, title: res.statusText }
  }
}
