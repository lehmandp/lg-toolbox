import { getTeamIdentity } from '@/lib/team/identity'
import { redirect } from 'next/navigation'
import Header from '@/components/header'
import EngineAIWidget from '@/components/engine-ai-widget'
import OriginatorEngineActivity from '@/components/originator-engine/activity'
import { getViewer } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function OriginatorEnginePage() {
  const viewer = await getViewer()
  if (!viewer) redirect('/login?next=/originator-engine')
  if (!(await getTeamIdentity(viewer.user,viewer.isAdmin)).isLoanOfficer) redirect('/workspace')

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <Header isAdmin={viewer.isAdmin} />
      <OriginatorEngineActivity />
      <EngineAIWidget context="Originator Engine" />
    </div>
  )
}
