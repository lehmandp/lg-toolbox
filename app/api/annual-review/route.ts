import {NextResponse} from 'next/server'
import {resolveModuleAccess} from '@/lib/team/module-access'
import {createAdminClient} from '@/lib/supabase/server'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}})
export async function GET(req:Request){
 const access=await resolveModuleAccess(req,'post-close');if(!access)return reply({error:'Post Close Manager access required'},403)
 const db=createAdminClient(),uid=access.userId
 if(access.role!=='viewer'){
  const {error:init}=await db.from('toolbox_review_forms').upsert({user_id:uid},{onConflict:'user_id',ignoreDuplicates:true})
  if(init)return reply({error:'Could not initialize form'},503)
 }
 const [form,rows]=await Promise.all([db.from('toolbox_review_forms').select('token').eq('user_id',uid).maybeSingle(),db.from('toolbox_review_responses').select('id,answers,created_at,read_at,archived_at').eq('user_id',uid).order('created_at',{ascending:false}).limit(500)])
 if(form.error||rows.error)return reply({error:'Inbox unavailable'},503)
 return reply({token:form.data?.token??'',responses:rows.data})
}
export async function POST(req:Request){
 const access=await resolveModuleAccess(req,'post-close',true);if(!access)return reply({error:'Post Close Manager editing access required'},403)
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const b=await req.json().catch(()=>null)
 if(!b||typeof b.id!=='string'||!['read','unread','archive','restore','delete'].includes(b.action))return reply({error:'Invalid action'},400)
 const db=createAdminClient(),now=new Date().toISOString()
 const query=b.action==='delete'?db.from('toolbox_review_responses').delete():db.from('toolbox_review_responses').update(b.action==='read'?{read_at:now}:b.action==='unread'?{read_at:null}:b.action==='archive'?{archived_at:now,read_at:now}:{archived_at:null})
 const {error,data}=await query.eq('id',b.id).eq('user_id',access.userId).select('id').maybeSingle()
 return error?reply({error:'Could not save'},503):!data?reply({error:'Response not found'},404):reply({ok:true})
}
