import { redirect } from 'next/navigation'
import Header from '@/components/header'
import TeamManagement from '@/components/team-management'
import { getViewer } from '@/lib/auth'
export const dynamic='force-dynamic'
export default async function TeamsPage(){
 const viewer=await getViewer()
 if(!viewer)redirect('/login?next=/teams')
 return <div className="min-h-screen bg-[#faf9f7]"><Header isAdmin={viewer.isAdmin}/><TeamManagement/></div>
}
