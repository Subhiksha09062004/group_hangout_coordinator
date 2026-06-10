import { useState } from 'react'

import { Trophy } from 'lucide-react'

import {

  Dialog,

  DialogContent,

  DialogDescription,

  DialogHeader,

  DialogTitle,

} from '@/components/ui/dialog'

import { Button } from '@/components/ui/button'

import { Badge } from '@/components/ui/badge'

import { formatDate, formatTime } from '@/lib/helpers'



export function FinaliseDecisionModal({

  open,

  onOpenChange,

  rankedOptions,

  onConfirm,

  loading,

}) {

  const [selectedId, setSelectedId] = useState(null)



  const handleConfirm = async () => {

    if (!selectedId) return

    await onConfirm(selectedId)

    setSelectedId(null)

  }



  return (

    <Dialog open={open} onOpenChange={onOpenChange}>

      <DialogContent className="max-h-[90vh] overflow-y-auto">

        <DialogHeader>

          <DialogTitle>Finalise decision</DialogTitle>

          <DialogDescription>

            Options are ranked by votes. Pick the winning hangout.

          </DialogDescription>

        </DialogHeader>

        <div className="space-y-3 py-2">

          {rankedOptions.map((item) => {

            const { option, rank, voteCount } = item

            const isSelected = selectedId === option.id



            return (

              <button

                key={option.id}

                type="button"

                onClick={() => setSelectedId(option.id)}

                className={`w-full rounded-xl border p-4 text-left transition-all ${

                  isSelected

                    ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200'

                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'

                }`}

              >

                <div className="flex items-start justify-between gap-2">

                  <div>

                    <div className="flex items-center gap-2">

                      {rank === 1 && voteCount > 0 && (

                        <Trophy className="h-4 w-4 text-amber-500" />

                      )}

                      <span className="font-semibold">{option.title}</span>

                      {voteCount > 0 && (

                        <Badge variant={rank === 1 ? 'success' : 'default'}>

                          #{rank}

                        </Badge>

                      )}

                    </div>

                    <div className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">

                      {option.venue && <span>{option.venue}</span>}

                      {option.proposed_date && (

                        <span>{formatDate(option.proposed_date)}</span>

                      )}

                      {option.proposed_time && (

                        <span>{formatTime(option.proposed_time)}</span>

                      )}

                    </div>

                  </div>

                  <Badge variant={voteCount > 0 ? 'default' : 'secondary'}>

                    {voteCount > 0 ? `${voteCount} vote${voteCount !== 1 ? 's' : ''}` : 'No votes'}

                  </Badge>

                </div>

              </button>

            )

          })}

        </div>

        <div className="flex justify-end gap-2">

          <Button variant="outline" onClick={() => onOpenChange(false)}>

            Cancel

          </Button>

          <Button onClick={handleConfirm} disabled={!selectedId || loading}>

            {loading ? 'Finalising...' : 'Confirm decision'}

          </Button>

        </div>

      </DialogContent>

    </Dialog>

  )

}


