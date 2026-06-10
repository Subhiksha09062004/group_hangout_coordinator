import { MapPin, Calendar, Clock, Trophy, Trash2, Users } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'

import { Badge } from '@/components/ui/badge'

import { Button } from '@/components/ui/button'

import { VoteButton } from './VoteButton'

import { OpinionThread } from '@/components/opinions/OpinionThread'

import { formatDate, formatTime } from '@/lib/helpers'

import { OptionTravelTimes } from './OptionTravelTimes'

import { OptionWeatherBadge } from './OptionWeatherBadge'



export function OptionCard({

  option,

  rank,

  voteCount,

  totalMembers,

  isVoted,

  isWinner,

  decisionFinalised,

  opinions,

  currentUserId,

  onToggleVote,

  onAddOpinion,

  onDeleteOpinion,

  voteLoading,

  travel,

  isFairest,

  weather,

  weatherLoading,

  canDelete,

  onDelete,

  deleteLoading,

}) {

  return (

    <Card

      className={`overflow-hidden transition-all ${

        isWinner

          ? 'border-2 border-green-400 ring-2 ring-green-100'

          : rank === 1 && voteCount > 0

            ? 'border-2 border-indigo-200 ring-1 ring-indigo-100'

            : 'border-slate-200'

      }`}

    >

      <CardContent className="p-0">

        <div className="p-5">

          <div className="flex flex-col gap-4">

            <div className="min-w-0 flex-1">

              <div className="flex items-start justify-between gap-2">

                <div className="flex flex-wrap items-center gap-2">

                  <h3 className="text-lg font-semibold text-slate-900">

                    {option.title}

                  </h3>

                  {isWinner && (

                    <Badge variant="success">

                      <Trophy className="mr-1 h-3 w-3" />

                      Winner

                    </Badge>

                  )}

                  {rank === 1 && voteCount > 0 && !isWinner && (

                    <Badge variant="default">#{rank} most votes</Badge>

                  )}

                  <OptionWeatherBadge

                    option={option}

                    weather={weather}

                    loading={weatherLoading}

                  />

                </div>

                {canDelete && onDelete && (

                  <Button

                    type="button"

                    variant="outline"

                    size="sm"

                    className="shrink-0 border-red-200 text-red-600 hover:bg-red-50"

                    disabled={deleteLoading}

                    onClick={() => onDelete(option)}

                  >

                    <Trash2 className="h-4 w-4" />

                    {deleteLoading ? 'Deleting...' : 'Delete plan'}

                  </Button>

                )}

              </div>

              <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-500">

                {option.venue && (

                  <span className="flex items-center gap-1">

                    <MapPin className="h-4 w-4" />

                    {option.venue}

                  </span>

                )}

                {option.proposed_date && (

                  <span className="flex items-center gap-1">

                    <Calendar className="h-4 w-4" />

                    {formatDate(option.proposed_date)}

                  </span>

                )}

                {option.proposed_time && (

                  <span className="flex items-center gap-1">

                    <Clock className="h-4 w-4" />

                    {formatTime(option.proposed_time)}

                  </span>

                )}

              </div>

              {option.notes && (

                <p className="mt-2 text-sm text-slate-600">{option.notes}</p>

              )}

            </div>



            <div className="flex flex-wrap items-center justify-between gap-3">

              <span className="flex items-center gap-1 text-sm text-slate-600">

                <Users className="h-4 w-4" />

                {voteCount} vote{voteCount !== 1 ? 's' : ''}

                {totalMembers > 0 && (

                  <span className="text-slate-400">/ {totalMembers} members</span>

                )}

              </span>

              {!decisionFinalised && onToggleVote && (

                <VoteButton

                  isVoted={isVoted}

                  onClick={() => onToggleVote(option.id)}

                  loading={voteLoading}

                />

              )}

            </div>



            <OptionTravelTimes

              travel={travel}

              currentUserId={currentUserId}

              isFairest={isFairest}

            />

          </div>

        </div>



        <OpinionThread

          optionId={option.id}

          opinions={opinions}

          currentUserId={currentUserId}

          onAddOpinion={onAddOpinion}

          onDeleteOpinion={onDeleteOpinion}

          decisionFinalised={decisionFinalised}

        />

      </CardContent>

    </Card>

  )

}


