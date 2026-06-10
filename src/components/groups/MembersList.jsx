import { CheckCircle, Trash2, Crown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getInitials } from '@/lib/helpers'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { ChevronDown, Users } from 'lucide-react'

export function MembersList({
  members,
  voterIds,
  isAdmin,
  currentUserId,
  onRemoveMember,
}) {
  return (
    <Collapsible defaultOpen className="rounded-xl border border-slate-200 bg-white">
      <CollapsibleTrigger className="flex w-full items-center justify-between p-4 hover:bg-slate-50">
        <span className="flex items-center gap-2 font-semibold text-slate-900">
          <Users className="h-5 w-5 text-indigo-600" />
          Members ({members.length})
        </span>
        <ChevronDown className="h-4 w-4 text-slate-500 transition-transform [[data-state=open]_&]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-slate-100 px-4 pb-4">
        <ul className="mt-3 space-y-2">
          {members.map((member) => {
            const hasVoted = voterIds.includes(member.user_id)
            const isSelf = member.user_id === currentUserId
            const canRemove =
              isAdmin && !isSelf && member.role !== 'admin'

            return (
              <li
                key={member.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={member.profile?.avatar_url} />
                    <AvatarFallback className="text-xs">
                      {getInitials(member.profile?.username)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">
                      {member.profile?.username}
                      {isSelf && (
                        <span className="ml-1 text-slate-400">(you)</span>
                      )}
                    </p>
                    <Badge
                      variant={member.role === 'admin' ? 'default' : 'secondary'}
                      className="mt-0.5"
                    >
                      {member.role === 'admin' && (
                        <Crown className="mr-1 h-3 w-3" />
                      )}
                      {member.role}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {hasVoted ? (
                    <CheckCircle
                      className="h-5 w-5 text-green-500"
                      title="Voted"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">Not voted</span>
                  )}
                  {canRemove && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-500 hover:text-red-600"
                      onClick={() => onRemoveMember(member.id, member.profile?.username)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
