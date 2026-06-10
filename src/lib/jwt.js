const JWT_STORAGE_KEY = 'ghc_access_token'
const REFRESH_STORAGE_KEY = 'ghc_refresh_token'

/** Decode JWT payload (client-side only — not signature verification). */
export function decodeJwtPayload(token) {
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(payload)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(json)
  } catch {
    return null
  }
}

export function isJwtExpired(token, skewSeconds = 30) {
  const payload = decodeJwtPayload(token)
  if (!payload?.exp) return true
  const now = Math.floor(Date.now() / 1000)
  return payload.exp <= now + skewSeconds
}

export function getUserIdFromJwt(token) {
  return decodeJwtPayload(token)?.sub ?? null
}

export function persistTokens(accessToken, refreshToken) {
  if (accessToken) {
    sessionStorage.setItem(JWT_STORAGE_KEY, accessToken)
  } else {
    sessionStorage.removeItem(JWT_STORAGE_KEY)
  }
  if (refreshToken) {
    sessionStorage.setItem(REFRESH_STORAGE_KEY, refreshToken)
  } else {
    sessionStorage.removeItem(REFRESH_STORAGE_KEY)
  }
}

export function clearPersistedTokens() {
  sessionStorage.removeItem(JWT_STORAGE_KEY)
  sessionStorage.removeItem(REFRESH_STORAGE_KEY)
}

export function getPersistedTokens() {
  return {
    accessToken: sessionStorage.getItem(JWT_STORAGE_KEY),
    refreshToken: sessionStorage.getItem(REFRESH_STORAGE_KEY),
  }
}

/** Headers for Supabase REST/RPC calls using the user JWT. */
export function getAuthHeaders(accessToken) {
  const apikey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  return {
    apikey,
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  }
}
