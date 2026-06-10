const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
const OPEN_METEO_GEO = 'https://geocoding-api.open-meteo.com/v1/search'
const GEOCODE_TIMEOUT_MS = 15000

export async function fetchWithTimeout(url, options = {}, timeoutMs = GEOCODE_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(url, { ...options, signal: controller.signal })
    return res
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Address lookup timed out. Check your internet and try again.')
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

/** Open-Meteo — works in browser (no CORS issues). */
async function geocodeOpenMeteo(query) {
  const params = new URLSearchParams({
    name: query,
    count: '1',
    language: 'en',
    format: 'json',
  })

  const res = await fetchWithTimeout(`${OPEN_METEO_GEO}?${params}`)
  if (!res.ok) return null

  const data = await res.json()
  const hit = data?.results?.[0]
  if (!hit) return null

  const parts = [hit.name, hit.admin1, hit.country].filter(Boolean)

  return {
    latitude: hit.latitude,
    longitude: hit.longitude,
    displayName: parts.join(', '),
  }
}

/** Nominatim fallback (may be slow; dev proxy via /api/nominatim). */
async function geocodeNominatim(query) {
  const params = new URLSearchParams({
    q: query,
    format: 'json',
    limit: '1',
  })

  const base =
    typeof import.meta !== 'undefined' && import.meta.env?.DEV
      ? '/api/nominatim'
      : NOMINATIM_BASE

  const res = await fetchWithTimeout(`${base}/search?${params}`, {
    headers: { Accept: 'application/json' },
  })

  if (!res.ok) return null

  const data = await res.json()
  const hit = data?.[0]
  if (!hit) return null

  return {
    latitude: parseFloat(hit.lat),
    longitude: parseFloat(hit.lon),
    displayName: hit.display_name,
  }
}

/** Search address / place name → { lat, lng, displayName } */
export async function geocodeAddress(query) {
  const q = query?.trim()
  if (!q) return null

  let lastError = null

  try {
    const result = await geocodeOpenMeteo(q)
    if (result) return result
  } catch (err) {
    lastError = err
  }

  try {
    const result = await geocodeNominatim(q)
    if (result) return result
  } catch (err) {
    lastError = err
  }

  if (lastError) throw lastError
  return null
}

/** Reverse geocode coordinates → short label */
export async function reverseGeocode(latitude, longitude) {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: 'json',
  })

  const base =
    typeof import.meta !== 'undefined' && import.meta.env?.DEV
      ? '/api/nominatim'
      : NOMINATIM_BASE

  try {
    const res = await fetchWithTimeout(`${base}/reverse?${params}`, {
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) return null

    const data = await res.json()
    return data?.display_name || null
  } catch {
    return null
  }
}

export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported in this browser'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
    )
  })
}

export function mapsLink(latitude, longitude) {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}

export function formatTravelMinutes(minutes) {
  if (minutes == null) return '—'
  if (minutes < 60) return `~${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `~${h}h ${m}m` : `~${h}h`
}
