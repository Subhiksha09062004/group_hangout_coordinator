import { supabase } from '@/lib/supabaseClient'
import { getPersistedTokens } from '@/lib/jwt'

const RPC_TIMEOUT_MS = 20000
const VERIFY_TIMEOUT_MS = 8000
const SESSION_TIMEOUT_MS = 10000

function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error(message)), ms)
    }),
  ])
}

/** Keep Supabase client JWT in sync with app session (fixes stuck join RPCs). */
export async function ensureSupabaseSession() {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (session?.access_token) return session

  const { accessToken, refreshToken } = getPersistedTokens()
  if (!accessToken || !refreshToken) return null

  try {
    const { data, error } = await withTimeout(
      supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      }),
      SESSION_TIMEOUT_MS,
      'Session restore timed out. Please log out and log in again.'
    )

    if (error || !data.session) return null
    return data.session
  } catch {
    return null
  }
}

/** Parse RPC result from request_join_by_invite (JSONB object or string). */
export function parseJoinInviteResult(data) {
  if (data == null) return { groupId: null, status: null }

  let value = data
  if (Array.isArray(value) && value.length === 1) {
    value = value[0]
  }

  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      const uuidRe =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      if (uuidRe.test(value.trim())) {
        return { groupId: value.trim(), status: 'member' }
      }
      return { groupId: null, status: null }
    }
  }

  if (typeof value === 'object') {
    const groupId = value.group_id || value.groupId
    if (groupId) {
      return {
        groupId,
        status: value.status || 'pending',
      }
    }
  }

  return { groupId: null, status: null }
}

/** Submit invite-code join request (pending until admin approves). */
export async function requestJoinByInvite(inviteCode) {
  const code = inviteCode.trim().toUpperCase()

  const session = await ensureSupabaseSession()
  if (!session) {
    return {
      data: null,
      error: new Error('Not authenticated. Please log out and log in again, then retry.'),
    }
  }

  try {
    const { data, error } = await withTimeout(
      supabase.rpc('request_join_by_invite', { p_invite_code: code }),
      RPC_TIMEOUT_MS,
      'Join request timed out. Check your internet connection, or run supabase/schema.sql in Supabase SQL Editor.'
    )

    if (error) {
      if (
        error.message?.includes('Could not find the function') ||
        error.code === 'PGRST202'
      ) {
        return {
          data: null,
          error: new Error(
            'Join request function is missing. Run the full supabase/schema.sql in Supabase SQL Editor, then try again.'
          ),
        }
      }
      return { data: null, error }
    }

    return { data, error: null }
  } catch (err) {
    return { data: null, error: err }
  }
}

/** Confirm a pending row exists after RPC (best-effort; never blocks UI). */
export async function verifyPendingJoinRequest(userId, groupId) {
  if (!userId || !groupId) return false

  try {
    await ensureSupabaseSession()

    const { data, error } = await withTimeout(
      supabase
        .from('join_requests')
        .select('id')
        .eq('user_id', userId)
        .eq('group_id', groupId)
        .eq('status', 'pending')
        .maybeSingle(),
      VERIFY_TIMEOUT_MS,
      'Verification timed out'
    )

    if (error) return false
    return Boolean(data?.id)
  } catch {
    return false
  }
}
