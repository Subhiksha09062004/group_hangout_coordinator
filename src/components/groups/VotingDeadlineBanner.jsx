import { AlertCircle, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatDeadline, isDeadlinePassed } from '@/lib/helpers'

export function VotingDeadlineBanner({
  votingDeadline,
  hasVoted,
  decisionFinalised,
}) {
  if (decisionFinalised || !votingDeadline) return null

  const passed = isDeadlinePassed(votingDeadline)
  const label = formatDeadline(votingDeadline)

  if (passed) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-medium text-amber-900">Voting deadline passed</p>
          <p className="text-sm text-amber-800">
            The deadline was {label}. You can still vote until an admin finalises
            the decision.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
      <Clock className="h-5 w-5 text-indigo-600" />
      <span className="text-sm font-medium text-indigo-900">
        {hasVoted ? 'Voting closes' : 'Please vote by'}
      </span>
      <Badge variant="default">{label}</Badge>
    </div>
  )
}
