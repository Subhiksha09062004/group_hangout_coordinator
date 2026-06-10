import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Check, Loader2, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { formatRelativeTime } from '@/lib/helpers'
import { ReminderSettingsPanel } from '@/components/notifications/ReminderSettingsPanel'

export function NotificationBell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const panelRef = useRef(null)

  const {
    notifications,
    unreadCount,
    loading,
    syncing,
    preferences,
    markRead,
    markAllRead,
    updatePreferences,
    syncReminders,
  } = useNotifications(user?.id)

  useEffect(() => {
    if (!open) return

    const handleClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const handleNotificationClick = async (n) => {
    if (!n.read_at) await markRead(n.id)
    setOpen(false)
    if (n.link_path) navigate(n.link_path)
  }

  return (
    <div className="relative" ref={panelRef}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="relative h-9 w-9"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(100vw-2rem,22rem)] rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-slate-900">Reminders</h2>
              {syncing && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => markAllRead()}
                >
                  <Check className="mr-1 h-3 w-3" />
                  Read all
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Reminder settings"
                onClick={() => setSettingsOpen((s) => !s)}
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {settingsOpen && (
            <div className="border-b border-slate-100 px-4 py-3">
              <ReminderSettingsPanel
                preferences={preferences}
                onUpdate={updatePreferences}
                onSync={syncReminders}
              />
            </div>
          )}

          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-center text-sm text-slate-500">Loading…</p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-500">
                No reminders yet. You&apos;ll be notified when voting closes soon or a
                hangout is within 24 hours.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                        !n.read_at ? 'bg-indigo-50/50' : ''
                      }`}
                      onClick={() => handleNotificationClick(n)}
                    >
                      <p className="text-sm font-medium text-slate-900">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                        {n.body}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {formatRelativeTime(n.created_at)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-slate-100 px-4 py-2">
            <Link
              to="/dashboard"
              className="text-xs text-indigo-600 hover:underline"
              onClick={() => setOpen(false)}
            >
              View dashboard
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
