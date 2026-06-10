import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { detectOutdoorFromText } from '@/lib/outdoor'

export function AddOptionForm({ onSubmit, loading }) {
  const [title, setTitle] = useState('')
  const [venue, setVenue] = useState('')
  const [proposedDate, setProposedDate] = useState('')
  const [proposedTime, setProposedTime] = useState('')
  const [notes, setNotes] = useState('')
  const [isOutdoor, setIsOutdoor] = useState(false)
  const [outdoorTouched, setOutdoorTouched] = useState(false)

  useEffect(() => {
    if (outdoorTouched) return
    if (detectOutdoorFromText(title, venue, notes)) {
      setIsOutdoor(true)
    }
  }, [title, venue, notes, outdoorTouched])

  const handleSubmit = async (e) => {
    e.preventDefault()
    await onSubmit({
      title: title.trim(),
      venue: venue.trim() || null,
      proposed_date: proposedDate || null,
      proposed_time: proposedTime || null,
      notes: notes.trim() || null,
      is_outdoor:
        isOutdoor || detectOutdoorFromText(title, venue, notes),
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add hangout option</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Saturday at the park"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="venue">Venue address *</Label>
            <Input
              id="venue"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Bishan Park, Singapore"
              required
            />
            <p className="text-xs text-slate-500">
              Used for travel times, fair meetup ranking, and outdoor weather checks.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="date">Proposed date</Label>
              <Input
                id="date"
                type="date"
                value={proposedDate}
                onChange={(e) => setProposedDate(e.target.value)}
              />
              <p className="text-xs text-slate-500">
                Required for ☀️ / 🌧️ forecast on outdoor options
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="time">Proposed time</Label>
              <Input
                id="time"
                type="time"
                value={proposedTime}
                onChange={(e) => setProposedTime(e.target.value)}
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-sky-200 bg-sky-50/60 p-3">
            <input
              type="checkbox"
              checked={isOutdoor}
              onChange={(e) => {
                setOutdoorTouched(true)
                setIsOutdoor(e.target.checked)
              }}
              className="mt-1 h-4 w-4 rounded border-sky-300 text-indigo-600"
            />
            <span className="text-sm text-sky-900">
              <strong>Outdoor</strong> (park, turf, beach, etc.) — we&apos;ll show a
              weather forecast for the proposed date
            </span>
          </label>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bring snacks!"
            />
          </div>
          <Button type="submit" disabled={loading || !title.trim() || !venue.trim()}>
            {loading ? 'Adding...' : 'Add option'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
