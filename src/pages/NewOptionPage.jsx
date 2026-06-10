import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { useAuth } from '@/hooks/useAuth'
import { getSupabaseErrorMessage } from '@/lib/helpers'
import { geocodeAddress } from '@/lib/geo'
import { AppLayout } from '@/components/layout/AppLayout'
import { AddOptionForm } from '@/components/options/AddOptionForm'
import toast from 'react-hot-toast'

export function NewOptionPage() {
  const { id: groupId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (formData) => {
    if (!user) return

    setLoading(true)

    let venueLatitude = null
    let venueLongitude = null

    if (formData.venue) {
      const geo = await geocodeAddress(formData.venue)
      if (!geo) {
        setLoading(false)
        toast.error(
          'Could not find that venue. Try a fuller address (city, country).'
        )
        return
      }
      venueLatitude = geo.latitude
      venueLongitude = geo.longitude
    }

    const { error } = await supabase.from('hangout_options').insert({
      group_id: groupId,
      created_by: user.id,
      ...formData,
      venue_latitude: venueLatitude,
      venue_longitude: venueLongitude,
    })

    setLoading(false)

    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return
    }

    toast.success('Option added!')
    navigate(`/groups/${groupId}`)
  }

  return (
    <AppLayout>
      <Link
        to={`/groups/${groupId}`}
        className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to group
      </Link>

      <div className="mx-auto max-w-lg">
        <AddOptionForm onSubmit={handleSubmit} loading={loading} />
      </div>
    </AppLayout>
  )
}
