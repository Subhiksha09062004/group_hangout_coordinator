import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Clock, Lock, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import { useGroupAccess } from '@/hooks/useGroupAccess'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

function WaitingForApproval({ groupName }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-amber-200 bg-amber-50 p-8 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
        <Clock className="h-7 w-7 text-amber-700" />
      </div>
      <h2 className="text-xl font-semibold text-slate-900">Waiting for admin approval</h2>
      <p className="mt-2 text-slate-600">
        You requested to join <strong>{groupName}</strong>. A group admin must approve your
        request before you can enter the room, vote, or add options.
      </p>
      <p className="mt-4 text-sm text-amber-800">
        This page will unlock automatically once you are approved.
      </p>
      <Button asChild variant="outline" className="mt-6">
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  )
}

function AccessDenied({ groupName }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-red-200 bg-red-50 p-8 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100">
        <Lock className="h-7 w-7 text-red-600" />
      </div>
      <h2 className="text-xl font-semibold text-slate-900">Access denied</h2>
      <p className="mt-2 text-slate-600">
        {groupName
          ? `You are not a member of ${groupName}. Request to join with an invite code from the dashboard.`
          : 'You are not a member of this group. Use an invite code on the dashboard to request access.'}
      </p>
      <Button asChild variant="outline" className="mt-6">
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  )
}

export function GroupAccessGate({ children }) {
  const { id: groupId } = useParams()
  const { user } = useAuth()
  const { access, groupName } = useGroupAccess(groupId, user?.id)
  const wasPending = useRef(false)

  useEffect(() => {
    if (access === 'pending') wasPending.current = true
    if (wasPending.current && access === 'member') {
      toast.success('Approved! Welcome to the group room.')
      wasPending.current = false
    }
  }, [access])

  if (access === 'loading') {
    return (
      <AppLayout>
        <Skeleton className="mb-4 h-10 w-48" />
        <Skeleton className="h-64 w-full max-w-md mx-auto" />
      </AppLayout>
    )
  }

  if (access === 'pending') {
    return (
      <AppLayout>
        <Link
          to="/dashboard"
          className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>
        <WaitingForApproval groupName={groupName} />
      </AppLayout>
    )
  }

  if (access === 'denied') {
    return (
      <AppLayout>
        <AccessDenied groupName={groupName} />
      </AppLayout>
    )
  }

  return children
}
