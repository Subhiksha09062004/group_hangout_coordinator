import { useState, useEffect } from 'react'
import { DollarSign, X } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { formatBudget, getSupabaseErrorMessage } from '@/lib/helpers'
import toast from 'react-hot-toast'

export function BudgetPanel({ groupId, budget, onUpdated }) {
  const [localBudget, setLocalBudget] = useState(
    budget != null ? String(budget) : ''
  )
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setLocalBudget(budget != null ? String(budget) : '')
  }, [budget])

  const saveBudget = async (value) => {
    setSaving(true)
    const { error } = await supabase
      .from('groups')
      .update({ budget: value })
      .eq('id', groupId)

    setSaving(false)

    if (error) {
      toast.error(getSupabaseErrorMessage(error))
      return
    }

    toast.success(value != null ? 'Budget saved' : 'Budget cleared')
    onUpdated?.()
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const trimmed = localBudget.trim()
    if (!trimmed) {
      toast.error('Enter a budget amount')
      return
    }
    const amount = parseFloat(trimmed)
    if (Number.isNaN(amount) || amount < 0) {
      toast.error('Enter a valid budget amount')
      return
    }
    await saveBudget(amount)
  }

  const handleClear = async () => {
    setLocalBudget('')
    await saveBudget(null)
  }

  const budgetLabel = formatBudget(budget)

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60">
      <div className="flex items-center gap-2 border-b border-emerald-200/80 px-4 py-3">
        <DollarSign className="h-5 w-5 text-emerald-700" />
        <h3 className="font-semibold text-emerald-900">Group budget</h3>
      </div>

      <div className="space-y-4 px-4 py-4">
        {budgetLabel ? (
          <Badge variant="success" className="text-sm">
            {budgetLabel} per person
          </Badge>
        ) : (
          <p className="text-sm text-emerald-800">
            Set the target budget per person for this hangout.
          </p>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="group-budget">Budget per person</Label>
            <Input
              id="group-budget"
              type="number"
              min={0}
              step="0.01"
              value={localBudget}
              onChange={(e) => setLocalBudget(e.target.value)}
              placeholder="e.g. 25"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : budgetLabel ? 'Update budget' : 'Set budget'}
            </Button>
            {budgetLabel && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={handleClear}
              >
                <X className="h-4 w-4" />
                Clear
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

