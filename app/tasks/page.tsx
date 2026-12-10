import {redirect} from 'next/navigation'
import Header from '@/components/header'
import TasksModule from '@/components/tasks-module'
import {getViewer} from '@/lib/auth'
import {getTeamIdentity} from '@/lib/team/identity'

export const dynamic='force-dynamic'
export default async function TasksPage(){
 const viewer=await getViewer()
 if(!viewer)redirect('/login?next=/tasks')
 const identity=await getTeamIdentity(viewer.user,viewer.isAdmin)
 if(!identity.isLoanOfficer)redirect('/workspace')
 return <div className="min-h-screen bg-[#faf9f7]"><Header isAdmin={viewer.isAdmin}/><TasksModule/></div>
}
