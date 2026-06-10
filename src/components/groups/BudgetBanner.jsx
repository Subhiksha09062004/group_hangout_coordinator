import { DollarSign } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatBudget } from '@/lib/helpers'

export function BudgetBanner({ budget }) {
  const budgetLabel = formatBudget(budget)
  if (!budgetLabel) return null

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
      <DollarSign className="h-5 w-5 text-emerald-700" />
      <span className="text-sm font-medium text-emerald-900">Group budget:</span>
      <Badge variant="success">{budgetLabel} per person</Badge>
    </div>
  )
}

