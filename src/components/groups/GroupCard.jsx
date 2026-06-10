import { Link } from 'react-router-dom'
import { Users, CheckCircle, Vote, UserPlus, Clock, UserMinus } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDeadline, isDeadlinePassed } from '@/lib/helpers'

export function GroupCard({
  group,
  memberCount,
  hasDecision,
  pendingVotes,
  pendingJoinCount = 0,
  isAdmin = false,
  unvotedCount = 0,
  hasOptions = false,
}) {
  const showVotingStats = !hasDecision && hasOptions
  const deadline = group.voting_deadline
  const deadlinePassed = deadline && isDeadlinePassed(deadline)
  return (
    <Link to={`/groups/${group.id}`}>
      <Card className="transition-shadow hover:shadow-md">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-lg font-semibold text-slate-900">
                {group.name}
              </h3>
              {group.description && (
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                  {group.description}
                </p>
              )}
            </div>
            {hasDecision && (
              <Badge variant="success" className="shrink-0">
                <CheckCircle className="mr-1 h-3 w-3" />
                Finalised
              </Badge>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-500">
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {memberCount} {memberCount === 1 ? 'member' : 'members'}
            </span>
            {pendingJoinCount > 0 && (
              <Badge variant="warning">
                <UserPlus className="mr-1 h-3 w-3" />
                {pendingJoinCount} join request{pendingJoinCount !== 1 ? 's' : ''}
              </Badge>
            )}
            {pendingVotes && showVotingStats && (
              <Badge variant="warning">
                <Vote className="mr-1 h-3 w-3" />
                Vote needed
              </Badge>
            )}
            {isAdmin && showVotingStats && unvotedCount > 0 && (
              <Badge variant="warning">
                <UserMinus className="mr-1 h-3 w-3" />
                {unvotedCount} haven&apos;t voted
              </Badge>
            )}
            {showVotingStats && deadline && (
              <Badge variant={deadlinePassed ? 'destructive' : 'secondary'}>
                <Clock className="mr-1 h-3 w-3" />
                {deadlinePassed ? 'Deadline passed' : `Vote by ${formatDeadline(deadline)}`}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
