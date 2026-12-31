export type Session = {
  accessToken: string
  refreshToken: string
}

type TokenResponse = Session

const SESSION_KEY = 'vps.staff.session'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '')

let refreshInProgress: Promise<Session | null> | null = null

export function getStoredSession(): Session | null {
  const value = sessionStorage.getItem(SESSION_KEY)
  if (!value) return null
  try {
    const parsed: unknown = JSON.parse(value)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'accessToken' in parsed &&
      'refreshToken' in parsed &&
      typeof parsed.accessToken === 'string' &&
      typeof parsed.refreshToken === 'string'
    ) {
      return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken }
    }
  } catch {
    sessionStorage.removeItem(SESSION_KEY)
  }
  return null
}

export function storeSession(session: Session): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY)
}

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') || ''
  const body: unknown = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'message' in body
        ? body.message
        : typeof body === 'string' && body
          ? body
          : `Request failed (${response.status})`
    throw new Error(Array.isArray(message) ? message.join(', ') : String(message))
  }
  return body as T
}

async function refreshSession(): Promise<Session | null> {
  const current = getStoredSession()
  if (!current?.refreshToken) return null

  if (!refreshInProgress) {
    refreshInProgress = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    })
      .then(parseResponse<TokenResponse>)
      .then((tokens) => {
        storeSession(tokens)
        return tokens
      })
      .catch(() => {
        clearSession()
        return null
      })
      .finally(() => {
        refreshInProgress = null
      })
  }
  return refreshInProgress
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, canRefresh = true): Promise<T> {
  const session = getStoredSession()
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (session?.accessToken) headers.set('Authorization', `Bearer ${session.accessToken}`)

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
      ...init,
      headers,
    })
  } catch {
    throw new Error(`Cannot reach the API at ${API_BASE_URL}. Check that the backend is running and the API URL or Vite proxy is configured correctly.`)
  }

  const tokenEndpoint = ['/auth/login', '/auth/refresh', '/auth/logout'].includes(path)
  if (response.status === 401 && canRefresh && session?.refreshToken && !tokenEndpoint) {
    const refreshed = await refreshSession()
    if (refreshed) return apiRequest<T>(path, init, false)
    clearSession()
  }

  return parseResponse<T>(response)
}

export async function downloadFile(path: string, filename: string): Promise<void> {
  const fetchFile = async () => {
    const session = getStoredSession()
    const headers = new Headers()
    if (session?.accessToken) headers.set('Authorization', `Bearer ${session.accessToken}`)
    try {
      return await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, { headers })
    } catch {
      throw new Error(`Cannot reach the API at ${API_BASE_URL}. Check that the backend is running and the API URL or Vite proxy is configured correctly.`)
    }
  }

  let response = await fetchFile()
  if (response.status === 401 && getStoredSession()?.refreshToken) {
    const refreshed = await refreshSession()
    if (refreshed) response = await fetchFile()
    else clearSession()
  }
  if (!response.ok) {
    await parseResponse<never>(response)
    return
  }

  const objectUrl = URL.createObjectURL(await response.blob())
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

export async function login(email: string, password: string, totpCode?: string): Promise<Session> {
  return apiRequest<Session>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, ...(totpCode ? { totpCode } : {}) }),
  }, false)
}

export async function logout(): Promise<void> {
  const session = getStoredSession()
  if (!session?.refreshToken) return
  try {
    await apiRequest('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    }, false)
  } catch {
    // Clear the client session even if the backend is unreachable.
  }
}
