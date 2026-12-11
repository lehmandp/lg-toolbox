import 'server-only'
import { createAdminClient } from '@/lib/supabase/server'
import {withLoanOfficerTeamNames} from '@/lib/team/names'
import type { User } from '@supabase/supabase-js'

export type TeamContext = {
  id:string
  name:string
  role:'owner'|'processor'|'assistant'|'viewer'
  moduleKeys:string[]
}
export type TeamIdentity={isLoanOfficer:boolean;teams:TeamContext[];hasPendingInvitations:boolean}

/** A single Supabase Auth identity may belong to many independently controlled LO teams. */
export async function getTeamIdentity(user:User,isAdmin=false,acceptInvitations=false):Promise<TeamIdentity>{
 const db=createAdminClient()
 const {data:entitlement,error:entError}=await db.from('toolbox_lo_entitlements').select('user_id').eq('user_id',user.id).maybeSingle()
 if(entError)throw new Error('Team entitlement lookup failed')
 const isLoanOfficer=isAdmin||!!entitlement
 const email=user.email?.trim().toLowerCase()
 if(acceptInvitations&&email&&user.email_confirmed_at){
  const {data:pending,error:pendingError}=await db.from('toolbox_team_invitations').select('id').eq('invitee_email',email).eq('status','pending').limit(20)
  if(pendingError)throw new Error('Team invitation lookup failed')
  for(const invite of pending??[]){
   const {error}=await db.rpc('toolbox_accept_invitation',{p_invitation_id:invite.id,p_user_id:user.id})
   if(error)throw new Error('Team invitation activation failed')
  }
 }
 const [owned,memberships]=await Promise.all([
  db.from('toolbox_team_workspaces').select('id,name,owner_user_id').eq('owner_user_id',user.id),
  db.from('toolbox_team_memberships').select('workspace_id,role,module_keys').eq('user_id',user.id)
 ])
 if(owned.error||memberships.error)throw new Error('Team access lookup failed')
 const ids=(memberships.data??[]).map(m=>m.workspace_id)
 const memberTeams=ids.length?await db.from('toolbox_team_workspaces').select('id,name,owner_user_id').in('id',ids):{data:[],error:null}
 if(memberTeams.error)throw new Error('Member team lookup failed')
 const named=await withLoanOfficerTeamNames(db,[...(owned.data??[]),...(memberTeams.data??[])])
 const namedMap=new Map(named.map(w=>[w.id,w.name]))
 const contexts:TeamContext[]=[
  ...(owned.data??[]).map(w=>({id:w.id,name:namedMap.get(w.id)??w.name,role:'owner' as const,moduleKeys:['pipeline','post-close','realtor-partner','originator']})),
  ...(memberTeams.data??[]).filter(w=>!(owned.data??[]).some(o=>o.id===w.id)).map(w=>{
   const member=(memberships.data??[]).find(m=>m.workspace_id===w.id)!
   return {id:w.id,name:namedMap.get(w.id)??w.name,role:member.role as TeamContext['role'],moduleKeys:member.module_keys??[]}
  })
 ]
 const hasPendingInvitations=!!email&&!!user.email_confirmed_at&&!acceptInvitations
  ?!!(await db.from('toolbox_team_invitations').select('id').eq('invitee_email',email).eq('status','pending').limit(1)).data?.length
  :false
 return {isLoanOfficer,teams:contexts,hasPendingInvitations}
}
