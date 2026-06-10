/** Rank options by vote count (highest first). */
export function rankOptionsByVotes(options, votes) {
  return (options || [])
    .map((option) => ({
      option,
      voteCount: (votes || []).filter((v) => v.option_id === option.id).length,
    }))
    .sort((a, b) => b.voteCount - a.voteCount)
    .map((item, index) => ({ ...item, rank: index + 1 }))
}
