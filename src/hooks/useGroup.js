import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { getSupabaseErrorMessage } from '@/lib/helpers'

export function useGroup(groupId) {
  const [group, setGroup] = useState(null)
  const [members, setMembers] = useState([])
  const [options, setOptions] = useState([])
  const [decision, setDecision] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchGroup = useCallback(async () => {
    if (!groupId) return

    setLoading(true)
    setError(null)

    try {
      const [groupRes, membersRes, optionsRes, decisionRes] = await Promise.all([
        supabase.from('groups').select('*').eq('id', groupId).single(),
        supabase
          .from('group_members')
          .select('*, profiles(id, username, avatar_url)')
          .eq('group_id', groupId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('hangout_options')
          .select('*')
          .eq('group_id', groupId)
          .order('created_at', { ascending: false }),
        supabase
          .from('decisions')
          .select('*, hangout_options(*)')
          .eq('group_id', groupId)
          .maybeSingle(),
      ])

      if (groupRes.error) throw groupRes.error
      if (membersRes.error) throw membersRes.error
      if (optionsRes.error) throw optionsRes.error
      if (decisionRes.error) throw decisionRes.error

      setGroup(groupRes.data)
      setMembers(
        (membersRes.data || []).map((m) => ({
          ...m,
          profile: m.profiles,
        }))
      )
      setOptions(optionsRes.data || [])
      setDecision(decisionRes.data)
    } catch (err) {
      setError(getSupabaseErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [groupId])

  useEffect(() => {
    fetchGroup()
  }, [fetchGroup])

  useEffect(() => {
    if (!groupId) return

    const channel = supabase
      .channel(`group-${groupId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'decisions',
          filter: `group_id=eq.${groupId}`,
        },
        () => fetchGroup()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'hangout_options',
          filter: `group_id=eq.${groupId}`,
        },
        () => fetchGroup()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_members',
          filter: `group_id=eq.${groupId}`,
        },
        () => fetchGroup()
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'groups',
          filter: `id=eq.${groupId}`,
        },
        () => fetchGroup()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [groupId, fetchGroup])

  const setDecisionState = (dec) => setDecision(dec)

  return {
    group,
    members,
    options,
    decision,
    loading,
    error,
    refetch: fetchGroup,
    setDecision: setDecisionState,
  }
}
