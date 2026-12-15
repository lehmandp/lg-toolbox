import {NextResponse} from 'next/server'
import {getViewer} from '@/lib/auth'
import {getTeamIdentity} from '@/lib/team/identity'
export async function GET(){
 const viewer=await getViewer()
 if(!viewer)return NextResponse.json({error:'Sign in required'},{status:401})
 const team=await getTeamIdentity(viewer.user,viewer.isAdmin)
 return NextResponse.json({teams:team.teams},{headers:{'Cache-Control':'private, no-store'}})
}
