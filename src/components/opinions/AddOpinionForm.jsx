import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function AddOpinionForm({ onSubmit, loading }) {
  const [reaction, setReaction] = useState('')
  const [content, setContent] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!reaction && !content.trim()) return

    await onSubmit({ reaction: reaction || null, content: content.trim() })
    setReaction('')
    setContent('')
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
      <Select value={reaction} onValueChange={setReaction}>
        <SelectTrigger className="w-full sm:w-32">
          <SelectValue placeholder="Reaction" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="yes">Yes</SelectItem>
          <SelectItem value="maybe">Maybe</SelectItem>
          <SelectItem value="no">No</SelectItem>
        </SelectContent>
      </Select>
      <Input
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share your thoughts..."
        className="flex-1"
      />
      <Button type="submit" size="sm" disabled={loading}>
        Post
      </Button>
    </form>
  )
}
