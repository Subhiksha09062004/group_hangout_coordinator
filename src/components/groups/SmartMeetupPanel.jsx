import { MapPinned, Scale, ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { mapsLink } from '@/lib/geo'
import { formatTravelMinutes } from '@/lib/geo'

export function SmartMeetupPanel({
  summary,
  loading,
  options,
  fairestOptionId,
}) {
  if (loading && !summary) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-3 h-16 w-full" />
      </div>
    )
  }

  const centroid = summary?.centroid
  const fairnessOptions = (summary?.options || []).filter((o) => o.has_venue_coords)
  const ranked = [...fairnessOptions].sort((a, b) => {
    if (a.max_travel_minutes == null) return 1
    if (b.max_travel_minutes == null) return -1
    return a.max_travel_minutes - b.max_travel_minutes
  })

  const fairestTitle =
    options?.find((o) => o.id === fairestOptionId)?.title ||
    ranked[0]?.title

  if (!centroid && ranked.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        <p className="text-sm text-slate-600">
          Add venue addresses to options and save your location to see fair meetup
          suggestions and travel times.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50/60">
      <div className="flex items-center gap-2 border-b border-teal-200/80 px-4 py-3">
        <Scale className="h-5 w-5 text-teal-700" />
        <h3 className="font-semibold text-teal-900">Smart meetup</h3>
      </div>

      <div className="space-y-4 px-4 py-4">
        {centroid && (
          <div className="rounded-lg border border-teal-200/80 bg-white p-3">
            <p className="flex items-center gap-1 text-sm font-medium text-teal-900">
              <MapPinned className="h-4 w-4" />
              Geographic center ({centroid.member_count} members)
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Balanced midpoint — not biased toward one person&apos;s home.
            </p>
            <Button asChild size="sm" variant="outline" className="mt-2">
              <a
                href={mapsLink(centroid.latitude, centroid.longitude, 'Fair meetup center')}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-4 w-4" />
                Open fair center on map
              </a>
            </Button>
          </div>
        )}

        {fairestTitle && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3">
            <p className="text-sm font-medium text-green-900">Fairest option</p>
            <p className="mt-1 text-lg font-semibold text-green-800">{fairestTitle}</p>
            <p className="mt-1 text-xs text-green-700">
              Lowest maximum travel time — no single person bears most of the commute.
            </p>
          </div>
        )}

        {ranked.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">
              Options by fairness (max travel)
            </p>
            <ul className="space-y-2">
              {ranked.map((item, index) => (
                <li
                  key={item.option_id}
                  className="flex items-center justify-between rounded-md bg-white px-3 py-2 text-sm"
                >
                  <span className="font-medium text-slate-800">
                    {index + 1}. {item.title}
                  </span>
                  <Badge variant={index === 0 ? 'success' : 'secondary'}>
                    max {formatTravelMinutes(item.max_travel_minutes)}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
