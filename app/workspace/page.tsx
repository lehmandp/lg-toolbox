import { redirect } from 'next/navigation'
import Header from '@/components/header'
import ToolboxWorkspacePreview from '@/components/toolbox-workspace-preview'
import { getViewer } from '@/lib/auth'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import type { Tool } from '@/lib/types'
import { getTeamIdentity } from '@/lib/team/identity'
import {ensureDefaultModules} from '@/lib/default-modules'
import StaffWorkspace from '@/components/staff-workspace'

export const dynamic = 'force-dynamic'

export default async function WorkspacePreviewPage() {
  const viewer = await getViewer()
  if (!viewer) redirect('/login?next=/workspace')

  const team = await getTeamIdentity(viewer.user,viewer.isAdmin,true)
  if(!team.isLoanOfficer) return <div className="min-h-screen bg-[#faf9f7]"><Header staff minimal /><StaffWorkspace teams={team.teams} /></div>

  await ensureDefaultModules(viewer.user.id)
  const db = await createClient()
  const { data: saved, error: savedError } = await db.from('user_tools')
    .select('tool_id')
    .eq('user_id', viewer.user.id)
  if (savedError) console.error('[workspace] Saved tools unavailable:', savedError.message)

  const ids = (saved ?? []).map(item => item.tool_id)
  let items: Tool[] = []
  if (ids.length > 0) {
    const { data, error } = await createAdminClient()
      .from('tools').select('*').in('id', ids).eq('published', true)
      .order('display_order', { ascending: true })
    if (error) console.error('[workspace] Published catalog unavailable:', error.message)
    else items = (data ?? []) as Tool[]
  }

  return <div className="min-h-screen">
    <Header isAdmin={viewer.isAdmin} minimal />
    <ToolboxWorkspacePreview catalog={items} />
  </div>
}
