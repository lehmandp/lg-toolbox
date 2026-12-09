import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'

const roles = ['processor', 'assistant', 'viewer'] as const
const modules = ['pipeline', 'post-close', 'realtor-partner', 'originator'] as const
const uuid = (s:unknown):s is string => typeof s==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
const allowedModules = (v:unknown):v is string[] => Array.isArray(v) && v.length<=4 && v.every(s=>typeof s==='string' && modules.includes(s as typeof modules[number])) && new Set(v).size===v.length
const unavailable = () => NextResponse.json({error:'Team Management database schema is not activated yet.',setupRequired:true},{status:503})
type RequestBody={action?:string;workspaceId?:string;invitationId?:string;membershipId?:string;name?:string;email?:string;role?:string;modules?:string[]}

/** Never trust the workspace ID or role from a client; enforce owner and invitee authorization on every mutation. */
export async function GET(){
 const viewer=await getViewer()
 if(!viewer)return NextResponse.json({error:'Sign in required'},{status:401})
 const db=createAdminClient()
 const {data:lo,error:loError}=await db.from('toolbox_lo_entitlements').select('user_id').eq('user_id',viewer.user.id).maybeSingle()
 if(loError)return unavailable()
 const [owned,memberships]=await Promise.all([
  db.from('toolbox_team_workspaces').select('id,name,owner_user_id').eq('owner_user_id',viewer.user.id),
  db.from('toolbox_team_memberships').select('id,workspace_id,user_id,role,module_keys').eq('user_id',viewer.user.id)
 ])
 if(owned.error||memberships.error)return unavailable()
 const ownedIds=(owned.data??[]).map(x=>x.id)
 const memberIds=(memberships.data??[]).map(x=>x.workspace_id)
 const [myTeams,teamMembers,invites,incoming]=await Promise.all([
  memberIds.length?db.from('toolbox_team_workspaces').select('id,name,owner_user_id').in('id',memberIds):Promise.resolve({data:[],error:null}),
  ownedIds.length?db.from('toolbox_team_memberships').select('id,workspace_id,user_id,role,module_keys').in('workspace_id',ownedIds):Promise.resolve({data:[],error:null}),
  ownedIds.length?db.from('toolbox_team_invitations').select('id,workspace_id,invitee_email,role,module_keys,status').in('workspace_id',ownedIds).eq('status','pending'):Promise.resolve({data:[],error:null}),
  viewer.user.email && viewer.user.email_confirmed_at?db.from('toolbox_team_invitations').select('id,workspace_id,role,module_keys').eq('invitee_email',viewer.user.email.toLowerCase()).eq('status','pending'):Promise.resolve({data:[],error:null})
 ])
 if(myTeams.error||teamMembers.error||invites.error||incoming.error)return unavailable()
 return NextResponse.json({isLoanOfficer:viewer.isAdmin||!!lo,owned:owned.data??[],myMemberships:memberships.data??[],memberWorkspaces:myTeams.data??[],teamMembers:teamMembers.data??[],invitations:invites.data??[],incoming:incoming.data??[]})
}
export async function POST(request:Request){
 const viewer=await getViewer()
 if(!viewer)return NextResponse.json({error:'Sign in required'},{status:401})
 const body=await request.json().catch(()=>null) as RequestBody|null
 if(!body||typeof body.action!=='string')return NextResponse.json({error:'Invalid request'},{status:400})
 const db=createAdminClient()
 const {data:lo,error:loError}=await db.from('toolbox_lo_entitlements').select('user_id').eq('user_id',viewer.user.id).maybeSingle()
 if(loError)return unavailable()
 const isLo=viewer.isAdmin||!!lo
 if(body.action==='create_workspace'){
  if(!isLo)return NextResponse.json({error:'Loan Officer access required'},{status:403})
  const name=body.name?.trim()??''
  if(name.length<2||name.length>120)return NextResponse.json({error:'Workspace name must be 2–120 characters.'},{status:400})
  const {error}=await db.from('toolbox_team_workspaces').insert({owner_user_id:viewer.user.id,name})
  if(error)return NextResponse.json({error:error.code==='23505'?'You already own a workspace.':'Could not create workspace.'},{status:409})
  return NextResponse.json({ok:true})
 }
 if(body.action==='accept'){
  if(!uuid(body.invitationId)||!viewer.user.email||!viewer.user.email_confirmed_at)return NextResponse.json({error:'Verified email and valid invitation required'},{status:403})
  const {data:invitation}=await db.from('toolbox_team_invitations').select('*').eq('id',body.invitationId).eq('status','pending').maybeSingle()
  if(!invitation||invitation.invitee_email!==viewer.user.email.toLowerCase())return NextResponse.json({error:'Invitation not found'},{status:404})
  const {error}=await db.from('toolbox_team_memberships').upsert({workspace_id:invitation.workspace_id,user_id:viewer.user.id,role:invitation.role,module_keys:invitation.module_keys},{onConflict:'workspace_id,user_id'})
  if(error)return NextResponse.json({error:'Could not accept invitation'},{status:500})
  await db.from('toolbox_team_invitations').update({status:'accepted',accepted_by:viewer.user.id,accepted_at:new Date().toISOString()}).eq('id',invitation.id).eq('status','pending')
  return NextResponse.json({ok:true})
 }
 if(!isLo||!uuid(body.workspaceId))return NextResponse.json({error:'Loan Officer workspace access required'},{status:403})
 const {data:workspace}=await db.from('toolbox_team_workspaces').select('id').eq('id',body.workspaceId).eq('owner_user_id',viewer.user.id).maybeSingle()
 if(!workspace)return NextResponse.json({error:'Workspace not found'},{status:403})
 if(body.action==='invite'){
  const email=body.email?.trim().toLowerCase()??''
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)||email.length>254||!roles.includes(body.role as typeof roles[number])||!allowedModules(body.modules))return NextResponse.json({error:'Invalid email, role or module permissions'},{status:400})
  if(email===viewer.user.email?.toLowerCase())return NextResponse.json({error:'You already own this workspace'},{status:400})
  const {error}=await db.from('toolbox_team_invitations').insert({workspace_id:workspace.id,invitee_email:email,role:body.role,module_keys:body.modules,invited_by:viewer.user.id})
  if(error)return NextResponse.json({error:'Could not create invitation (it may already be pending)'},{status:409})
  return NextResponse.json({ok:true,notice:'Invitation saved. Email delivery is not yet connected; the member can accept after signing in with the invited verified email.'})
 }
 if(body.action==='revoke_invite'){
  if(!uuid(body.invitationId))return NextResponse.json({error:'Invalid invitation'},{status:400})
  const {error}=await db.from('toolbox_team_invitations').update({status:'revoked'}).eq('id',body.invitationId).eq('workspace_id',workspace.id).eq('status','pending')
  if(error)return NextResponse.json({error:'Could not revoke invitation'},{status:500})
  return NextResponse.json({ok:true})
 }
 if(body.action==='remove_member'||body.action==='change_access'){
  if(!uuid(body.membershipId))return NextResponse.json({error:'Invalid membership'},{status:400})
  const {data:member}=await db.from('toolbox_team_memberships').select('id').eq('id',body.membershipId).eq('workspace_id',workspace.id).maybeSingle()
  if(!member)return NextResponse.json({error:'Member not found'},{status:404})
  if(body.action==='remove_member'){
   const {error}=await db.from('toolbox_team_memberships').delete().eq('id',member.id).eq('workspace_id',workspace.id)
   if(error)return NextResponse.json({error:'Could not remove member'},{status:500})
  }else{
   if(!roles.includes(body.role as typeof roles[number])||!allowedModules(body.modules))return NextResponse.json({error:'Invalid role or permissions'},{status:400})
   const {error}=await db.from('toolbox_team_memberships').update({role:body.role,module_keys:body.modules}).eq('id',member.id).eq('workspace_id',workspace.id)
   if(error)return NextResponse.json({error:'Could not update access'},{status:500})
  }
  return NextResponse.json({ok:true})
 }
 return NextResponse.json({error:'Unknown action'},{status:400})
}
