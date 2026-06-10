import { formatDeadline } from '@/lib/helpers'
import {
  parseHangoutDateTime,
  getCountdownParts,
  formatHangoutCountdown,
} from '@/lib/hangoutDate'

const MS_24H = 24 * 60 * 60 * 1000
const MS_1H = 60 * 60 * 1000

/**
 * Build in-app reminder rows for one group membership.
 * @returns {Array<{ kind, dedupe_key, title, body, link_path, group_id }>}
 */
export function buildRemindersForGroup({
  group,
  hasDecision,
  hasVoted,
  winningOption,
}) {
  if (!group?.id) return []

  const reminders = []
  const groupPath = `/groups/${group.id}`
  const groupName = group.name || 'your group'

  if (!hasDecision && group.voting_deadline) {
    const deadline = new Date(group.voting_deadline)
    const ms = deadline.getTime() - Date.now()
    const deadlineLabel = formatDeadline(group.voting_deadline)

    if (ms > 0 && ms <= MS_24H) {
      reminders.push({
        kind: 'voting_deadline_24h',
        dedupe_key: `vote-24h-${group.id}`,
        group_id: group.id,
        title: 'Voting closes within 24 hours',
        body: `Vote in "${groupName}" by ${deadlineLabel}.`,
        link_path: groupPath,
      })
    }

    if (ms > 0 && ms <= MS_1H) {
      reminders.push({
        kind: 'voting_deadline_1h',
        dedupe_key: `vote-1h-${group.id}`,
        group_id: group.id,
        title: 'Voting closes within 1 hour',
        body: `Last chance to vote in "${groupName}" — deadline ${deadlineLabel}.`,
        link_path: groupPath,
      })
    }

    if (ms > 0 && !hasVoted) {
      reminders.push({
        kind: 'vote_needed',
        dedupe_key: `vote-needed-${group.id}`,
        group_id: group.id,
        title: 'Your vote is needed',
        body: `You have not voted yet in "${groupName}".`,
        link_path: groupPath,
      })
    }
  }

  if (hasDecision && winningOption?.proposed_date) {
    const target = parseHangoutDateTime(
      winningOption.proposed_date,
      winningOption.proposed_time
    )
    if (!target) return reminders

    const ms = target.getTime() - Date.now()
    const countdown = formatHangoutCountdown(getCountdownParts(target))
    const planTitle = winningOption.title || 'Confirmed hangout'

    if (ms > 0 && ms <= MS_24H) {
      reminders.push({
        kind: 'hangout_24h',
        dedupe_key: `hangout-24h-${group.id}`,
        group_id: group.id,
        title: 'Hangout in 24 hours',
        body: `${countdown} — ${planTitle} in "${groupName}".`,
        link_path: groupPath,
      })
    }

    if (ms > 0 && ms <= MS_1H) {
      reminders.push({
        kind: 'hangout_1h',
        dedupe_key: `hangout-1h-${group.id}`,
        group_id: group.id,
        title: 'Hangout starting soon',
        body: `${countdown} — ${planTitle} in "${groupName}".`,
        link_path: groupPath,
      })
    }
  }

  return reminders
}

/** Keys for reminders that should no longer exist (event ended). */
export function getStaleReminderKeys(groupsContext) {
  const stale = new Set()
  const now = Date.now()

  for (const ctx of groupsContext) {
    const { group, hasDecision, winningOption } = ctx
    if (!group?.id) continue

    if (!hasDecision && group.voting_deadline) {
      const ms = new Date(group.voting_deadline).getTime() - now
      if (ms <= 0) {
        stale.add(`vote-24h-${group.id}`)
        stale.add(`vote-1h-${group.id}`)
        stale.add(`vote-needed-${group.id}`)
      }
    }

    if (hasDecision && winningOption?.proposed_date) {
      const target = parseHangoutDateTime(
        winningOption.proposed_date,
        winningOption.proposed_time
      )
      if (target && target.getTime() - now <= 0) {
        stale.add(`hangout-24h-${group.id}`)
        stale.add(`hangout-1h-${group.id}`)
      }
    }
  }

  return stale
}
