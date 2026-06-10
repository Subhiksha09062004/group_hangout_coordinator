import { useState } from 'react'
import { MapPin, Navigation, Trash2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  geocodeAddress,
  getCurrentPosition,
  reverseGeocode,
  mapsLink,
} from '@/lib/geo'
import { getSupabaseErrorMessage } from '@/lib/helpers'
import toast from 'react-hot-toast'

export function MemberLocationPanel({
  location,
  loading,
  onSave,
  onClear,
  onSaved,
}) {
  const [address, setAddress] = useState('')
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)

  const persistLocation = async (coords) => {
    const { error } = await onSave(coords)
    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return false
    }
    toast.success('Location saved (only you can see the exact address)')
    onSaved?.()
    return true
  }

  const handleUseGps = async () => {
    setLocating(true)
    try {
      const pos = await getCurrentPosition()
      let placeName = await reverseGeocode(pos.latitude, pos.longitude)
      if (!placeName) {
        placeName = `${pos.latitude.toFixed(4)}, ${pos.longitude.toFixed(4)}`
      }
      await persistLocation({
        latitude: pos.latitude,
        longitude: pos.longitude,
        placeName,
      })
    } catch (err) {
      toast.error(err.message || 'Could not get your location')
    } finally {
      setLocating(false)
    }
  }

  const handleAddressSave = async (e) => {
    e.preventDefault()
    if (!address.trim() || saving) return

    setSaving(true)
    try {
      const geo = await geocodeAddress(address)
      if (!geo) {
        toast.error(
          'Address not found. Try a city or landmark, e.g. "Orchard Road, Singapore".'
        )
        return
      }

      const ok = await persistLocation({
        latitude: geo.latitude,
        longitude: geo.longitude,
        placeName: geo.displayName,
      })
      if (ok) setAddress('')
    } catch (err) {
      toast.error(
        err.message || 'Could not look up that address. Check your connection.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleClear = async () => {
    const { error } = await onClear()
    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return
    }
    toast.success('Location removed')
    onSaved?.()
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50">
      <div className="flex items-center gap-2 border-b border-emerald-200/80 px-4 py-3">
        <MapPin className="h-5 w-5 text-emerald-700" />
        <h3 className="font-semibold text-emerald-900">Your location</h3>
      </div>

      <div className="space-y-3 px-4 py-4">
        <p className="text-sm text-emerald-800">
          Saved once per group. Others only see travel times — not your address.
        </p>

        {location ? (
          <div className="rounded-lg border border-emerald-200 bg-white p-3">
            <p className="text-sm font-medium text-slate-900">
              {location.place_name || 'Location set'}
            </p>
            <a
              href={mapsLink(location.latitude, location.longitude)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 text-xs text-indigo-600 hover:underline"
            >
              View on map (only you)
            </a>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={handleClear}
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </Button>
          </div>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={locating || saving}
              onClick={handleUseGps}
            >
              <Navigation className="h-4 w-4" />
              {locating ? 'Getting location...' : 'Use my current location'}
            </Button>

            <form onSubmit={handleAddressSave} className="space-y-2">
              <Label htmlFor="member-address">Or enter address / area</Label>
              <Input
                id="member-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Orchard Road, Singapore"
                disabled={saving}
              />
              <Button type="submit" size="sm" disabled={saving || !address.trim()}>
                {saving ? 'Looking up address...' : 'Save address'}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
