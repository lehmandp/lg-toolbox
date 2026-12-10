import {redirect} from 'next/navigation'
import Header from '@/components/header'
import {getViewer} from '@/lib/auth'
import {getTeamIdentity} from '@/lib/team/identity'
import ProfileSettings from '@/components/profile-settings'
import TeamManagement from '@/components/team-management'
export const dynamic='force-dynamic'
export default async function SettingsPage(){
 const viewer=await getViewer()
 if(!viewer)redirect('/login?next=/settings')
 const team=await getTeamIdentity(viewer.user,viewer.isAdmin)
 return <div className="min-h-screen bg-[#faf9f7]"><Header isAdmin={viewer.isAdmin} staff={!team.isLoanOfficer}/>
  <main className="mx-auto max-w-[1050px] px-6 py-12">
   <div className="eyebrow mb-2">MY ACCOUNT</div><h1>Settings</h1>
   <p className="mb-9 mt-3 text-sm text-muted-foreground">{team.isLoanOfficer?'Manage your professional information, Toolbox AI and team.':'Your account belongs to you. Team and module permissions are managed by your Loan Officers.'}</p>
   {team.isLoanOfficer?<div className="space-y-10">
    <section><h2 className="mb-4 text-xl font-semibold">Professional Settings</h2><ProfileSettings/></section>
    <section id="team-management" className="border-t border-[#ddd6cc] pt-8"><TeamManagement embedded/></section>
   </div>:<div className="rounded border border-[#e5ded6] bg-white p-7">
    <h2 className="text-lg font-semibold">Support Staff Account</h2>
    <p className="mt-3 text-sm leading-7 text-[#746b62]">Your Toolbox is configured automatically from invitations to Loan Officer teams. You can switch between assigned teams from My Workspace. You do not need a separate login for each team.</p>
    <a href="/workspace" className="mt-5 inline-block text-sm font-semibold text-[#a26028] underline">Open My Workspace</a>
   </div>}
  </main></div>
}
