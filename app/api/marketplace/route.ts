import {NextResponse} from 'next/server'
import {getViewer} from '@/lib/auth'
import {getTeamIdentity} from '@/lib/team/identity'
import {ensureDefaultModules} from '@/lib/default-modules'
import {createClient,createAdminClient} from '@/lib/supabase/server'
import {staffMayInstall} from '@/lib/team/catalog'
import type {Tool,ToolWithState} from '@/lib/types'

export async function GET(){
 const viewer=await getViewer()
 if(!viewer)return NextResponse.json({error:'Not signed in'},{status:401})
 const team=await getTeamIdentity(viewer.user,viewer.isAdmin)
 try{if(team.isLoanOfficer)await ensureDefaultModules(viewer.user.id)}catch{return NextResponse.json({error:'Could not initialize default modules'},{status:503})}
 const [catalog,library]=await Promise.all([
  createAdminClient().from('tools').select('*').eq('published',true).order('display_order',{ascending:true}).order('name',{ascending:true}),
  (await createClient()).from('user_tools').select('tool_id').eq('user_id',viewer.user.id)
 ])
 if(catalog.error||library.error)return NextResponse.json({error:'Marketplace temporarily unavailable'},{status:503})
 const installed=new Set((library.data??[]).map(row=>row.tool_id))
 const tools:ToolWithState[]=((catalog.data??[]) as Tool[]).filter(tool=>staffMayInstall(team,tool)).map(tool=>({...tool,name:tool.tool_url==='/realtor-partner-engine'?'Realtor Prospector':tool.tool_url==='/post-close-process'?'Post Close Manager':tool.tool_url==='/loan-pilot'?'Pipeline Manager':tool.name,inLibrary:installed.has(tool.id),locked:false}))
 return NextResponse.json({tools},{headers:{'Cache-Control':'no-store'}})
}
