import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'

/**
 * access: 'loading' | 'member' | 'pending' | 'denied'
 * Only 'member' may enter the group room (vote, options, etc.)
 */
export function useGroupAccess(groupId, userId) {
  const [access, setAccess] = useState('loading')
  const [groupName, setGroupName] = useState(null)
  const [requestId, setRequestId] = useState(null)

  const checkAccess = useCallback(async () => {
    if (!groupId || !userId) {
      setAccess('denied')
      return
    }

    setAccess('loading')

    const { data: membership } = await supabase
      .from('group_members')
      .select('id')
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .maybeSingle()

    if (membership) {
      setAccess('member')
      setGroupName(null)
      setRequestId(null)
      return
    }

    const { data: request } = await supabase
      .from('join_requests')
      .select('id, status, groups(name)')
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .maybeSingle()

    if (request?.status === 'pending') {
      setAccess('pending')
      setGroupName(request.groups?.name || 'This group')
      setRequestId(request.id)
      return
    }

    setAccess('denied')
    setGroupName(request?.groups?.name || null)
    setRequestId(null)
  }, [groupId, userId])

  useEffect(() => {
    checkAccess()
  }, [checkAccess])

  useEffect(() => {
    if (!groupId || !userId || access !== 'pending') return

    const channel = supabase
      .channel(`my-join-${groupId}-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'join_requests',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          if (payload.new?.user_id !== userId) return
          if (payload.new?.status === 'approved') {
            setAccess('member')
          } else if (payload.new?.status === 'rejected') {
            setAccess('denied')
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'group_members',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          if (payload.new?.user_id === userId) {
            setAccess('member')
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [groupId, userId, access])

  return { access, groupName, requestId, refetch: checkAccess }
}
