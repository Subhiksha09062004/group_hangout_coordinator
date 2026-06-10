import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { getSupabaseErrorMessage } from '@/lib/helpers'
import toast from 'react-hot-toast'

export function useOpinions(groupId) {
  const [opinions, setOpinions] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchOpinions = useCallback(async () => {
    if (!groupId) return

    const { data, error } = await supabase
      .from('opinions')
      .select('*, profiles(id, username, avatar_url)')
      .eq('group_id', groupId)
      .order('created_at', { ascending: true })

    if (!error) {
      setOpinions(
        (data || []).map((o) => ({
          ...o,
          profile: o.profiles,
        }))
      )
    }
    setLoading(false)
  }, [groupId])

  useEffect(() => {
    fetchOpinions()
  }, [fetchOpinions])

  useEffect(() => {
    if (!groupId) return

    const channel = supabase
      .channel(`opinions-${groupId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'opinions',
          filter: `group_id=eq.${groupId}`,
        },
        async (payload) => {
          const { data } = await supabase
            .from('opinions')
            .select('*, profiles(id, username, avatar_url)')
            .eq('id', payload.new.id)
            .single()

          if (data) {
            setOpinions((prev) => [
              ...prev,
              { ...data, profile: data.profiles },
            ])
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'opinions',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          setOpinions((prev) => prev.filter((o) => o.id !== payload.old.id))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [groupId])

  const getOpinionsForOption = (optionId) =>
    opinions.filter((o) => o.option_id === optionId)

  const addOpinion = async ({ optionId, userId, content, reaction }) => {
    try {
      const { data, error } = await supabase
        .from('opinions')
        .insert({
          option_id: optionId,
          group_id: groupId,
          user_id: userId,
          content: content || '',
          reaction: reaction || null,
        })
        .select('*, profiles(id, username, avatar_url)')
        .single()

      if (error) throw error

      const opinion = { ...data, profile: data.profiles }
      setOpinions((prev) => {
        if (prev.some((o) => o.id === opinion.id)) return prev
        return [...prev, opinion]
      })
      toast.success('Opinion posted!')
      return { data: opinion, error: null }
    } catch (err) {
      const message = getSupabaseErrorMessage(err)
      toast.error(message)
      return { data: null, error: message }
    }
  }

  const deleteOpinion = async (opinionId) => {
    try {
      const { error } = await supabase
        .from('opinions')
        .delete()
        .eq('id', opinionId)

      if (error) throw error
      setOpinions((prev) => prev.filter((o) => o.id !== opinionId))
      toast.success('Opinion deleted')
      return { error: null }
    } catch (err) {
      const message = getSupabaseErrorMessage(err)
      toast.error(message)
      return { error: message }
    }
  }

  return {
    opinions,
    loading,
    getOpinionsForOption,
    addOpinion,
    deleteOpinion,
    refetch: fetchOpinions,
  }
}
