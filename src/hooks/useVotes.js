import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { getSupabaseErrorMessage } from '@/lib/helpers'
import toast from 'react-hot-toast'

export function useVotes(groupId, userId) {
  const [votes, setVotes] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchVotes = useCallback(async () => {
    if (!groupId) return

    const { data, error } = await supabase
      .from('votes')
      .select('*')
      .eq('group_id', groupId)

    if (!error) {
      setVotes(data || [])
    }
    setLoading(false)
  }, [groupId])

  useEffect(() => {
    fetchVotes()
  }, [fetchVotes])

  useEffect(() => {
    if (!groupId) return

    const channel = supabase
      .channel(`votes-${groupId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'votes',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setVotes((prev) => [...prev, payload.new])
          } else if (payload.eventType === 'DELETE') {
            setVotes((prev) => prev.filter((v) => v.id !== payload.old.id))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [groupId])

  const getVoteCount = (optionId) =>
    votes.filter((v) => v.option_id === optionId).length

  const getUserVote = () => votes.find((v) => v.user_id === userId)

  const toggleVote = async (optionId) => {
    if (!userId || !groupId) return { error: 'Not authenticated' }

    const existing = votes.find(
      (v) => v.user_id === userId && v.option_id === optionId
    )

    try {
      if (existing) {
        const { error } = await supabase
          .from('votes')
          .delete()
          .eq('id', existing.id)
        if (error) throw error
        setVotes((prev) => prev.filter((v) => v.id !== existing.id))
        toast.success('Vote removed')
        return { error: null }
      }

      const currentVote = votes.find((v) => v.user_id === userId)
      if (currentVote) {
        const { error: deleteError } = await supabase
          .from('votes')
          .delete()
          .eq('id', currentVote.id)
        if (deleteError) throw deleteError
        setVotes((prev) => prev.filter((v) => v.id !== currentVote.id))
      }

      const { data, error } = await supabase
        .from('votes')
        .insert({
          option_id: optionId,
          user_id: userId,
          group_id: groupId,
        })
        .select()
        .single()

      if (error) throw error
      setVotes((prev) => [...prev.filter((v) => v.user_id !== userId), data])
      toast.success('Vote recorded!')
      return { error: null }
    } catch (err) {
      const message = getSupabaseErrorMessage(err)
      toast.error(message)
      return { error: message }
    }
  }

  const hasUserVoted = () => votes.some((v) => v.user_id === userId)

  const getVoterIds = () => [...new Set(votes.map((v) => v.user_id))]

  return {
    votes,
    loading,
    getVoteCount,
    getUserVote,
    toggleVote,
    hasUserVoted,
    getVoterIds,
    refetch: fetchVotes,
  }
}
