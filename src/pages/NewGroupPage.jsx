import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { useAuth } from '@/hooks/useAuth'
import { generateInviteCode, getSupabaseErrorMessage } from '@/lib/helpers'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import toast from 'react-hot-toast'

export function NewGroupPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!user) return

    setLoading(true)
    setError(null)

    let inviteCode = generateInviteCode()
    let attempts = 0

    while (attempts < 5) {
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .insert({
          name: name.trim(),
          description: description.trim(),
          invite_code: inviteCode,
          created_by: user.id,
        })
        .select()
        .single()

      if (!groupError) {
        const { error: memberError } = await supabase.from('group_members').insert({
          group_id: group.id,
          user_id: user.id,
          role: 'admin',
        })

        if (memberError) {
          setError(getSupabaseErrorMessage(memberError))
          setLoading(false)
          return
        }

        toast.success('Group created!')
        navigate(`/groups/${group.id}`)
        return
      }

      if (groupError.code === '23505') {
        inviteCode = generateInviteCode()
        attempts++
        continue
      }

      setError(getSupabaseErrorMessage(groupError))
      setLoading(false)
      return
    }

    setError('Could not generate a unique invite code. Please try again.')
    setLoading(false)
  }

  return (
    <AppLayout>
      <Link
        to="/dashboard"
        className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>Create a new group</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>
            )}
            <div className="space-y-2">
              <Label htmlFor="name">Group name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Weekend Warriors"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Our friend group for weekend adventures"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading || !name.trim()}>
              {loading ? 'Creating...' : 'Create group'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </AppLayout>
  )
}
