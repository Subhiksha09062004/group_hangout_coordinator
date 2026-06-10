import { Calendar, Clock } from 'lucide-react'
import { useHangoutCountdown } from '@/hooks/useHangoutCountdown'
import { formatDate, formatTime } from '@/lib/helpers'

export function HangoutCountdownWidget({ option }) {
  const { label, target, isPast } = useHangoutCountdown(
    option?.proposed_date,
    option?.proposed_time
  )

  if (!option?.proposed_date || !target || !label) return null

  return (
    <div
      className={`rounded-xl border px-5 py-4 ${
        isPast
          ? 'border-slate-200 bg-slate-50'
          : 'border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-purple-50'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
            isPast ? 'bg-slate-200 text-slate-600' : 'bg-indigo-600 text-white'
          }`}
        >
          <Clock className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`text-lg font-semibold ${
              isPast ? 'text-slate-700' : 'text-indigo-900'
            }`}
          >
            {label}
          </p>
          <p className="mt-1 text-sm font-medium text-slate-800">{option.title}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-500">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {formatDate(option.proposed_date)}
            </span>
            {option.proposed_time && (
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {formatTime(option.proposed_time)}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
