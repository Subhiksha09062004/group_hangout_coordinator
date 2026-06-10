import { useState, useEffect } from 'react'
import { Clock, Bell, X } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  formatDeadline,
  fromDatetimeLocalValue,
  getSupabaseErrorMessage,
  isDeadlinePassed,
  toDatetimeLocalValue,
} from '@/lib/helpers'
import { getUnvotedMembers } from '@/lib/votingStatus'
import toast from 'react-hot-toast'

export function VotingDeadlinePanel({
  groupId,
  votingDeadline,
  members,
  voterIds,
  onUpdated,
}) {
  const [localDeadline, setLocalDeadline] = useState(
    toDatetimeLocalValue(votingDeadline)
  )
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setLocalDeadline(toDatetimeLocalValue(votingDeadline))
  }, [votingDeadline])

  const unvoted = getUnvotedMembers(members, voterIds)
  const passed = isDeadlinePassed(votingDeadline)

  const saveDeadline = async (isoValue) => {
    setSaving(true)
    const { error } = await supabase
      .from('groups')
      .update({ voting_deadline: isoValue })
      .eq('id', groupId)

    setSaving(false)

    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return
    }

    toast.success(isoValue ? 'Voting deadline saved' : 'Voting deadline cleared')
    onUpdated?.()
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!localDeadline) {
      toast.error('Pick a date and time for the deadline')
      return
    }
    const iso = fromDatetimeLocalValue(localDeadline)
    if (!iso) {
      toast.error('Invalid date or time')
      return
    }
    if (new Date(iso).getTime() <= Date.now()) {
      toast.error('Deadline must be in the future')
      return
    }
    await saveDeadline(iso)
  }

  const handleClear = async () => {
    setLocalDeadline('')
    await saveDeadline(null)
  }

  const copyReminder = async () => {
    const names = unvoted
      .map((m) => m.profile?.username || 'Member')
      .join(', ')
    const deadlineText = votingDeadline
      ? formatDeadline(votingDeadline)
      : 'soon'
    const text = `Hey ${names || 'everyone'} — please vote for your preferred hangout option by ${deadlineText}!`
    await navigator.clipboard.writeText(text)
    toast.success('Reminder message copied — paste in your group chat')
  }

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60">
      <div className="flex items-center gap-2 border-b border-indigo-200/80 px-4 py-3">
        <Clock className="h-5 w-5 text-indigo-700" />
        <h3 className="font-semibold text-indigo-900">Voting deadline</h3>
      </div>

      <div className="space-y-4 px-4 py-4">
        {votingDeadline ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={passed ? 'destructive' : 'default'}>
              Vote by {formatDeadline(votingDeadline)}
            </Badge>
            {passed && (
              <span className="text-sm text-red-600">Deadline passed</span>
            )}
          </div>
        ) : (
          <p className="text-sm text-indigo-800">
            Set when voting should close so members know when to respond.
          </p>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="voting-deadline">Vote by (date & time)</Label>
            <Input
              id="voting-deadline"
              type="datetime-local"
              value={localDeadline}
              onChange={(e) => setLocalDeadline(e.target.value)}
              min={toDatetimeLocalValue(new Date().toISOString())}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Set deadline'}
            </Button>
            {votingDeadline && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={handleClear}
              >
                <X className="h-4 w-4" />
                Clear
              </Button>
            )}
          </div>
        </form>

        {unvoted.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3">
            <p className="text-sm font-medium text-amber-900">
              {unvoted.length} member{unvoted.length !== 1 ? 's' : ''} haven&apos;t
              voted yet
            </p>
            <p className="mt-1 text-sm text-amber-800">
              {unvoted.map((m) => m.profile?.username).filter(Boolean).join(', ')}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={copyReminder}
            >
              <Bell className="h-4 w-4" />
              Copy reminder message
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
