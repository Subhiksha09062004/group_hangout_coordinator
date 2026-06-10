import { useState } from 'react'
import { MessageSquare, Trash2, ChevronDown } from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ReactionBadge } from './ReactionBadge'
import { AddOpinionForm } from './AddOpinionForm'
import { getInitials, formatRelativeTime } from '@/lib/helpers'

export function OpinionThread({
  optionId,
  opinions,
  currentUserId,
  onAddOpinion,
  onDeleteOpinion,
  decisionFinalised,
}) {
  const [loading, setLoading] = useState(false)

  const handleAdd = async (data) => {
    setLoading(true)
    await onAddOpinion({ optionId, ...data })
    setLoading(false)
  }

  return (
    <Collapsible className="border-t border-slate-100">
      <CollapsibleTrigger className="flex w-full items-center justify-between px-5 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50">
        <span className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          Opinions ({opinions.length})
        </span>
        <ChevronDown className="h-4 w-4 transition-transform [[data-state=open]_&]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-5 pb-4">
        {opinions.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">
            No opinions yet — be the first to share your thoughts!
          </p>
        ) : (
          <ul className="mb-4 space-y-3">
            {opinions.map((opinion) => (
              <li
                key={opinion.id}
                className="flex gap-3 rounded-lg bg-slate-50 p-3"
              >
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarImage src={opinion.profile?.avatar_url} />
                  <AvatarFallback className="text-xs">
                    {getInitials(opinion.profile?.username)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">
                      {opinion.profile?.username}
                    </span>
                    <ReactionBadge reaction={opinion.reaction} />
                    <span className="text-xs text-slate-400">
                      {formatRelativeTime(opinion.created_at)}
                    </span>
                  </div>
                  {opinion.content && (
                    <p className="mt-1 text-sm text-slate-600">{opinion.content}</p>
                  )}
                </div>
                {opinion.user_id === currentUserId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-red-400 hover:text-red-600"
                    onClick={() => onDeleteOpinion(opinion.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {!decisionFinalised && (
          <AddOpinionForm onSubmit={handleAdd} loading={loading} />
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
