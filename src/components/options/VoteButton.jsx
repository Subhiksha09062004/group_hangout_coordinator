import { Vote } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function VoteButton({ isVoted, disabled, onClick, loading }) {
  return (
    <Button
      variant={isVoted ? 'default' : 'outline'}
      size="sm"
      onClick={onClick}
      disabled={disabled || loading}
      className={isVoted ? 'bg-indigo-600' : ''}
    >
      <Vote className="h-4 w-4" />
      {isVoted ? 'Voted' : 'Vote'}
    </Button>
  )
}
