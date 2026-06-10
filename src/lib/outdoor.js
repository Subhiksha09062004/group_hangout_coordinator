/** Keywords that suggest an outdoor hangout (park, turf, etc.). */
const OUTDOOR_PATTERN =
  /\b(park|turf|outdoor|outdoors|beach|garden|picnic|field|pitch|stadium|court|trail|hike|hiking|camping|camp|barbecue|bbq|lake|river|soccer|football|playground|skatepark|rooftop|terrace|balcony|nature|reserve|greenway|commons|oval)\b/i

export function detectOutdoorFromText(...parts) {
  const text = parts.filter(Boolean).join(' ')
  if (!text.trim()) return false
  return OUTDOOR_PATTERN.test(text)
}

export function isOutdoorOption(option) {
  if (!option) return false
  if (option.is_outdoor === true) return true
  return detectOutdoorFromText(option.title, option.venue, option.notes)
}
