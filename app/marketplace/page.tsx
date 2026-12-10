import {redirect} from 'next/navigation'
import {getViewer} from '@/lib/auth'
import {getTeamIdentity} from '@/lib/team/identity'

export const dynamic='force-dynamic'

export default async function MarketplacePage(){
 const viewer=await getViewer()
 if(!viewer)redirect('/login?next=/marketplace')
 if(!(await getTeamIdentity(viewer.user,viewer.isAdmin)).isLoanOfficer)redirect('/workspace')
 redirect('/workspace?view=marketplace')
}
