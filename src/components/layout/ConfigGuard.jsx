const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

const missingEnv = !supabaseUrl || !supabaseAnonKey
const placeholderKey =
  supabaseAnonKey === 'your_publishable_or_anon_key_here' ||
  supabaseAnonKey?.includes('your_anon') ||
  supabaseAnonKey === 'paste_your_anon_key_here'

export function ConfigGuard({ children }) {
  if (!missingEnv && !placeholderKey) {
    return children
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md rounded-xl border border-amber-200 bg-amber-50 p-6 text-slate-800">
        <h1 className="text-lg font-semibold text-amber-900">Supabase not configured</h1>
        <p className="mt-2 text-sm text-amber-800">
          Copy <code className="rounded bg-amber-100 px-1">.env.example</code> to{' '}
          <code className="rounded bg-amber-100 px-1">.env</code> and set your project URL and
          anon/publishable key from Supabase Dashboard → Project Settings → API Keys.
        </p>
        <p className="mt-3 text-sm text-amber-800">
          After saving <code className="rounded bg-amber-100 px-1">.env</code>, restart the dev
          server: <code className="rounded bg-amber-100 px-1">npm run dev</code>
        </p>
      </div>
    </div>
  )
}
