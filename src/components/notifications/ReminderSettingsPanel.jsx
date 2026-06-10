import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  requestBrowserNotificationPermission,
  canUseBrowserNotifications,
} from '@/lib/browserNotify'
import toast from 'react-hot-toast'

export function ReminderSettingsPanel({ preferences, onUpdate, onSync }) {
  const [saving, setSaving] = useState(false)
  const browserSupported = canUseBrowserNotifications()

  const handleBrowserToggle = async (enabled) => {
    if (enabled && browserSupported) {
      const permission = await requestBrowserNotificationPermission()
      if (permission !== 'granted') {
        toast.error('Allow notifications in your browser to enable desktop alerts.')
        return
      }
    }
    setSaving(true)
    await onUpdate({ browser_reminders: enabled })
    setSaving(false)
    onSync?.()
  }

  const handleEmailToggle = async (enabled) => {
    setSaving(true)
    await onUpdate({ email_reminders: enabled })
    setSaving(false)
    if (enabled) {
      toast(
        'Email preference saved. Automated emails need a Supabase Edge Function — in-app and browser reminders work now.',
        { icon: 'ℹ️', duration: 5000 }
      )
    }
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="font-medium text-slate-800">Reminder channels</p>

      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={preferences.browser_reminders}
          disabled={saving || !browserSupported}
          onChange={(e) => handleBrowserToggle(e.target.checked)}
        />
        <span>
          <strong>Browser notifications</strong>
          <span className="block text-xs text-slate-500">
            {browserSupported
              ? 'Desktop alerts for new reminders (24h voting / hangout).'
              : 'Not supported in this browser.'}
          </span>
        </span>
      </label>

      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={preferences.email_reminders}
          disabled={saving}
          onChange={(e) => handleEmailToggle(e.target.checked)}
        />
        <span>
          <strong>Email reminders</strong>
          <span className="block text-xs text-slate-500">
            Saves your preference; delivery requires backend email setup.
          </span>
        </span>
      </label>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        disabled={saving}
        onClick={() => onSync?.()}
      >
        Refresh reminders now
      </Button>
    </div>
  )
}
