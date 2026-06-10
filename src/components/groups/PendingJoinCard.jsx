import { Clock } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatRelativeTime } from '@/lib/helpers'

export function PendingJoinCard({ request }) {
  const group = request.group

  return (
    <Card className="border-amber-200 bg-amber-50/50">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-semibold text-slate-900">
              {group?.name || 'Unknown group'}
            </h3>
            {group?.description && (
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                {group.description}
              </p>
            )}
            <p className="mt-2 flex items-center gap-1 text-xs text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              Cannot enter until approved · {formatRelativeTime(request.created_at)}
            </p>
          </div>
          <Badge variant="warning">Pending</Badge>
        </div>
      </CardContent>
    </Card>
  )
}
