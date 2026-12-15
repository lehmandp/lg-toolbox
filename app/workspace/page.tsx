import { redirect } from 'next/navigation'
import Header from '@/components/header'
import ToolboxWorkspacePreview from '@/components/toolbox-workspace-preview'
import { getViewer } from '@/lib/auth'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import type { Tool } from '@/lib/types'
import { getTeamIdentity } from '@/lib/team/identity'
import {ensureDefaultModules} from '@/lib/default-modules'
import { hasToolboxAiAccess } from '@/lib/ai/access'
import { decryptKey } from '@/lib/ai/crypto'
import { staffMayInstall } from '@/lib/team/catalog'

export const dynamic = 'force-dynamic'

export default async function WorkspacePreviewPage() {
  const viewer = await getViewer()
  if (!viewer) redirect('/login?next=/workspace')

  const team = await getTeamIdentity(viewer.user,viewer.isAdmin,true)
  const aiAllowed=await hasToolboxAiAccess(viewer.user.id)
  if(team.isLoanOfficer)await ensureDefaultModules(viewer.user.id)
  const db = await createClient()
  let aiConnected=false
  if(aiAllowed&&team.isLoanOfficer){
    const {data}=await db.from('ai_user_settings').select('api_key_encrypted').eq('user_id',viewer.user.id).maybeSingle()
    if(data)try{decryptKey(data.api_key_encrypted);aiConnected=true}catch{}
  }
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
    <Header isAdmin={viewer.isAdmin} staff={!team.isLoanOfficer} minimal />
    <ToolboxWorkspacePreview isLoanOfficer={team.isLoanOfficer} viewerId={viewer.user.id} catalog={items.filter(t=>staffMayInstall(team,t)).map(t=>({...t,name:t.tool_url==='/realtor-partner-engine'?'Realtor Prospector':t.tool_url==='/post-close-process'?'Post Close Manager':t.tool_url==='/loan-pilot'?'Pipeline Manager':t.name}))} aiAllowed={aiAllowed&&team.isLoanOfficer} aiConnected={aiConnected} welcomeName={typeof viewer.user.user_metadata?.full_name==='string'?viewer.user.user_metadata.full_name.trim().split(' ')[0]:''} />
  </div>
}
