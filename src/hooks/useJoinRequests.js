import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { parseJoinInviteResult } from '@/lib/joinRequests'

export { parseJoinInviteResult }

function mapRequestRow(r) {
  return {
    id: r.id,
    group_id: r.group_id,
    user_id: r.user_id,
    status: r.status,
    created_at: r.created_at,
    profile: {
      id: r.user_id,
      username: r.username ?? r.profiles?.username,
      avatar_url: r.avatar_url ?? r.profiles?.avatar_url,
    },
  }
}

async function fetchPendingForGroup(groupId) {
  const listRpc = await supabase.rpc('list_pending_join_requests', {
    p_group_id: groupId,
  })

  if (!listRpc.error && listRpc.data) {
    return { data: (listRpc.data || []).map(mapRequestRow), error: null }
  }

  if (
    listRpc.error &&
    !listRpc.error.message?.includes('Could not find the function') &&
    listRpc.error.code !== 'PGRST202'
  ) {
    return { data: [], error: listRpc.error }
  }

  const legacyRpc = await supabase.rpc('get_pending_join_requests', {
    p_group_id: groupId,
  })

  if (!legacyRpc.error && legacyRpc.data) {
    return { data: (legacyRpc.data || []).map(mapRequestRow), error: null }
  }

  const { data, error: queryError } = await supabase
    .from('join_requests')
    .select('id, group_id, user_id, status, created_at')
    .eq('group_id', groupId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })

  if (queryError) {
    return {
      data: [],
      error: listRpc.error || legacyRpc.error || queryError,
    }
  }

  if (!data?.length) {
    return { data: [], error: null }
  }

  const userIds = data.map((r) => r.user_id)
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, avatar_url')
    .in('id', userIds)

  const profileMap = Object.fromEntries((profiles || []).map((p) => [p.id, p]))

  return {
    data: data.map((r) => ({ ...r, profile: profileMap[r.user_id] })),
    error: null,
  }
}

/** Pending join requests for a group (admin view). */
export function useGroupJoinRequests(groupId, isAdmin) {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchRequests = useCallback(async () => {
    if (!groupId || !isAdmin) {
      setRequests([])
      setError(null)
      return
    }

    setLoading(true)
    setError(null)

    const { data, error: fetchError } = await fetchPendingForGroup(groupId)

    if (fetchError) {
      setError(fetchError.message)
      setRequests([])
    } else {
      setRequests(data)
    }
    setLoading(false)
  }, [groupId, isAdmin])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  useEffect(() => {
    if (!groupId || !isAdmin) return

    const channel = supabase
      .channel(`join-requests-${groupId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'join_requests',
          filter: `group_id=eq.${groupId}`,
        },
        () => fetchRequests()
      )
      .subscribe()

    const interval = setInterval(fetchRequests, 8000)

    return () => {
      supabase.removeChannel(channel)
      clearInterval(interval)
    }
  }, [groupId, isAdmin, fetchRequests])

  const approveRequest = async (requestId) => {
    const { data, error } = await supabase.rpc('approve_join_request', {
      p_request_id: requestId,
    })
    if (error) return { error }
    await fetchRequests()
    return { data, error: null }
  }

  const rejectRequest = async (requestId) => {
    const { data, error } = await supabase.rpc('reject_join_request', {
      p_request_id: requestId,
    })
    if (error) return { error }
    await fetchRequests()
    return { data, error: null }
  }

  return {
    requests,
    loading,
    error,
    refetch: fetchRequests,
    approveRequest,
    rejectRequest,
  }
}

/** User's own pending join requests (dashboard). */
export function useMyPendingJoinRequests(userId) {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(false)

  const fetchRequests = useCallback(async () => {
    if (!userId) {
      setRequests([])
      return
    }

    setLoading(true)

    const { data, error } = await supabase
      .from('join_requests')
      .select('id, group_id, user_id, status, created_at, groups(id, name, description)')
      .eq('user_id', userId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })

    if (error) {
      const { data: bare } = await supabase
        .from('join_requests')
        .select('id, group_id, user_id, status, created_at')
        .eq('user_id', userId)
        .eq('status', 'pending')

      if (bare?.length) {
        const groupIds = bare.map((r) => r.group_id)
        const { data: groups } = await supabase
          .from('groups')
          .select('id, name, description')
          .in('id', groupIds)

        const groupMap = Object.fromEntries((groups || []).map((g) => [g.id, g]))
        setRequests(
          bare.map((r) => ({
            ...r,
            group: groupMap[r.group_id] || { name: 'Group' },
          }))
        )
      } else {
        setRequests([])
      }
    } else {
      setRequests(
        (data || []).map((r) => ({
          ...r,
          group: r.groups,
        }))
      )
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel(`my-pending-joins-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'join_requests',
          filter: `user_id=eq.${userId}`,
        },
        () => fetchRequests()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, fetchRequests])

  return { requests, loading, refetch: fetchRequests }
}

/** Pending join request counts per group (admin dashboard badges). */
export function useAdminPendingCounts(userId, adminGroupIds) {
  const [counts, setCounts] = useState({})

  const load = useCallback(async () => {
    if (!userId || !adminGroupIds?.length) {
      setCounts({})
      return
    }

    const next = {}
    for (const gid of adminGroupIds) {
      const { data } = await fetchPendingForGroup(gid)
      next[gid] = data?.length ?? 0
    }
    setCounts(next)
  }, [userId, adminGroupIds.join(',')])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!userId || !adminGroupIds?.length) return

    const channel = supabase
      .channel(`admin-pending-counts-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'join_requests',
        },
        () => load()
      )
      .subscribe()

    const interval = setInterval(load, 8000)
    return () => {
      supabase.removeChannel(channel)
      clearInterval(interval)
    }
  }, [userId, adminGroupIds.join(','), load])

  return counts
}
