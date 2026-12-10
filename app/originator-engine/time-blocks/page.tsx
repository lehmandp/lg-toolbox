import { redirect } from 'next/navigation'
import Header from '@/components/header'
import TimeBlocks from '@/components/originator-engine/time-blocks'
import { getViewer } from '@/lib/auth'
import { getTeamIdentity } from '@/lib/team/identity'
export const dynamic = 'force-dynamic'
export default async function TimeBlocksPage(){
 const viewer=await getViewer()
 if(!viewer)redirect('/login?next=/originator-engine/time-blocks')
 if(!(await getTeamIdentity(viewer.user,viewer.isAdmin)).isLoanOfficer)redirect('/workspace')
 return <div className="min-h-screen bg-[#f5f7fa]"><Header isAdmin={viewer.isAdmin}/><TimeBlocks/></div>
}
