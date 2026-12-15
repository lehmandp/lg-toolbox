import {NextResponse} from 'next/server'
import {resolveModuleAccess} from '@/lib/team/module-access'
import {createAdminClient} from '@/lib/supabase/server'
const keys=new Set(['post-close-buyer','post-close-first','post-close-repeat','post-close-day30','post-close-month6','post-close-schedule','post-close-recap','post-close-annual-invitation'])
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})
export async function GET(req:Request){
 const access=await resolveModuleAccess(req,'post-close');if(!access)return reply({error:'Post Close Manager access required'},403)
 const key=new URL(req.url).searchParams.get('key')||''
 if(!keys.has(key))return reply({error:'Unknown template'},400)
 const {data,error}=await createAdminClient().from('toolbox_email_templates').select('subject,html,updated_at').eq('user_id',access.userId).eq('template_key',key).maybeSingle()
 return error?reply({error:'Could not load your saved template'},503):reply({template:data})
}
export async function POST(req:Request){
 const access=await resolveModuleAccess(req,'post-close',true);if(!access)return reply({error:'Post Close Manager editing access required'},403)
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const raw=await req.text();if(raw.length>400000)return reply({error:'Template too large'},413)
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Invalid request'},400)}
 if(!b||!keys.has(b.key)||!['save','revert'].includes(b.action))return reply({error:'Invalid template request'},400)
 const db=createAdminClient()
 if(b.action==='revert'){
  const {error}=await db.from('toolbox_email_templates').delete().eq('user_id',access.userId).eq('template_key',b.key)
  return error?reply({error:'Could not restore original'},503):reply({ok:true})
 }
 if(typeof b.subject!=='string'||!b.subject.trim()||b.subject.length>300||typeof b.html!=='string'||!b.html.trim()||b.html.length>60000)return reply({error:'Subject and body are required; template must be under 60,000 characters'},400)
 const {error}=await db.from('toolbox_email_templates').upsert({user_id:access.userId,template_key:b.key,subject:b.subject,html:b.html,updated_at:new Date().toISOString()},{onConflict:'user_id,template_key'})
 return error?reply({error:'Could not save template'},503):reply({ok:true})
}
