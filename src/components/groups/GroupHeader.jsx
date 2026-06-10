import { useState } from 'react'
import { Copy, CheckCircle, Users, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getInitials, formatDate, formatTime, formatBudget } from '@/lib/helpers'
import toast from 'react-hot-toast'

export function GroupHeader({
  group,
  members,
  decision,
  isAdmin,
  onFinalise,
  canFinalise,
  onReopen,
  onDeleteWinningPlan,
  deletePlanLoading,
}) {
  const [copied, setCopied] = useState(false)

  const copyInviteCode = async () => {
    await navigator.clipboard.writeText(group.invite_code)
    setCopied(true)
    toast.success('Invite code copied!')
    setTimeout(() => setCopied(false), 2000)
  }

  const winningOption = decision?.hangout_options

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {group.name}
          </h1>
          {group.description && (
            <p className="mt-2 text-slate-600">{group.description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <span className="text-xs font-medium text-slate-500">Invite:</span>
            <code className="font-mono text-sm font-bold tracking-widest text-indigo-600">
              {group.invite_code}
            </code>
            <Button variant="ghost" size="icon" onClick={copyInviteCode} className="h-8 w-8">
              <Copy className={`h-4 w-4 ${copied ? 'text-green-600' : ''}`} />
            </Button>
          </div>
          {isAdmin && !decision && (
            <Button onClick={onFinalise} disabled={!canFinalise}>
              Finalise decision
            </Button>
          )}
          {isAdmin && decision && (
            <Button variant="outline" onClick={onReopen}>
              Reopen voting
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex -space-x-2">
          {members.slice(0, 6).map((m) => (
            <Avatar key={m.id} className="h-9 w-9 border-2 border-white">
              <AvatarImage src={m.profile?.avatar_url} />
              <AvatarFallback className="text-xs">
                {getInitials(m.profile?.username)}
              </AvatarFallback>
            </Avatar>
          ))}
        </div>
        <span className="flex items-center gap-1 text-sm text-slate-500">
          <Users className="h-4 w-4" />
          {members.length} members
        </span>
      </div>

      {decision && winningOption && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
              <div>
                <p className="font-semibold text-green-800">Decision finalised!</p>
                <p className="mt-1 text-lg font-bold text-green-900">
                  {winningOption.title}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-sm text-green-700">
                  {winningOption.venue && (
                    <Badge variant="success">{winningOption.venue}</Badge>
                  )}
                  {winningOption.proposed_date && (
                    <span>{formatDate(winningOption.proposed_date)}</span>
                  )}
                  {winningOption.proposed_time && (
                    <span>{formatTime(winningOption.proposed_time)}</span>
                  )}
                  {formatBudget(group.budget) && (
                    <Badge variant="success">
                      {formatBudget(group.budget)} / person
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            {isAdmin && onDeleteWinningPlan && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 border-red-200 text-red-600 hover:bg-red-50"
                disabled={deletePlanLoading}
                onClick={onDeleteWinningPlan}
              >
                <Trash2 className="h-4 w-4" />
                {deletePlanLoading ? 'Deleting...' : 'Delete plan'}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
