import type { ApiFailure, ApiSuccess } from './types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
  accessToken?: string
  sessionToken?: string
}

export function apiUrl(path: string) {
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE_URL}${suffix}`
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (options.accessToken) headers.set('Authorization', `Bearer ${options.accessToken}`)
  if (options.sessionToken) headers.set('X-Session-Token', options.sessionToken)

  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  return readSuccess<T>(response)
}

export async function apiBlob(path: string, accessToken: string) {
  const response = await fetch(apiUrl(path), {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const type = response.headers.get('Content-Type') ?? ''
  if (!response.ok || type.includes('json')) {
    await readSuccess(response)
  }
  return response.blob()
}

async function readSuccess<T>(response: Response): Promise<T> {
  let payload: ApiSuccess<T> | ApiFailure
  try {
    payload = (await response.json()) as ApiSuccess<T> | ApiFailure
  } catch {
    throw new ApiError(response.status, 'REQUEST_FAILED', response.statusText || 'The API did not return JSON')
  }
  if (!response.ok || !payload.success) {
    const error = 'error' in payload ? payload.error : undefined
    throw new ApiError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? response.statusText,
    )
  }
  return payload.data
}
