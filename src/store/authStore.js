import { create } from 'zustand'
import { supabase } from '@/lib/supabaseClient'
import {
  persistTokens,
  clearPersistedTokens,
  getPersistedTokens,
  isJwtExpired,
} from '@/lib/jwt'

let authInitialized = false

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  session: null,
  accessToken: null,
  refreshToken: null,
  loading: true,

  applySession: (session) => {
    if (!session) {
      clearPersistedTokens()
      set({
        session: null,
        user: null,
        accessToken: null,
        refreshToken: null,
        profile: null,
      })
      return
    }

    const { access_token, refresh_token, user } = session
    persistTokens(access_token, refresh_token)

    set({
      session,
      user: user ?? null,
      accessToken: access_token,
      refreshToken: refresh_token,
    })
  },

  setProfile: (profile) => set({ profile }),

  fetchProfile: async (userId) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (!error && data) {
      set({ profile: data })
    }
    return { data, error }
  },

  /** Email/password → Supabase issues JWT access + refresh tokens */
  loginWithCredentials: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) return { data: null, error }

    get().applySession(data.session)
    if (data.session?.user) {
      await get().fetchProfile(data.session.user.id)
    }

    return { data, error: null }
  },

  signUpWithCredentials: async (email, password, username) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username: username.trim() },
      },
    })

    if (error) return { data: null, error }

    get().applySession(data.session)

    if (data.session?.user) {
      await supabase
        .from('profiles')
        .update({ username: username.trim() })
        .eq('id', data.session.user.id)
      await get().fetchProfile(data.session.user.id)
    }

    return { data, error: null }
  },

  /** Restore session from stored JWT refresh pair */
  restoreSessionFromTokens: async () => {
    const { accessToken, refreshToken } = getPersistedTokens()
    if (!accessToken || !refreshToken) return { error: null }

    if (!isJwtExpired(accessToken)) {
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        get().applySession(data.session)
        return { error: null }
      }
    }

    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    })

    if (error) {
      clearPersistedTokens()
      return { error }
    }

    get().applySession(data.session)
    if (data.session?.user) {
      await get().fetchProfile(data.session.user.id)
    }
    return { error: null }
  },

  initialize: async () => {
    if (authInitialized) return
    authInitialized = true

    set({ loading: true })

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (session?.access_token && !isJwtExpired(session.access_token)) {
        get().applySession(session)
        await get().fetchProfile(session.user.id)
      } else {
        await get().restoreSessionFromTokens()
      }
    } finally {
      set({ loading: false })
    }

    supabase.auth.onAuthStateChange(async (event, session) => {
      get().applySession(session)

      if (session?.user) {
        await get().fetchProfile(session.user.id)
      } else if (event === 'SIGNED_OUT') {
        set({ profile: null })
      }
    })
  },

  signOut: async () => {
    await supabase.auth.signOut()
    clearPersistedTokens()
    set({
      user: null,
      profile: null,
      session: null,
      accessToken: null,
      refreshToken: null,
    })
  },

  isAuthenticated: () => {
    const token = get().accessToken
    return Boolean(token && !isJwtExpired(token))
  },
}))
