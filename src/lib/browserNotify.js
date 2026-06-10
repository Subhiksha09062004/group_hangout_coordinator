/** Request permission for desktop/browser notifications. */
export async function requestBrowserNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.requestPermission()
}

export function canUseBrowserNotifications() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function showBrowserNotification({ title, body, linkPath }) {
  if (!canUseBrowserNotifications() || Notification.permission !== 'granted') {
    return
  }

  const n = new Notification(title, {
    body,
    icon: '/vite.svg',
    tag: title,
  })

  n.onclick = () => {
    window.focus()
    if (linkPath) {
      window.location.href = linkPath
    }
    n.close()
  }
}
