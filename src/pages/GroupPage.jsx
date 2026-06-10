import { useState, useEffect } from 'react'

import { useParams, Link } from 'react-router-dom'

import { Plus, ArrowLeft, MessageCircle } from 'lucide-react'

import { supabase } from '@/lib/supabaseClient'

import { useAuth } from '@/hooks/useAuth'

import { useGroup } from '@/hooks/useGroup'

import { useVotes } from '@/hooks/useVotes'

import { useOpinions } from '@/hooks/useOpinions'

import { rankOptionsByVotes } from '@/lib/optionVotes'

import { getSupabaseErrorMessage } from '@/lib/helpers'

import { AppLayout } from '@/components/layout/AppLayout'

import { GroupHeader } from '@/components/groups/GroupHeader'

import { MembersList } from '@/components/groups/MembersList'

import { JoinRequestsPanel } from '@/components/groups/JoinRequestsPanel'

import { VotingDeadlinePanel } from '@/components/groups/VotingDeadlinePanel'

import { VotingDeadlineBanner } from '@/components/groups/VotingDeadlineBanner'

import { BudgetPanel } from '@/components/groups/BudgetPanel'

import { BudgetBanner } from '@/components/groups/BudgetBanner'

import { HangoutCountdownWidget } from '@/components/groups/HangoutCountdownWidget'

import { MemberLocationPanel } from '@/components/groups/MemberLocationPanel'

import { SmartMeetupPanel } from '@/components/groups/SmartMeetupPanel'

import { useMemberLocation } from '@/hooks/useMemberLocation'

import { useGroupFairness } from '@/hooks/useGroupFairness'

import { useOptionsWeather } from '@/hooks/useOptionsWeather'

import { useGroupJoinRequests } from '@/hooks/useJoinRequests'

import { FinaliseDecisionModal } from '@/components/groups/FinaliseDecisionModal'

import { OptionCard } from '@/components/options/OptionCard'

import { Button } from '@/components/ui/button'

import { Skeleton } from '@/components/ui/skeleton'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { GroupChatPanel } from '@/components/groups/GroupChatPanel'

import toast from 'react-hot-toast'



