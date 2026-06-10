import { Badge } from '@/components/ui/badge'
import { ThumbsUp, HelpCircle, ThumbsDown } from 'lucide-react'

const reactionConfig = {
  yes: { label: 'Yes', variant: 'success', icon: ThumbsUp },
  maybe: { label: 'Maybe', variant: 'warning', icon: HelpCircle },
  no: { label: 'No', variant: 'destructive', icon: ThumbsDown },
}

export function ReactionBadge({ reaction }) {
  if (!reaction) return null

  const config = reactionConfig[reaction]
  if (!config) return null

  const Icon = config.icon

  return (
    <Badge variant={config.variant}>
      <Icon className="mr-1 h-3 w-3" />
      {config.label}
    </Badge>
  )
}
