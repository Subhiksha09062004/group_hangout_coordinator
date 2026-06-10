import { useState } from 'react'
import { MessageCircle, Send, Undo2, Trash2 } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { useGroupChat } from '@/hooks/useGroupChat'
import {
  canUnsendMessage,
  isMessageUnsent,
  UNSEND_WINDOW_MS,
} from '@/lib/groupChat'
import { getInitials, formatRelativeTime, getSupabaseErrorMessage } from '@/lib/helpers'
import toast from 'react-hot-toast'

const UNSEND_MINUTES = Math.round(UNSEND_WINDOW_MS / 60000)

export function GroupChatPanel({ groupId, userId, isAdmin }) {
  const [draft, setDraft] = useState('')
  const {
    messages,
    loading,
    sending,
    unsendingId,
    sendMessage,
    unsendMessage,
    removeMessage,
    bottomRef,
  } = useGroupChat(groupId, userId)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!draft.trim() || sending) return

    const { error } = await sendMessage(draft)
    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return
    }
    setDraft('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleUnsend = async (message) => {
    if (!canUnsendMessage(message, userId)) {
      toast.error(`You can only unsend messages within ${UNSEND_MINUTES} minutes`)
      return
    }
    if (!confirm('Unsend this message? Everyone will see it was removed.')) return

    const { error } = await unsendMessage(message.id)
    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return
    }
    toast.success('Message unsent')
  }

  const handleRemove = async (message) => {
    if (!confirm('Remove this message for everyone? (Admin)')) return

    const { error } = await removeMessage(message.id)
    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return
    }
    toast.success('Message removed')
  }

  return (
    <div className="flex h-[min(520px,70vh)] flex-col rounded-xl border border-violet-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-violet-100 bg-violet-50/80 px-4 py-3">
        <MessageCircle className="h-5 w-5 text-violet-600" />
        <div>
          <h3 className="font-semibold text-violet-900">Group chat</h3>
          <p className="text-xs text-violet-700">
            Message the group · Unsend your messages within {UNSEND_MINUTES} min
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-3/4" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No messages yet. Say hi and coordinate your hangout!
          </p>
        ) : (
          messages.map((message) => {
            const isOwn = message.user_id === userId
            const unsent = isMessageUnsent(message)
            const showUnsend = isOwn && !unsent && canUnsendMessage(message, userId)
            const busy = unsendingId === message.id

            return (
              <div
                key={message.id}
                className={`group flex gap-2 ${isOwn ? 'flex-row-reverse' : ''}`}
              >
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarImage src={message.profile?.avatar_url} />
                  <AvatarFallback className="text-xs">
                    {getInitials(message.profile?.username)}
                  </AvatarFallback>
                </Avatar>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 ${
                    unsent
                      ? 'rounded-br-md border border-dashed border-slate-300 bg-slate-50 italic text-slate-400'
                      : isOwn
                        ? 'rounded-br-md bg-indigo-600 text-white'
                        : 'rounded-bl-md bg-slate-100 text-slate-900'
                  }`}
                >
                  {!isOwn && !unsent && (
                    <p className="mb-0.5 text-xs font-semibold text-indigo-600">
                      {message.profile?.username}
                    </p>
                  )}
                  {unsent ? (
                    <p className="text-sm">
                      {isOwn ? 'You unsent a message' : 'Message unsent'}
                    </p>
                  ) : (
                    <p className="whitespace-pre-wrap break-words text-sm">
                      {message.content}
                    </p>
                  )}
                  <div
                    className={`mt-1 flex flex-wrap items-center gap-2 text-[10px] ${
                      unsent
                        ? 'text-slate-400'
                        : isOwn
                          ? 'text-indigo-200'
                          : 'text-slate-400'
                    }`}
                  >
                    <span>{formatRelativeTime(message.created_at)}</span>
                    {showUnsend && (
                      <button
                        type="button"
                        onClick={() => handleUnsend(message)}
                        disabled={busy}
                        className="inline-flex items-center gap-0.5 font-medium opacity-80 hover:opacity-100 disabled:opacity-50"
                        title={`Unsend (within ${UNSEND_MINUTES} min)`}
                      >
                        <Undo2 className="h-3 w-3" />
                        {busy ? 'Unsending…' : 'Unsend'}
                      </button>
                    )}
                    {isAdmin && !unsent && !isOwn && (
                      <button
                        type="button"
                        onClick={() => handleRemove(message)}
                        className="inline-flex items-center gap-0.5 opacity-60 hover:opacity-100"
                        title="Remove message (admin)"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="border-t border-slate-100 p-3">
        <div className="flex gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message the group… (Enter to send)"
            rows={2}
            className="min-h-[44px] resize-none"
            disabled={sending}
          />
          <Button
            type="submit"
            size="icon"
            className="h-11 w-11 shrink-0"
            disabled={sending || !draft.trim()}
            title="Send"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  )
}
