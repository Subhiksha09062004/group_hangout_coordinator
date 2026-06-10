const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateInviteCode(length = 6) {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += INVITE_CHARS.charAt(Math.floor(Math.random() * INVITE_CHARS.length))
  }
  return code
}

export function formatDate(dateStr) {
  if (!dateStr) return null
  const date = new Date(dateStr + 'T00:00:00')
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatTime(timeStr) {
  if (!timeStr) return null
  const [hours, minutes] = timeStr.split(':')
  const date = new Date()
  date.setHours(parseInt(hours, 10), parseInt(minutes, 10))
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** e.g. "Fri, 6 Jun, 6:00 pm" for voting deadline display */
export function formatDeadline(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function isDeadlinePassed(isoString) {
  if (!isoString) return false
  return new Date(isoString).getTime() < Date.now()
}

/** Value for <input type="datetime-local" /> from ISO string */
export function toDatetimeLocalValue(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Parse datetime-local input to ISO string for Supabase */
export function fromDatetimeLocalValue(localValue) {
  if (!localValue) return null
  const date = new Date(localValue)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function formatRelativeTime(timestamp) {
  const date = new Date(timestamp)
  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

/** Format optional budget amount for display (stored as numeric dollars). */
export function formatBudget(amount) {
  if (amount == null || amount === '') return null
  const value = Number(amount)
  if (Number.isNaN(value)) return null
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)
}

export function getInitials(username) {
  if (!username) return '?'
  return username.slice(0, 2).toUpperCase()
}

export function getSupabaseErrorMessage(error) {
  if (!error) return 'Something went wrong'
  return error.message || error.error_description || 'Something went wrong'
}

export function getAuthErrorMessage(error) {
  const msg = getSupabaseErrorMessage(error).toLowerCase()

  if (msg.includes('email rate limit') || msg.includes('rate limit exceeded')) {
    return (
      'Too many emails sent from Supabase (signup/confirm limits). ' +
      'Wait about 1 hour, or disable email confirmation: Supabase → Authentication → Providers → Email → turn off "Confirm email". ' +
      'Then sign up again, or log in if your account already exists.'
    )
  }

  if (msg.includes('database error saving new user')) {
    return 'Profile could not be created. Run supabase/schema.sql in the Supabase SQL Editor, then try again.'
  }

  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'This email is already registered. Try logging in instead.'
  }

  if (msg.includes('invalid login credentials')) {
    return 'Wrong email or password. Try again or sign up with a new account.'
  }

  return getSupabaseErrorMessage(error)
}

export function getJoinRequestErrorMessage(error) {
  const msg = getSupabaseErrorMessage(error).toLowerCase()

  if (msg.includes('invalid invite code')) {
    return 'That invite code is not valid. Check the code and try again.'
  }

  if (msg.includes('not authenticated')) {
    return 'Please log in again, then submit your join request.'
  }

  if (msg.includes('violates foreign key') || msg.includes('profiles')) {
    return 'Your profile is missing in the database. Run supabase/schema.sql in Supabase SQL Editor, then try again.'
  }

  if (msg.includes('timed out') || msg.includes('function is missing')) {
    return getSupabaseErrorMessage(error)
  }

  if (msg.includes('only group admins')) {
    return 'Only group admins can approve or decline join requests.'
  }

  if (msg.includes('not found or already processed')) {
    return 'This join request was already handled.'
  }

  return getSupabaseErrorMessage(error)
}
