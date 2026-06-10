/** Members who have not voted yet. */

export function getUnvotedMembers(members, voterIds) {

  const voted = new Set(voterIds || [])

  return (members || []).filter((m) => !voted.has(m.user_id))

}



export function getVotingStatus({

  members,

  voterIds,

  hasDecision,

  optionCount,

  votingDeadline,

}) {

  const unvoted = getUnvotedMembers(members, voterIds)

  const votingOpen = !hasDecision && (optionCount ?? 0) > 0



  return {

    votingOpen,

    unvotedCount: unvoted.length,

    unvotedMembers: unvoted,

    totalMembers: members?.length ?? 0,

    voterCount: new Set(voterIds || []).size,

    votingDeadline,

  }

}


