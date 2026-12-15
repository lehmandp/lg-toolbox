import 'server-only'
import {getViewer} from '@/lib/auth'
import {createAdminClient} from '@/lib/supabase/server'
import {getTeamIdentity} from '@/lib/team/identity'

export type SharedModule='pipeline'|'originator'|'realtor-partner'|'post-close'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Authorize each request, never a client-provided owner ID. Staff must explicitly
 * select a team, and read-only memberships may never mutate its records. */
export async function resolveModuleAccess(request:Request,module:SharedModule,write=false){
 const viewer=await getViewer()
 if(!viewer)return null
 const team=await getTeamIdentity(viewer.user,viewer.isAdmin)
 const requested=new URL(request.url).searchParams.get('workspaceId')
 if(requested===null)return team.isLoanOfficer?{userId:viewer.user.id,role:'owner',viewerId:viewer.user.id}:null
 if(!uuid.test(requested))return null
 const context=team.teams.find(t=>t.id===requested&&t.moduleKeys.includes(module))
 if(!context||(write&&context.role==='viewer'))return null
 const {data,error}=await createAdminClient().from('toolbox_team_workspaces').select('owner_user_id').eq('id',requested).maybeSingle()
 if(error||!data)return null
 return {userId:data.owner_user_id,role:context.role,viewerId:viewer.user.id}
}
