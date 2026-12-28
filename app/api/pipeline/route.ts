import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'
import {withLoanOfficerTeamNames} from '@/lib/team/names'

const schemaUnavailable=()=>NextResponse.json({error:'Team and pipeline database setup has not been activated.',setupRequired:true},{status:503})
const statuses=['Submitted','Conditionally Approved','Resubmitted','Clear to Close','Docs Out','Docs Signed','Funded','Cancelled']
const flags=['appraisal_ordered','appraisal_received','title_ordered','title_received','termite_report_received','termite_completion_received','hazard_insurance_ordered','hazard_insurance_complete','locked'] as const
const dates=['lock_exp','submitted','approval','closing','contingency_removal','funded_date'] as const
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
const text=(x:unknown,max:number)=>typeof x==='string'&&x.length<=max?x:null
const date=(value:unknown)=>value===null||value===''?null:typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T12:00:00Z'))?value:undefined
const dbMissing=(error:{code?:string}|null)=>error?.code==='42P01'||error?.code==='PGRST205'||error?.code==='PGRST116'
type Access={workspaceId:string;owner:boolean;role:string}
async function resolveAccess(db:ReturnType<typeof createAdminClient>,userId:string,requested:unknown):Promise<Access|null|'missing'>{
 if(requested!==undefined&&requested!==null&&!uuid(requested))return null
 if(requested){
  const {data:workspace,error}=await db.from('toolbox_team_workspaces').select('id,owner_user_id').eq('id',requested).maybeSingle()
  if(error)return dbMissing(error)?'missing':null
  if(workspace?.owner_user_id===userId)return {workspaceId:workspace.id,owner:true,role:'owner'}
  const {data:membership,error:memberError}=await db.from('toolbox_team_memberships').select('role,module_keys').eq('workspace_id',requested).eq('user_id',userId).maybeSingle()
  if(memberError)return dbMissing(memberError)?'missing':null
  if(!membership?.module_keys?.includes('pipeline'))return null
  return {workspaceId:requested as string,owner:false,role:membership.role}
 }
 const {data:owned,error}=await db.from('toolbox_team_workspaces').select('id').eq('owner_user_id',userId).maybeSingle()
 if(error)return dbMissing(error)?'missing':null
 if(owned)return {workspaceId:owned.id,owner:true,role:'owner'}
 const {data:members,error:memberError}=await db.from('toolbox_team_memberships').select('workspace_id,role,module_keys').eq('user_id',userId).order('created_at',{ascending:true})
 if(memberError)return dbMissing(memberError)?'missing':null
 const allowed=(members??[]).find(m=>m.module_keys?.includes('pipeline'))
 return allowed?{workspaceId:allowed.workspace_id,owner:false,role:allowed.role}:null
}
function parseLoan(raw:unknown):Record<string,unknown>|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null
 const o=raw as Record<string,unknown>
 const borrower=text(o.borrower,120)?.trim(),loanType=text(o.loan_type,60),purpose=o.purpose,processor=text(o.processor,120),status=o.status,notes=text(o.notes,2500)
 const amount=Number(o.amount)
 if(!borrower||!loanType||!['Purchase','Refi'].includes(String(purpose))||!statuses.includes(String(status))||processor===null||notes===null||!Number.isFinite(amount)||amount<0||amount>999999999999)return null
 const output:Record<string,unknown>={borrower,amount,loan_type:loanType,purpose,processor,status,notes}
 for(const field of flags){if(typeof o[field]!=='boolean')return null;output[field]=o[field]}
 for(const field of ['property_address'] as const){if(o[field]!==undefined){const v=text(o[field],500);if(v===null)return null;output[field]=v.trim()}}
 for(const field of ['appraisal_na','title_na','insurance_na','termite_na','termite_requested'] as const){if(o[field]!==undefined){if(typeof o[field]!=='boolean')return null;output[field]=o[field]}}
 for(const field of dates){const parsed=date(o[field]);if(parsed===undefined)return null;output[field]=parsed}
 return output
}
export async function GET(req:Request){
 const viewer=await getViewer()
 if(!viewer)return NextResponse.json({error:'Sign in required'},{status:401})
 const url=new URL(req.url),requested=url.searchParams.get('workspaceId')
 const db=createAdminClient()
 const access=await resolveAccess(db,viewer.user.id,requested)
 if(access==='missing')return schemaUnavailable()
 if(!access)return NextResponse.json({error:'No authorized pipeline workspace. Create or join a team in My Teams.',needsTeam:true},{status:403})
 const [loans,logs]=await Promise.all([
  db.from('toolbox_pipeline_loans').select('*').eq('workspace_id',access.workspaceId).order('created_at',{ascending:false}).limit(500),
  db.from('toolbox_pipeline_activity').select('*').eq('workspace_id',access.workspaceId).order('created_at',{ascending:false}).limit(2000)
 ])
 if(loans.error||logs.error)return dbMissing(loans.error||logs.error)?schemaUnavailable():NextResponse.json({error:'Could not load pipeline'},{status:500})
 const [ownedWorkspaces,membershipRows]=await Promise.all([
  db.from('toolbox_team_workspaces').select('id,name,owner_user_id').eq('owner_user_id',viewer.user.id),
  db.from('toolbox_team_memberships').select('workspace_id,role,module_keys').eq('user_id',viewer.user.id)
 ])
 if(ownedWorkspaces.error||membershipRows.error)return NextResponse.json({error:'Could not load team contexts'},{status:500})
 const memberships=(membershipRows.data??[]).filter(m=>m.module_keys?.includes('pipeline'))
 const memberIds=memberships.map(m=>m.workspace_id)
 const others=memberIds.length?await db.from('toolbox_team_workspaces').select('id,name,owner_user_id').in('id',memberIds):{data:[],error:null}
 if(others.error)return NextResponse.json({error:'Could not load teams'},{status:500})
 const choices=[
  ...(ownedWorkspaces.data??[]).map(w=>({...w,role:'owner'})),
  ...(others.data??[]).filter(w=>!(ownedWorkspaces.data??[]).some(o=>o.id===w.id)).map(w=>({...w,role:memberships.find(m=>m.workspace_id===w.id)?.role??'viewer'}))
 ]
 const roster=await db.from('toolbox_team_memberships').select('user_id,role,display_name,module_keys').eq('workspace_id',access.workspaceId)
 if(roster.error)return NextResponse.json({error:'Could not load team roster'},{status:500})
 const teamMembers=(roster.data??[]).filter(m=>['processor','assistant'].includes(m.role)&&m.module_keys?.includes('pipeline')).map(m=>({id:m.user_id,role:m.role,name:m.display_name||'Team member'}))
 const namedChoices=await withLoanOfficerTeamNames(db,choices)
 const owner=choices.find(w=>w.id===access.workspaceId)?.owner_user_id
 const profile=owner?await db.from('toolbox_profiles').select('full_name,company,nmls,company_nmls,phone,email,website,license_state,license_number,tagline,disclosure,logo_url,headshot_url').eq('user_id',owner).maybeSingle():null
 if(profile?.error)return NextResponse.json({error:'Could not load team branding'},{status:500})
 return NextResponse.json({workspaceId:access.workspaceId,role:access.role,teamMembers,viewerId:viewer.user.id,workspaces:namedChoices,profile:profile?.data??null,loans:loans.data??[],activity:(logs.data??[]).map(e=>({...e,can_delete:access.role!=='viewer'&&(access.owner||e.author_user_id===viewer.user.id)}))},{headers:{'Cache-Control':'no-store'}})
}
export async function POST(req:Request){
 const viewer=await getViewer()
 if(!viewer)return NextResponse.json({error:'Sign in required'},{status:401})
 const body=await req.json().catch(()=>null)
 if(!body||typeof body!=='object'||Array.isArray(body))return NextResponse.json({error:'Invalid request'},{status:400})
 const db=createAdminClient(),access=await resolveAccess(db,viewer.user.id,body.workspaceId)
 if(access==='missing')return schemaUnavailable()
 if(!access)return NextResponse.json({error:'No authorized pipeline workspace'},{status:403})
 if(!access.owner&&access.role==='viewer')return NextResponse.json({error:'View-only access'},{status:403})
 const now=new Date().toISOString()
 if(body.action==='quick_update'){
  if(!uuid(body.loanId)||!body.patch||typeof body.patch!=='object'||Array.isArray(body.patch))return NextResponse.json({error:'Invalid quick update'},{status:400})
  const patch:Record<string,unknown>={}
  const entries=Object.entries(body.patch)
  if(!entries.length||entries.length>4)return NextResponse.json({error:'Invalid quick update'},{status:400})
  for(const [key,value] of entries){
   if(key==='status'){if(typeof value!=='string'||!statuses.includes(value))return NextResponse.json({error:'Invalid status'},{status:400});patch[key]=value}
   else if(key==='closing'||key==='contingency_removal'||key==='lock_exp'){const parsed=date(value);if(parsed===undefined)return NextResponse.json({error:'Invalid date'},{status:400});patch[key]=parsed}
   else if(key==='locked'){if(typeof value!=='boolean')return NextResponse.json({error:'Invalid lock status'},{status:400});patch[key]=value;if(!value)patch.lock_exp=null}
   else return NextResponse.json({error:'Field not available for quick editing'},{status:400})
  }
  if(patch.locked===false)patch.lock_exp=null
  let update=db.from('toolbox_pipeline_loans').update({...patch,updated_by:viewer.user.id,updated_at:now}).eq('workspace_id',access.workspaceId).eq('id',body.loanId)
  if(patch.status==='Cancelled')update=update.neq('status','Funded')
  const {data,error}=await update.select('*').maybeSingle()
  if(error)return NextResponse.json({error:'Could not save quick update'},{status:500})
  return data?NextResponse.json({ok:true,loan:data}):NextResponse.json({error:patch.status==='Cancelled'?'Loan not found or already funded':'Loan not found'},{status:404})
 }
 if(body.action==='save'){
  const parsed=parseLoan(body.loan)
  if(!parsed)return NextResponse.json({error:'Invalid loan fields'},{status:400})
  for(const [field,role] of [['processor_user_id','processor'],['loa_user_id','assistant']] as const){
   const value=body.loan[field]
   if(value===undefined)continue
   if(value===null||value===''){parsed[field]=null;if(role==='processor')parsed.processor='';continue}
   if(!uuid(value))return NextResponse.json({error:'Invalid team assignment'},{status:400})
   const member=await db.from('toolbox_team_memberships').select('role,module_keys,display_name').eq('workspace_id',access.workspaceId).eq('user_id',value).maybeSingle()
   if(member.error||member.data?.role!==role||!member.data?.module_keys?.includes('pipeline'))return NextResponse.json({error:'Assigned person must be authorized for Loan Pilot on this team'},{status:400})
   parsed[field]=value
   if(role==='processor')parsed.processor=member.data.display_name||'Team member'
  }
  if(body.loanId){
   if(!uuid(body.loanId))return NextResponse.json({error:'Invalid loan ID'},{status:400})
   let update=db.from('toolbox_pipeline_loans').update({...parsed,updated_by:viewer.user.id,updated_at:now}).eq('workspace_id',access.workspaceId).eq('id',body.loanId)
   if(parsed.status==='Cancelled')update=update.neq('status','Funded')
   const {data,error}=await update.select('id').maybeSingle()
   if(error)return NextResponse.json({error:'Could not update loan'},{status:500})
   return data?NextResponse.json({ok:true}):NextResponse.json({error:parsed.status==='Cancelled'?'Loan not found or already funded':'Loan not found'},{status:404})
  }
  const {error}=await db.from('toolbox_pipeline_loans').insert({...parsed,workspace_id:access.workspaceId,created_by:viewer.user.id,updated_by:viewer.user.id,updated_at:now})
  if(error)return NextResponse.json({error:'Could not create loan'},{status:500})
  return NextResponse.json({ok:true})
 }
 if(body.action==='agent_report'){
  if(!uuid(body.loanId)||typeof body.content!=='string'||body.content.length>2200||typeof body.generated!=='boolean')return NextResponse.json({error:'Invalid agent update'},{status:400})
  const patch={agent_update:body.content,...(body.generated?{agent_report_generated_at:now}:{})}
  const {data,error}=await db.from('toolbox_pipeline_loans').update(patch).eq('workspace_id',access.workspaceId).eq('id',body.loanId).select('id').maybeSingle()
  if(error)return NextResponse.json({error:'Could not save agent update'},{status:500})
  return data?NextResponse.json({ok:true}):NextResponse.json({error:'Loan not found'},{status:404})
 }
 if(body.action==='delete_note'){
  if(!uuid(body.noteId)||!uuid(body.loanId))return NextResponse.json({error:'Invalid note ID'},{status:400})
  let q=db.from('toolbox_pipeline_activity').delete().eq('workspace_id',access.workspaceId).eq('loan_id',body.loanId).eq('id',body.noteId)
  if(!access.owner)q=q.eq('author_user_id',viewer.user.id)
  const {data,error}=await q.select('id').maybeSingle()
  if(error)return NextResponse.json({error:'Could not delete note'},{status:500})
  return data?NextResponse.json({ok:true}):NextResponse.json({error:'Note not found or not authorized'},{status:404})
 }
 if(body.action==='note'){
  if(!uuid(body.loanId)||typeof body.content!=='string'||!body.content.trim()||body.content.trim().length>4000)return NextResponse.json({error:'Invalid note'},{status:400})
  const {data:loan}=await db.from('toolbox_pipeline_loans').select('id').eq('workspace_id',access.workspaceId).eq('id',body.loanId).maybeSingle()
  if(!loan)return NextResponse.json({error:'Loan not found'},{status:404})
  const {error}=await db.from('toolbox_pipeline_activity').insert({workspace_id:access.workspaceId,loan_id:loan.id,author_user_id:viewer.user.id,author_name:viewer.user.email||'Team Member',content:body.content.trim(),created_at:now})
  if(error)return NextResponse.json({error:'Could not post note'},{status:500})
  await db.from('toolbox_pipeline_loans').update({updated_by:viewer.user.id,updated_at:now}).eq('id',loan.id).eq('workspace_id',access.workspaceId)
  return NextResponse.json({ok:true})
 }
 const closeoutFields=['closeout_crm','closeout_home_report','closeout_strike_price','closeout_call_list'] as const
 if(body.action==='closeout_check'||body.action==='closeout_finalize'||body.action==='closeout_reopen'){
  if(!uuid(body.loanId))return NextResponse.json({error:'Invalid loan ID'},{status:400})
  const patch:Record<string,unknown>={updated_by:viewer.user.id,updated_at:now}
  if(body.action==='closeout_check'){
   if(!closeoutFields.includes(body.field)||typeof body.checked!=='boolean')return NextResponse.json({error:'Invalid closeout checkpoint'},{status:400})
   patch[body.field]=body.checked
  }else if(body.action==='closeout_finalize'){
   patch.closeout_finalized_at=now;patch.closeout_finalized_by=viewer.user.id
  }else{patch.closeout_finalized_at=null;patch.closeout_finalized_by=null}
  let q=db.from('toolbox_pipeline_loans').update(patch).eq('id',body.loanId).eq('workspace_id',access.workspaceId).eq('status','Funded')
  q=body.action==='closeout_reopen'?q.not('closeout_finalized_at','is',null):q.is('closeout_finalized_at',null)
  if(body.action==='closeout_finalize')for(const field of closeoutFields)q=q.eq(field,true)
  const {data,error}=await q.select('id').maybeSingle()
  if(error)return NextResponse.json({error:'Could not save post-close finalization'},{status:500})
  return data?NextResponse.json({ok:true}):NextResponse.json({error:'Closeout has changed or required checkpoints are incomplete. Refresh and try again.'},{status:409})
 }
 return NextResponse.json({error:'Unknown action'},{status:400})
}
