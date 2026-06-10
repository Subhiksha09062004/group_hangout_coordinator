import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and add your Supabase credentials.'
  )
} else if (
  supabaseAnonKey === 'paste_your_anon_key_here' ||
  supabaseAnonKey.includes('your_anon')
) {
  console.warn('Replace VITE_SUPABASE_ANON_KEY in .env with your real key from Supabase Dashboard.')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: localStorage,
    storageKey: 'ghc-auth',
    flowType: 'pkce',
  },
})
