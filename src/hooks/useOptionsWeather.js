import { useState, useEffect, useMemo } from 'react'
import { isOutdoorOption } from '@/lib/outdoor'
import { fetchDayForecast } from '@/lib/weather'

export function useOptionsWeather(options) {
  const [weatherByOptionId, setWeatherByOptionId] = useState({})
  const [loading, setLoading] = useState(false)

  const outdoorTargets = useMemo(() => {
    return (options || []).filter(
      (o) =>
        isOutdoorOption(o) &&
        o.proposed_date &&
        o.venue_latitude != null &&
        o.venue_longitude != null
    )
  }, [options])

  const targetKey = outdoorTargets
    .map((o) => `${o.id}:${o.proposed_date}:${o.venue_latitude}:${o.venue_longitude}`)
    .join('|')

  useEffect(() => {
    if (!outdoorTargets.length) {
      setWeatherByOptionId({})
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    Promise.all(
      outdoorTargets.map(async (option) => {
        const forecast = await fetchDayForecast(
          option.venue_latitude,
          option.venue_longitude,
          option.proposed_date
        )
        return [option.id, forecast]
      })
    )
      .then((pairs) => {
        if (cancelled) return
        setWeatherByOptionId(Object.fromEntries(pairs))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [targetKey])

  return { weatherByOptionId, loading }
}
