import { Badge } from '@/components/ui/badge'
import { weatherEmoji } from '@/lib/weather'
import { isOutdoorOption } from '@/lib/outdoor'

export function OptionWeatherBadge({ option, weather, loading }) {
  if (!isOutdoorOption(option)) return null

  if (loading && !weather) {
    return (
      <Badge variant="secondary" className="text-xs">
        Weather…
      </Badge>
    )
  }

  if (!weather) {
    if (!option.proposed_date) {
      return (
        <Badge variant="secondary" className="text-xs" title="Add a date for forecast">
          🌤️ Add date
        </Badge>
      )
    }
    if (option.venue_latitude == null) {
      return (
        <Badge variant="secondary" className="text-xs" title="Venue needs geocoded address">
          🌤️ No location
        </Badge>
      )
    }
    return null
  }

  const emoji = weatherEmoji(weather.badge)
  if (!emoji) {
    return (
      <Badge variant="secondary" className="text-xs" title={weather.label}>
        🌤️ —
      </Badge>
    )
  }

  const variant =
    weather.badge === 'sun'
      ? 'success'
      : weather.badge === 'rain'
        ? 'destructive'
        : 'warning'

  return (
    <Badge variant={variant} className="text-xs" title={weather.label}>
      {emoji}{' '}
      {weather.badge === 'sun'
        ? 'Clear'
        : weather.badge === 'rain'
          ? 'Rain likely'
          : 'Mixed'}
    </Badge>
  )
}
