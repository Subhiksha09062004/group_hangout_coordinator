import { useState, useEffect } from 'react'
import {
  parseHangoutDateTime,
  getCountdownParts,
  formatHangoutCountdown,
} from '@/lib/hangoutDate'

export function useHangoutCountdown(proposedDate, proposedTime) {
  const target = parseHangoutDateTime(proposedDate, proposedTime)
  const [label, setLabel] = useState(() =>
    target ? formatHangoutCountdown(getCountdownParts(target)) : null
  )
  const [isPast, setIsPast] = useState(() =>
    target ? getCountdownParts(target).past : false
  )

  useEffect(() => {
    const parsed = parseHangoutDateTime(proposedDate, proposedTime)
    if (!parsed) {
      setLabel(null)
      setIsPast(false)
      return
    }

    const tick = () => {
      const parts = getCountdownParts(parsed)
      setLabel(formatHangoutCountdown(parts))
      setIsPast(parts.past)
    }

    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [proposedDate, proposedTime])

  return { label, target, isPast }
}
