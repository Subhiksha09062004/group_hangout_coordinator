import { fetchWithTimeout } from '@/lib/geo'

const FORECAST_BASE = 'https://api.open-meteo.com/v1/forecast'
const WEATHER_TIMEOUT_MS = 12000

/** WMO weather codes that imply rain/snow for outdoor plans */
const RAIN_CODES = new Set([
  51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
  95, 96, 99,
])

const CLEAR_CODES = new Set([0, 1, 2])

/**
 * @typedef {'sun' | 'rain' | 'mixed' | 'unavailable'} WeatherBadge
 */

/**
 * Daily forecast for one date at a location.
 * @returns {{ badge: WeatherBadge, label: string, precipProbability: number | null, weatherCode: number | null }}
 */
export async function fetchDayForecast(latitude, longitude, dateStr) {
  if (!latitude || !longitude || !dateStr) {
    return unavailable('Add venue location and date for forecast')
  }

  const target = new Date(dateStr + 'T12:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const maxDay = new Date(today)
  maxDay.setDate(maxDay.getDate() + 15)

  if (target < today) {
    return unavailable('Date is in the past')
  }
  if (target > maxDay) {
    return unavailable('Forecast only available ~2 weeks ahead')
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily: 'weather_code,precipitation_probability_max,precipitation_sum',
    timezone: 'auto',
    start_date: dateStr,
    end_date: dateStr,
  })

  try {
    const res = await fetchWithTimeout(
      `${FORECAST_BASE}?${params}`,
      { headers: { Accept: 'application/json' } },
      WEATHER_TIMEOUT_MS
    )

    if (!res.ok) {
      return unavailable('Forecast unavailable')
    }

    const data = await res.json()
    const code = data?.daily?.weather_code?.[0] ?? null
    const precipProb = data?.daily?.precipitation_probability_max?.[0] ?? null
    const precipSum = data?.daily?.precipitation_sum?.[0] ?? 0

    return interpretForecast(code, precipProb, precipSum)
  } catch {
    return unavailable('Could not load forecast')
  }
}

function interpretForecast(weatherCode, precipProbability, precipSum) {
  if (weatherCode == null) {
    return unavailable('No forecast data')
  }

  const precip = precipProbability ?? 0
  const likelyRain =
    precip >= 50 ||
    (precipSum != null && precipSum >= 2) ||
    RAIN_CODES.has(weatherCode)

  if (likelyRain) {
    return {
      badge: 'rain',
      label:
        precip > 0
          ? `Rain likely · ${Math.round(precip)}% chance of rain`
          : 'Rain likely',
      precipProbability: precip,
      weatherCode,
    }
  }

  if (CLEAR_CODES.has(weatherCode) && precip < 25) {
    return {
      badge: 'sun',
      label:
        precip > 0
          ? `Looks clear · ${Math.round(precip)}% rain chance`
          : 'Looks clear',
      precipProbability: precip,
      weatherCode,
    }
  }

  return {
    badge: 'mixed',
    label:
      precip > 0
        ? `Mixed · ${Math.round(precip)}% rain chance`
        : 'Mixed conditions',
    precipProbability: precip,
    weatherCode,
  }
}

function unavailable(label) {
  return {
    badge: 'unavailable',
    label,
    precipProbability: null,
    weatherCode: null,
  }
}

export function weatherEmoji(badge) {
  switch (badge) {
    case 'sun':
      return '☀️'
    case 'rain':
      return '🌧️'
    case 'mixed':
      return '⛅'
    default:
      return null
  }
}
