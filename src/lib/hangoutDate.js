/** Build local Date from hangout option date + time fields. */
export function parseHangoutDateTime(proposedDate, proposedTime) {
  if (!proposedDate) return null

  const datePart = String(proposedDate).split('T')[0]
  const [year, month, day] = datePart.split('-').map(Number)
  if (!year || !month || !day) return null

  let hours = 12
  let minutes = 0
  if (proposedTime) {
    const [h, m] = String(proposedTime).split(':')
    hours = parseInt(h, 10)
    minutes = parseInt(m, 10)
    if (Number.isNaN(hours)) hours = 12
    if (Number.isNaN(minutes)) minutes = 0
  }

  const target = new Date(year, month - 1, day, hours, minutes, 0)
  return Number.isNaN(target.getTime()) ? null : target
}

export function getCountdownParts(targetDate) {
  const diffMs = targetDate.getTime() - Date.now()

  if (diffMs <= 0) {
    const elapsedMs = Math.abs(diffMs)
    const totalSeconds = Math.floor(elapsedMs / 1000)
    return {
      past: true,
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
    }
  }

  const totalSeconds = Math.floor(diffMs / 1000)
  return {
    past: false,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  }
}

function pluralize(count, unit) {
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}

/** e.g. "Hangout in 2 days 4 hours" */
export function formatHangoutCountdown(parts) {
  if (!parts) return null

  if (!parts.past) {
    if (parts.days === 0 && parts.hours === 0 && parts.minutes === 0) {
      return 'Hangout is happening now!'
    }

    const segments = []
    if (parts.days > 0) segments.push(pluralize(parts.days, 'day'))
    if (parts.hours > 0) segments.push(pluralize(parts.hours, 'hour'))
    if (parts.days === 0 && parts.minutes > 0) {
      segments.push(pluralize(parts.minutes, 'minute'))
    }
    if (parts.days === 0 && parts.hours === 0 && parts.seconds > 0 && parts.minutes === 0) {
      segments.push(pluralize(parts.seconds, 'second'))
    }

    const display = segments.slice(0, 2).join(' ')
    return display ? `Hangout in ${display}` : 'Hangout is happening now!'
  }

  if (parts.days === 0 && parts.hours === 0 && parts.minutes < 60) {
    return 'This hangout has started'
  }

  const segments = []
  if (parts.days > 0) segments.push(pluralize(parts.days, 'day'))
  if (parts.hours > 0) segments.push(pluralize(parts.hours, 'hour'))
  if (parts.days === 0 && parts.minutes > 0) {
    segments.push(pluralize(parts.minutes, 'minute'))
  }

  const ago = segments.slice(0, 2).join(' ')
  return ago ? `Hangout was ${ago} ago` : 'This hangout has passed'
}
