import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { getSupabaseErrorMessage } from '@/lib/helpers'

export function useMemberLocation(groupId, userId) {
  const [location, setLocation] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchLocation = useCallback(async () => {
    if (!groupId || !userId) {
      setLocation(null)
      setLoading(false)
      return
    }

    setLoading(true)
    const { data, error } = await supabase
      .from('member_locations')
      .select('*')
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .maybeSingle()

    if (!error) {
      setLocation(data)
    }
    setLoading(false)
  }, [groupId, userId])

  useEffect(() => {
    fetchLocation()
  }, [fetchLocation])

  const saveLocation = async ({ latitude, longitude, placeName, label }) => {
    if (!groupId || !userId) return { error: 'Not authenticated' }

    const payload = {
      group_id: groupId,
      user_id: userId,
      latitude,
      longitude,
      place_name: placeName || null,
      label: label || 'My location',
      updated_at: new Date().toISOString(),
    }

    const { data: existing } = await supabase
      .from('member_locations')
      .select('group_id')
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .maybeSingle()

    let data
    let error

    if (existing) {
      const res = await supabase
        .from('member_locations')
        .update({
          latitude: payload.latitude,
          longitude: payload.longitude,
          place_name: payload.place_name,
          label: payload.label,
          updated_at: payload.updated_at,
        })
        .eq('group_id', groupId)
        .eq('user_id', userId)
        .select()
        .single()
      data = res.data
      error = res.error
    } else {
      const res = await supabase
        .from('member_locations')
        .insert(payload)
        .select()
        .single()
      data = res.data
      error = res.error
    }

    if (error) {
      const msg = getSupabaseErrorMessage(error)
      if (
        msg.includes('member_locations') ||
        msg.includes('schema cache') ||
        error.code === 'PGRST205'
      ) {
        return {
          error: new Error(
            'Location table missing. Run supabase/schema.sql in Supabase SQL Editor, then try again.'
          ),
        }
      }
      return { error }
    }
    setLocation(data)
    return { data, error: null }
  }

  const clearLocation = async () => {
    if (!groupId || !userId) return { error: 'Not authenticated' }

    const { error } = await supabase
      .from('member_locations')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId)

    if (error) return { error }
    setLocation(null)
    return { error: null }
  }

  return {
    location,
    loading,
    saveLocation,
    clearLocation,
    refetch: fetchLocation,
  }
}
