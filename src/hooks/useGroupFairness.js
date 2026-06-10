import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'

export function useGroupFairness(groupId) {
  const [summary, setSummary] = useState(null)
  const [travelByOption, setTravelByOption] = useState({})
  const [loading, setLoading] = useState(false)

  const fetchSummary = useCallback(async () => {
    if (!groupId) return

    setLoading(true)
    const { data, error } = await supabase.rpc('get_group_fairness_summary', {
      p_group_id: groupId,
    })

    if (!error && data) {
      setSummary(data)
    }
    setLoading(false)
  }, [groupId])

  const fetchOptionTravel = useCallback(async (optionId) => {
    if (!optionId) return null

    const { data, error } = await supabase.rpc('get_option_travel_times', {
      p_option_id: optionId,
    })

    if (error) return null

    setTravelByOption((prev) => ({ ...prev, [optionId]: data }))
    return data
  }, [])

  const loadAllTravel = useCallback(
    async (optionIds) => {
      if (!optionIds?.length) return
      await Promise.all(optionIds.map((id) => fetchOptionTravel(id)))
    },
    [fetchOptionTravel]
  )

  useEffect(() => {
    fetchSummary()
  }, [fetchSummary])

  const refresh = useCallback(
    async (optionIds) => {
      await fetchSummary()
      if (optionIds?.length) {
        await loadAllTravel(optionIds)
      }
    },
    [fetchSummary, loadAllTravel]
  )

  return {
    summary,
    travelByOption,
    loading,
    fetchOptionTravel,
    loadAllTravel,
    refresh,
  }
}
