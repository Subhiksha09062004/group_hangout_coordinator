import { useState } from 'react'
import { UserPlus, Check, X, Clock } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getInitials,
  formatRelativeTime,
  getJoinRequestErrorMessage,
} from '@/lib/helpers'
import toast from 'react-hot-toast'

export function JoinRequestsPanel({
  requests,
  loading,
  error,
  onApprove,
  onReject,
  onMemberAdded,
}) {
  const [processingId, setProcessingId] = useState(null)

  const handleApprove = async (request) => {
    setProcessingId(request.id)
    const { error: approveError } = await onApprove(request.id)
    setProcessingId(null)

    if (approveError) {
      toast.error(getJoinRequestErrorMessage(approveError))
      return
    }

    toast.success(
      `${request.profile?.username || 'User'} approved — they can now enter the group room`
    )
    onMemberAdded?.()
  }

  const handleReject = async (request) => {
    if (!confirm(`Decline ${request.profile?.username || 'this user'}'s request to join?`)) {
      return
    }

    setProcessingId(request.id)
    const { error: rejectError } = await onReject(request.id)
    setProcessingId(null)

    if (rejectError) {
      toast.error(getJoinRequestErrorMessage(rejectError))
      return
    }

    toast.success('Join request declined')
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-3 h-16 w-full" />
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/80">
      <div className="flex items-center gap-2 border-b border-amber-200/80 px-4 py-3">
        <UserPlus className="h-5 w-5 text-amber-700" />
        <h3 className="font-semibold text-amber-900">Join requests</h3>
        <Badge variant="warning" className="ml-auto">
          {requests.length} pending
        </Badge>
      </div>

      {error && (
        <p className="border-b border-amber-200/60 px-4 py-3 text-sm text-red-600">
          Could not load requests: {error}. Run{' '}
          <code className="rounded bg-amber-100 px-1 text-xs">
            supabase/schema.sql
          </code>{' '}
          in Supabase SQL Editor.
        </p>
      )}

      {requests.length === 0 && !error ? (
        <p className="px-4 py-4 text-sm text-amber-800">
          No pending requests right now. When someone uses your invite code, they will
          appear here for approval.
        </p>
      ) : (
        <ul className="divide-y divide-amber-200/60 px-4 py-2">
          {requests.map((request) => {
            const busy = processingId === request.id

            return (
              <li
                key={request.id}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={request.profile?.avatar_url} />
                    <AvatarFallback className="text-xs">
                      {getInitials(request.profile?.username)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {request.profile?.username || 'Unknown user'}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3 w-3" />
                      Requested {formatRelativeTime(request.created_at)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 sm:shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-red-200 text-red-600 hover:bg-red-50"
                    disabled={busy}
                    onClick={() => handleReject(request)}
                  >
                    <X className="h-4 w-4" />
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => handleApprove(request)}
                  >
                    <Check className="h-4 w-4" />
                    {busy ? 'Approving...' : 'Approve'}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