export function GroupPage() {

  const { id: groupId } = useParams()

  const { user } = useAuth()

  const {

    group,

    members,

    options,

    decision,

    loading,

    error,

    refetch,

    setDecision,

  } = useGroup(groupId)



  const {

    votes,

    getUserVote,

    toggleVote,

    getVoterIds,

    hasUserVoted,

  } = useVotes(groupId, user?.id)



  const { getOpinionsForOption, addOpinion, deleteOpinion } = useOpinions(groupId)



  const {

    location: myLocation,

    loading: locationLoading,

    saveLocation,

    clearLocation,

  } = useMemberLocation(groupId, user?.id)



  const {

    summary: fairnessSummary,

    travelByOption,

    loading: fairnessLoading,

    loadAllTravel,

    refresh: refreshFairness,

  } = useGroupFairness(groupId)



  const fairestOptionId = fairnessSummary?.fairest_option_id ?? null



  const { weatherByOptionId, loading: weatherLoading } = useOptionsWeather(options)



  const [finaliseOpen, setFinaliseOpen] = useState(false)

  const [finalising, setFinalising] = useState(false)

  const [voteLoading, setVoteLoading] = useState(false)

  const [deletingOptionId, setDeletingOptionId] = useState(null)



  const currentMember = members.find((m) => m.user_id === user?.id)

  const isAdmin =

    currentMember?.role === 'admin' || group?.created_by === user?.id



  const {

    requests: joinRequests,

    loading: joinRequestsLoading,

    error: joinRequestsError,

    approveRequest,

    rejectRequest,

  } = useGroupJoinRequests(groupId, isAdmin)



  const decisionFinalised = !!decision

  const voterIds = getVoterIds()

  const userVote = getUserVote()

  const rankedOptions = rankOptionsByVotes(options, votes)



  useEffect(() => {

    if (options.length > 0) {

      loadAllTravel(options.map((o) => o.id))

    }

  }, [options.map((o) => o.id).join(','), loadAllTravel])



  const handleLocationSaved = () => {

    const ids = options.map((o) => o.id)

    if (ids.length) void refreshFairness(ids)

  }



  const handleToggleVote = async (optionId) => {

    setVoteLoading(true)

    await toggleVote(optionId)

    setVoteLoading(false)

  }



  const handleAddOpinion = async ({ optionId, reaction, content }) => {

    return addOpinion({

      optionId,

      userId: user.id,

      content,

      reaction,

    })

  }



  const handleFinalise = async (winningOptionId) => {

    setFinalising(true)



    const { data, error: decideError } = await supabase

      .from('decisions')

      .insert({

        group_id: groupId,

        winning_option_id: winningOptionId,

        finalised_by: user.id,

      })

      .select('*, hangout_options(*)')

      .single()



    setFinalising(false)



    if (decideError) {

      toast.error(getSupabaseErrorMessage(decideError))

      return

    }



    setDecision(data)

    setFinaliseOpen(false)

    toast.success('Decision finalised!')

  }



  const handleReopen = async () => {

    const { error: deleteError } = await supabase

      .from('decisions')

      .delete()

      .eq('group_id', groupId)



    if (deleteError) {

      toast.error(getSupabaseErrorMessage(deleteError))

      return

    }



    setDecision(null)

    toast.success('Voting reopened!')

    refetch()

  }



  const canDeleteOption = (option) =>

    isAdmin || option.created_by === user?.id



  const handleDeleteOption = async (option) => {

    const isWinner = decision?.winning_option_id === option.id

    const message = isWinner

      ? `Delete "${option.title}"? This removes the finalised plan and reopens voting.`

      : `Delete "${option.title}"? This cannot be undone.`



    if (!confirm(message)) return



    setDeletingOptionId(option.id)



    const { error: deleteError } = await supabase

      .from('hangout_options')

      .delete()

      .eq('id', option.id)



    setDeletingOptionId(null)



    if (deleteError) {

      toast.error(getSupabaseErrorMessage(deleteError))

      return

    }



    if (isWinner) {

      setDecision(null)

    }



    toast.success('Plan deleted')

    refetch()

    if (options.length > 1) {

      void refreshFairness(options.filter((o) => o.id !== option.id).map((o) => o.id))

    }

  }



  const handleDeleteWinningPlan = () => {

    if (!decision?.hangout_options) return

    handleDeleteOption(decision.hangout_options)

  }



  const handleRemoveMember = async (memberId, username) => {

    if (!confirm(`Remove ${username} from the group?`)) return



    const { error: removeError } = await supabase

      .from('group_members')

      .delete()

      .eq('id', memberId)



    if (removeError) {

      toast.error(getSupabaseErrorMessage(removeError))

      return

    }



    toast.success(`${username} removed`)

    refetch()

  }



  if (loading) {

    return (

      <AppLayout>

        <Skeleton className="mb-4 h-10 w-48" />

        <Skeleton className="mb-6 h-24 w-full" />

        <div className="space-y-4">

          <Skeleton className="h-40 w-full" />

          <Skeleton className="h-40 w-full" />

        </div>

      </AppLayout>

    )

  }



  if (error || !group) {

    return (

      <AppLayout>

        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">

          <p className="text-red-600">{error || 'Group not found'}</p>

          <Button asChild variant="outline" className="mt-4">

            <Link to="/dashboard">Back to dashboard</Link>

          </Button>

        </div>

      </AppLayout>

    )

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



      <GroupHeader

        group={group}

        members={members}

        decision={decision}

        isAdmin={isAdmin}

        onFinalise={() => setFinaliseOpen(true)}

        canFinalise={options.length > 0 && votes.length > 0}

        onReopen={handleReopen}

        onDeleteWinningPlan={handleDeleteWinningPlan}

        deletePlanLoading={!!deletingOptionId}

      />



      <div className="mt-4 space-y-4">

        {decisionFinalised && decision?.hangout_options && (
          <HangoutCountdownWidget option={decision.hangout_options} />
        )}

        <BudgetBanner budget={group.budget} />

        {!decisionFinalised && options.length > 0 && (

          <VotingDeadlineBanner

            votingDeadline={group.voting_deadline}

            hasVoted={hasUserVoted()}

            decisionFinalised={decisionFinalised}

          />

        )}

      </div>



      <div className="mt-8 grid gap-8 lg:grid-cols-3">

        <div className="space-y-6 lg:col-span-2">

          <Tabs defaultValue="options" className="w-full">

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

              <TabsList>

                <TabsTrigger value="options" className="gap-1.5">

                  Hangout options

                </TabsTrigger>

                <TabsTrigger value="chat" className="gap-1.5">

                  <MessageCircle className="h-4 w-4" />

                  Group chat

                </TabsTrigger>

              </TabsList>

              {!decisionFinalised && (

                <Button asChild size="sm" className="shrink-0">

                  <Link to={`/groups/${groupId}/options/new`}>

                    <Plus className="h-4 w-4" />

                    Add option

                  </Link>

                </Button>

              )}

            </div>



            <TabsContent value="options" className="mt-4 space-y-4">

              {!decisionFinalised && options.length > 0 && (

                <p className="text-sm text-slate-500">Ranked by votes</p>

              )}

              {options.length === 0 ? (

                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">

                  <p className="font-medium text-slate-700">No options yet</p>

                  <p className="mt-1 text-sm text-slate-500">

                    Add hangout ideas so the group can vote

                  </p>

                  {!decisionFinalised && (

                    <Button asChild className="mt-4">

                      <Link to={`/groups/${groupId}/options/new`}>

                        <Plus className="h-4 w-4" />

                        Add first option

                      </Link>

                    </Button>

                  )}

                </div>

              ) : (

                <div className="space-y-4">

                  {rankedOptions.map((item) => (

                    <OptionCard

                      key={item.option.id}

                      option={item.option}

                      rank={item.rank}

                      voteCount={item.voteCount}

                      totalMembers={members.length}

                      isVoted={userVote?.option_id === item.option.id}

                      isWinner={decision?.winning_option_id === item.option.id}

                      decisionFinalised={decisionFinalised}

                      opinions={getOpinionsForOption(item.option.id)}

                      currentUserId={user?.id}

                      onToggleVote={handleToggleVote}

                      onAddOpinion={handleAddOpinion}

                      onDeleteOpinion={deleteOpinion}

                      voteLoading={voteLoading}

                      travel={travelByOption[item.option.id]}

                      isFairest={fairestOptionId === item.option.id}

                      weather={weatherByOptionId[item.option.id]}

                      weatherLoading={weatherLoading}

                      canDelete={canDeleteOption(item.option)}

                      onDelete={handleDeleteOption}

                      deleteLoading={deletingOptionId === item.option.id}

                    />

                  ))}

                </div>

              )}

            </TabsContent>



            <TabsContent value="chat" className="mt-4">

              <GroupChatPanel

                groupId={groupId}

                userId={user?.id}

                isAdmin={isAdmin}

              />

            </TabsContent>

          </Tabs>

        </div>



        <div className="space-y-4 lg:col-span-1">

          <MemberLocationPanel

            location={myLocation}

            loading={locationLoading}

            onSave={saveLocation}

            onClear={clearLocation}

            onSaved={handleLocationSaved}

          />

          {options.length > 0 && (

            <SmartMeetupPanel

              summary={fairnessSummary}

              loading={fairnessLoading}

              options={options}

              fairestOptionId={fairestOptionId}

            />

          )}

          {isAdmin && !decisionFinalised && (

            <BudgetPanel

              groupId={groupId}

              budget={group.budget}

              onUpdated={refetch}

            />

          )}

          {isAdmin && !decisionFinalised && options.length > 0 && (

            <VotingDeadlinePanel

              groupId={groupId}

              votingDeadline={group.voting_deadline}

              members={members}

              voterIds={voterIds}

              onUpdated={refetch}

            />

          )}

          {isAdmin && (

            <JoinRequestsPanel

              requests={joinRequests}

              loading={joinRequestsLoading}

              error={joinRequestsError}

              onApprove={approveRequest}

              onReject={rejectRequest}

              onMemberAdded={refetch}

            />

          )}

          <MembersList

            members={members}

            voterIds={voterIds}

            isAdmin={isAdmin}

            currentUserId={user?.id}

            onRemoveMember={handleRemoveMember}

          />

        </div>

      </div>



      <FinaliseDecisionModal

        open={finaliseOpen}

        onOpenChange={setFinaliseOpen}

        rankedOptions={rankedOptions}

        onConfirm={handleFinalise}

        loading={finalising}

      />

    </AppLayout>

  )

}


