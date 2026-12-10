import { redirect } from 'next/navigation'
import Header from '@/components/header'
import PipelineManager from '@/components/pipeline-manager'
import { getViewer } from '@/lib/auth'
import { getTeamIdentity } from '@/lib/team/identity'

export const dynamic='force-dynamic'
export default async function PipelineManagerPage(){
 const viewer=await getViewer()
 if(!viewer)redirect('/login?next=/loan-pilot')
 return <div className="min-h-screen bg-[#faf9f7]"><Header isAdmin={viewer.isAdmin}/><PipelineManager/></div>
}
