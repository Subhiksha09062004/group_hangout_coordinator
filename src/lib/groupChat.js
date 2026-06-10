/** How long after sending a message the author can unsend it (15 minutes). */
export const UNSEND_WINDOW_MS = 15 * 60 * 1000

export function canUnsendMessage(message, userId, now = Date.now()) {
  if (!message || message.user_id !== userId) return false
  if (message.unsent_at) return false
  const sent = new Date(message.created_at).getTime()
  return now - sent <= UNSEND_WINDOW_MS
}

export function isMessageUnsent(message) {
  return Boolean(message?.unsent_at)
}
