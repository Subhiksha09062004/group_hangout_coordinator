import { Car, AlertCircle, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatTravelMinutes } from '@/lib/geo'

export function OptionTravelTimes({ travel, currentUserId, isFairest }) {
  if (!travel) return null

  if (!travel.has_venue_coords) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-100 bg-amber-50/80 px-3 py-2 text-sm text-amber-800">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        Add a venue address when creating this option to show travel times.
      </div>
    )
  }

  const members = travel.members || []

  if (members.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
        <Users className="mr-1 inline h-4 w-4" />
        No member locations yet — travel times appear when people save their
        location.
      </div>
    )
  }

  const maxMember = [...members].sort(
    (a, b) => b.travel_minutes - a.travel_minutes
  )[0]

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 px-3 py-2">
        <Car className="h-4 w-4 text-slate-600" />
        <span className="text-sm font-medium text-slate-800">Travel times</span>
        {isFairest && (
          <Badge variant="success" className="text-xs">
            Fairest for the group
          </Badge>
        )}
        {travel.max_travel_minutes != null && (
          <Badge variant="secondary" className="ml-auto text-xs">
            Max {formatTravelMinutes(travel.max_travel_minutes)} · Avg{' '}
            {formatTravelMinutes(travel.avg_travel_minutes)}
          </Badge>
        )}
      </div>
      <ul className="divide-y divide-slate-200/60 px-3 py-1">
        {members.map((m) => {
          const isLongest = m.user_id === maxMember?.user_id
          const isYou = m.user_id === currentUserId

          return (
            <li
              key={m.user_id}
              className="flex items-center justify-between py-2 text-sm"
            >
              <span className={isYou ? 'font-medium text-indigo-700' : 'text-slate-700'}>
                {m.username}
                {isYou && ' (you)'}
                {isLongest && members.length > 1 && (
                  <span className="ml-1 text-xs text-amber-600">longest trip</span>
                )}
              </span>
              <span className="font-mono text-slate-600">
                {formatTravelMinutes(m.travel_minutes)}
                <span className="ml-1 text-xs text-slate-400">
                  ({m.distance_km} km)
                </span>
              </span>
            </li>
          )
        })}
      </ul>
      {travel.members_missing_location > 0 && (
        <p className="border-t border-slate-200/60 px-3 py-2 text-xs text-slate-500">
          {travel.members_missing_location} member
          {travel.members_missing_location !== 1 ? 's' : ''} without a saved location
        </p>
      )}
    </div>
  )
}
