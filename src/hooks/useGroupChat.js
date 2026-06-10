import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { getSupabaseErrorMessage } from '@/lib/helpers'

const MESSAGE_SELECT =
  'id, group_id, user_id, content, unsent_at, created_at, profiles(username, avatar_url)'

function mapMessage(row) {
  return {
    ...row,
    profile: row.profiles || {
      username: 'Member',
      avatar_url: null,
    },
  }
}

export function useGroupChat(groupId, userId) {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [unsendingId, setUnsendingId] = useState(null)
  const bottomRef = useRef(null)

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  const fetchMessages = useCallback(async () => {
    if (!groupId) {
      setMessages([])
      setLoading(false)
      return
    }

    setLoading(true)

    const { data, error } = await supabase
      .from('group_messages')
      .select(MESSAGE_SELECT)
      .eq('group_id', groupId)
      .order('created_at', { ascending: true })
      .limit(200)

    if (!error) {
      setMessages((data || []).map(mapMessage))
      setTimeout(scrollToBottom, 50)
    }
    setLoading(false)
  }, [groupId, scrollToBottom])

  useEffect(() => {
    fetchMessages()
  }, [fetchMessages])

  useEffect(() => {
    if (!groupId) return

    const channel = supabase
      .channel(`group-chat-${groupId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${groupId}`,
        },
        async (payload) => {
          const { data } = await supabase
            .from('group_messages')
            .select(MESSAGE_SELECT)
            .eq('id', payload.new.id)
            .single()

          if (data) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === data.id)) return prev
              return [...prev, mapMessage(data)]
            })
            setTimeout(scrollToBottom, 50)
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${groupId}`,
        },
        async (payload) => {
          const { data } = await supabase
            .from('group_messages')
            .select(MESSAGE_SELECT)
            .eq('id', payload.new.id)
            .single()

          if (data) {
            setMessages((prev) =>
              prev.map((m) => (m.id === data.id ? mapMessage(data) : m))
            )
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          setMessages((prev) => prev.filter((m) => m.id !== payload.old.id))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [groupId, scrollToBottom])

  const sendMessage = async (content) => {
    const text = content?.trim()
    if (!text || !groupId || !userId) return { error: 'Message cannot be empty' }

    setSending(true)

    const { data, error } = await supabase
      .from('group_messages')
      .insert({
        group_id: groupId,
        user_id: userId,
        content: text,
      })
      .select(MESSAGE_SELECT)
      .single()

    setSending(false)

    if (error) {
      const msg = getSupabaseErrorMessage(error)
      if (msg.includes('group_messages') || msg.includes('schema cache')) {
        return {
          error: new Error(
            'Group chat table missing. Run supabase/schema.sql in Supabase SQL Editor.'
          ),
        }
      }
      return { error }
    }

    setMessages((prev) => {
      if (prev.some((m) => m.id === data.id)) return prev
      return [...prev, mapMessage(data)]
    })
    setTimeout(scrollToBottom, 50)

    return { data, error: null }
  }

  const unsendMessage = async (messageId) => {
    if (!messageId || !userId) return { error: 'Invalid message' }

    setUnsendingId(messageId)

    const { data, error } = await supabase
      .from('group_messages')
      .update({ unsent_at: new Date().toISOString() })
      .eq('id', messageId)
      .eq('user_id', userId)
      .is('unsent_at', null)
      .select(MESSAGE_SELECT)
      .single()

    setUnsendingId(null)

    if (error) return { error }

    if (data) {
      setMessages((prev) =>
        prev.map((m) => (m.id === data.id ? mapMessage(data) : m))
      )
    }

    return { data, error: null }
  }

  const removeMessage = async (messageId) => {
    const { error } = await supabase
      .from('group_messages')
      .delete()
      .eq('id', messageId)

    if (error) return { error }
    setMessages((prev) => prev.filter((m) => m.id !== messageId))
    return { error: null }
  }

  return {
    messages,
    loading,
    sending,
    unsendingId,
    sendMessage,
    unsendMessage,
    removeMessage,
    bottomRef,
    refetch: fetchMessages,
  }
}
