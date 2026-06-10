import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { buildRemindersForGroup, getStaleReminderKeys } from '@/lib/reminders'
import { showBrowserNotification } from '@/lib/browserNotify'

async function fetchGroupReminderContext(userId) {
  const { data: memberships, error: memError } = await supabase
    .from('group_members')
    .select('group_id')
    .eq('user_id', userId)

  if (memError || !memberships?.length) return []

  const groupIds = memberships.map((m) => m.group_id)

  const [groupsRes, decisionsRes, votesRes] = await Promise.all([
    supabase.from('groups').select('id, name, voting_deadline').in('id', groupIds),
    supabase
      .from('decisions')
      .select('group_id, hangout_options(*)')
      .in('group_id', groupIds),
    supabase.from('votes').select('group_id').eq('user_id', userId).in('group_id', groupIds),
  ])

  const decisionByGroup = Object.fromEntries(
    (decisionsRes.data || []).map((d) => [d.group_id, d])
  )
  const votedGroups = new Set((votesRes.data || []).map((v) => v.group_id))

  return (groupsRes.data || []).map((group) => {
    const decision = decisionByGroup[group.id]
    return {
      group,
      hasDecision: Boolean(decision),
      hasVoted: votedGroups.has(group.id),
      winningOption: decision?.hangout_options ?? null,
    }
  })
}

export function useNotifications(userId) {
  const [notifications, setNotifications] = useState([])
  const [preferences, setPreferences] = useState({
    email_reminders: false,
    browser_reminders: true,
  })
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const knownIdsRef = useRef(new Set())
  const [preferencesLoaded, setPreferencesLoaded] = useState(false)

  const fetchNotifications = useCallback(async () => {
    if (!userId) {
      setNotifications([])
      setLoading(false)
      return
    }

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)

    if (!error) {
      setNotifications(data || [])
    }
    setLoading(false)
  }, [userId])

  const fetchPreferences = useCallback(async () => {
    if (!userId) return

    const { data, error } = await supabase
      .from('reminder_preferences')
      .select('email_reminders, browser_reminders')
      .eq('user_id', userId)
      .maybeSingle()

    if (!error && data) {
      setPreferences(data)
    }
    setPreferencesLoaded(true)
  }, [userId])

  const syncReminders = useCallback(async () => {
    if (!userId) return

    setSyncing(true)
    const syncStarted = Date.now()

    try {
      const contexts = await fetchGroupReminderContext(userId)
      const candidates = contexts.flatMap((ctx) => buildRemindersForGroup(ctx))
      const staleKeys = getStaleReminderKeys(contexts)

      if (staleKeys.size > 0) {
        await supabase
          .from('notifications')
          .delete()
          .eq('user_id', userId)
          .in('dedupe_key', [...staleKeys])
      }

      if (candidates.length > 0) {
        const rows = candidates.map((r) => ({
          user_id: userId,
          group_id: r.group_id,
          kind: r.kind,
          title: r.title,
          body: r.body,
          link_path: r.link_path,
          dedupe_key: r.dedupe_key,
        }))

        const { error: upsertError } = await supabase
          .from('notifications')
          .upsert(rows, { onConflict: 'user_id,dedupe_key' })

        if (upsertError?.code === '42P01' || upsertError?.message?.includes('notifications')) {
          return
        }
      }

      const { data: fresh } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)

      const list = fresh || []
      setNotifications(list)

      if (preferences.browser_reminders) {
        let shown = 0
        for (const n of list) {
          if (shown >= 3) break
          if (n.read_at || knownIdsRef.current.has(n.id)) continue
          const created = new Date(n.created_at).getTime()
          if (created < syncStarted - 10_000) continue
          knownIdsRef.current.add(n.id)
          showBrowserNotification({
            title: n.title,
            body: n.body,
            linkPath: n.link_path,
          })
          shown += 1
        }
      }
    } finally {
      setSyncing(false)
    }
  }, [userId, preferences.browser_reminders])

  const markRead = useCallback(
    async (notificationId) => {
      if (!userId) return

      const readAt = new Date().toISOString()
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: readAt })
        .eq('id', notificationId)
        .eq('user_id', userId)

      if (!error) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId ? { ...n, read_at: readAt } : n
          )
        )
      }
    },
    [userId]
  )

  const markAllRead = useCallback(async () => {
    if (!userId) return

    const readAt = new Date().toISOString()
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: readAt })
      .eq('user_id', userId)
      .is('read_at', null)

    if (!error) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read_at: readAt })))
    }
  }, [userId])

  const updatePreferences = useCallback(
    async (patch) => {
      if (!userId) return

      const next = { ...preferences, ...patch }
      const { error } = await supabase.from('reminder_preferences').upsert(
        {
          user_id: userId,
          email_reminders: next.email_reminders,
          browser_reminders: next.browser_reminders,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      )

      if (!error) {
        setPreferences(next)
      }
      return { error }
    },
    [userId, preferences]
  )

  useEffect(() => {
    fetchNotifications()
    fetchPreferences()
  }, [fetchNotifications, fetchPreferences])

  useEffect(() => {
    if (!userId || !preferencesLoaded) return
    syncReminders()
    const interval = setInterval(syncReminders, 60_000)
    return () => clearInterval(interval)
  }, [userId, preferencesLoaded, syncReminders])

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => fetchNotifications()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, fetchNotifications])

  const unreadCount = notifications.filter((n) => !n.read_at).length

  return {
    notifications,
    unreadCount,
    loading,
    syncing,
    preferences,
    syncReminders,
    markRead,
    markAllRead,
    updatePreferences,
    refetch: fetchNotifications,
  }
}
