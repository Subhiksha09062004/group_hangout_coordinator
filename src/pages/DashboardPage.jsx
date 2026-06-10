import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, UserPlus } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { useAuth } from '@/hooks/useAuth'
import { getJoinRequestErrorMessage } from '@/lib/helpers'
import {
  requestJoinByInvite,
  parseJoinInviteResult,
  verifyPendingJoinRequest,
} from '@/lib/joinRequests'
import {
  useMyPendingJoinRequests,
  useAdminPendingCounts,
} from '@/hooks/useJoinRequests'
import { AppLayout } from '@/components/layout/AppLayout'
import { GroupCard } from '@/components/groups/GroupCard'
import { PendingJoinCard } from '@/components/groups/PendingJoinCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import toast from 'react-hot-toast'

export function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [groups, setGroups] = useState([])
  const [adminGroupIds, setAdminGroupIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [inviteCode, setInviteCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinOpen, setJoinOpen] = useState(false)
  const {
    requests: pendingRequests,
    loading: pendingLoading,
    refetch: refetchPending,
  } = useMyPendingJoinRequests(user?.id)
  const adminPendingCounts = useAdminPendingCounts(user?.id, adminGroupIds)

  useEffect(() => {
    if (!user) return
    fetchGroups()
  }, [user])

  const fetchGroups = async () => {
    setLoading(true)

    const { data: memberships, error } = await supabase
      .from('group_members')
      .select('group_id, role')
      .eq('user_id', user.id)

    if (error || !memberships?.length) {
      setGroups([])
      setAdminGroupIds([])
      setLoading(false)
      return
    }

    const groupIds = memberships.map((m) => m.group_id)
    const adminFromRole = memberships
      .filter((m) => m.role === 'admin')
      .map((m) => m.group_id)

    const [groupsRes, decisionsRes, membersRes, allVotesRes, optionsRes] =
      await Promise.all([
        supabase.from('groups').select('*').in('id', groupIds),
        supabase.from('decisions').select('group_id').in('group_id', groupIds),
        supabase.from('group_members').select('group_id, user_id').in('group_id', groupIds),
        supabase.from('votes').select('group_id, user_id').in('group_id', groupIds),
        supabase.from('hangout_options').select('id, group_id').in('group_id', groupIds),
      ])

    const decisionSet = new Set((decisionsRes.data || []).map((d) => d.group_id))

    const optionIdsByGroup = {}
    ;(optionsRes.data || []).forEach((o) => {
      if (!optionIdsByGroup[o.group_id]) optionIdsByGroup[o.group_id] = []
      optionIdsByGroup[o.group_id].push(o.id)
    })

    const votesByGroup = {}
    ;(allVotesRes.data || []).forEach((v) => {
      if (!votesByGroup[v.group_id]) votesByGroup[v.group_id] = []
      votesByGroup[v.group_id].push(v)
    })

    const memberCounts = {}
    const memberUserIds = {}
    ;(membersRes.data || []).forEach((m) => {
      memberCounts[m.group_id] = (memberCounts[m.group_id] || 0) + 1
      if (!memberUserIds[m.group_id]) memberUserIds[m.group_id] = new Set()
      memberUserIds[m.group_id].add(m.user_id)
    })

    const adminIds = new Set([...adminFromRole])

    const enriched = (groupsRes.data || []).map((g) => {
      const hasDecision = decisionSet.has(g.id)
      const optionIds = optionIdsByGroup[g.id] || []
      const hasOptions = optionIds.length > 0
      const memberIds = [...(memberUserIds[g.id] || [])]
      const voterIds = [...new Set((votesByGroup[g.id] || []).map((v) => v.user_id))]
      const voterSet = new Set(voterIds)
      let unvotedCount = 0
      memberIds.forEach((uid) => {
        if (!voterSet.has(uid)) unvotedCount++
      })

      return {
        ...g,
        memberCount: memberCounts[g.id] || 0,
        hasDecision,
        hasOptions,
        pendingVotes:
          !hasDecision && hasOptions && !voterSet.has(user.id),
        unvotedCount: hasOptions ? unvotedCount : 0,
        isAdmin: adminIds.has(g.id) || g.created_by === user.id,
      }
    })

    const adminFromCreator = enriched
      .filter((g) => g.created_by === user.id)
      .map((g) => g.id)

    setAdminGroupIds([...new Set([...adminFromRole, ...adminFromCreator])])
    setGroups(enriched)
    setLoading(false)
  }

  const handleJoinGroup = async (e) => {
    e.preventDefault()
    if (!inviteCode.trim()) return

    if (!user?.id) {
      toast.error('Please log in again, then enter your invite code.')
      return
    }

    setJoining(true)

    try {
      const { data, error } = await requestJoinByInvite(inviteCode)

      if (error) {
        toast.error(getJoinRequestErrorMessage(error))
        return
      }

      const { groupId, status } = parseJoinInviteResult(data)

      if (!groupId) {
        toast.error('Could not process invite code. Check the code and try again.')
        return
      }

      setJoinOpen(false)
      setInviteCode('')

      if (status === 'member') {
        toast.success('You are already in this group!')
        navigate(`/groups/${groupId}`)
        return
      }

      const saved = await verifyPendingJoinRequest(user.id, groupId)
      if (!saved) {
        toast(
          'Request sent — if it does not appear under Pending approval, ask your admin to run supabase/schema.sql.',
          { icon: '⚠️' }
        )
      } else {
        toast.success(
          'Join request sent! Waiting for admin approval — see Pending approval below.'
        )
      }
      refetchPending()
    } finally {
      setJoining(false)
    }
  }

  return (
    <AppLayout>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Your groups</h1>
          <p className="text-slate-500">Coordinate hangouts with your friend groups</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <UserPlus className="h-4 w-4" />
                Join group
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Join a group</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-slate-500">
                Enter an invite code to request access. You cannot enter the group room until
                an admin approves your request.
              </p>
              <form onSubmit={handleJoinGroup} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="invite">Invite code</Label>
                  <Input
                    id="invite"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="ABC123"
                    maxLength={6}
                    className="font-mono uppercase tracking-widest"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={joining}>
                  {joining ? 'Sending request...' : 'Request to join'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
          <Button asChild>
            <Link to="/groups/new">
              <Plus className="h-4 w-4" />
              Create new group
            </Link>
          </Button>
        </div>
      </div>

      {joining && (
        <p className="mb-4 text-sm text-indigo-600">Sending join request...</p>
      )}

      {!pendingLoading && pendingRequests.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">
            Pending approval ({pendingRequests.length})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pendingRequests.map((request) => (
              <PendingJoinCard key={request.id} request={request} />
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : groups.length === 0 && pendingRequests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-lg font-medium text-slate-700">No groups yet</p>
          <p className="mt-2 text-slate-500">
            Create a new group or join one with an invite code
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild>
              <Link to="/groups/new">Create group</Link>
            </Button>
            <Button variant="outline" onClick={() => setJoinOpen(true)}>
              Join with code
            </Button>
          </div>
        </div>
      ) : groups.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              memberCount={group.memberCount}
              hasDecision={group.hasDecision}
              pendingVotes={group.pendingVotes}
              pendingJoinCount={adminPendingCounts[group.id] || 0}
              isAdmin={group.isAdmin}
              unvotedCount={group.unvotedCount}
              hasOptions={group.hasOptions}
            />
          ))}
        </div>
      ) : null}
    </AppLayout>
  )
}
