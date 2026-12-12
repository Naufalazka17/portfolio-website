// Admin session helpers. The token lives in localStorage; every access goes through here.

const TOKEN_KEY = 'adminToken'
const USER_KEY = 'adminUsername'
const AUTH_EVENT = 'admin-auth-changed'

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function getUsername(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(USER_KEY) || ''
  } catch {
    return ''
  }
}

export function setSession(token: string, username: string) {
  window.localStorage.setItem(TOKEN_KEY, token)
  window.localStorage.setItem(USER_KEY, username)
  window.dispatchEvent(new Event(AUTH_EVENT))
}

export function clearSession() {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
    window.localStorage.removeItem(USER_KEY)
  } catch {
    /* storage unavailable: nothing to clear */
  }
  window.dispatchEvent(new Event(AUTH_EVENT))
}

/** Listen for auth state changes across the same tab (storage event only fires cross-tab). */
export function subscribeToAuth(callback: () => void): () => void {
  window.addEventListener(AUTH_EVENT, callback)
  return () => window.removeEventListener(AUTH_EVENT, callback)
}
