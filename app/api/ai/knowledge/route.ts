import {NextResponse} from 'next/server'
import {createClient,createAdminClient} from '@/lib/supabase/server'
import {hasToolboxAiAccess} from '@/lib/ai/access'
import {cleanKnowledge} from '@/lib/ai/knowledge-types'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
async function owner(){const db=await createClient(),{data:{user}}=await db.auth.getUser();return user&&await hasToolboxAiAccess(user.id)?user.id:null}
const selection='id,kind,title,category,content,updated_at'
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export async function GET(){
 const uid=await owner();if(!uid)return reply({error:'AI access required'},403)
 const {data,error}=await createAdminClient().from('toolbox_ai_knowledge').select(selection).eq('user_id',uid).order('updated_at',{ascending:false}).limit(100)
 return error?reply({error:'Knowledge unavailable'},503):reply({entries:data??[]})
}
export async function PUT(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const uid=await owner();if(!uid)return reply({error:'AI access required'},403)
 const b=await req.json().catch(()=>null),entry=cleanKnowledge(b)
 if(!entry)return reply({error:'Title, category and content are required. Maximum 12,000 characters.'},400)
 const db=createAdminClient()
 if(b.id){
  if(!uuid(b.id)||typeof b.updated_at!=='string')return reply({error:'Invalid entry'},400)
  const {data,error}=await db.from('toolbox_ai_knowledge').update({...entry,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('id',b.id).eq('updated_at',b.updated_at).select(selection).maybeSingle()
  return error?reply({error:'Could not update entry'},503):!data?reply({error:'Entry changed or removed. Refresh before editing.'},409):reply({entry:data})
 }
 const {count,error}=await db.from('toolbox_ai_knowledge').select('id',{count:'exact',head:true}).eq('user_id',uid)
 if(error||count===null)return reply({error:'Knowledge unavailable'},503)
 if(count>=100)return reply({error:'Maximum 100 entries. Remove an old entry first.'},409)
 const inserted=await db.from('toolbox_ai_knowledge').insert({user_id:uid,...entry}).select(selection).single()
 return inserted.error?reply({error:'Could not save entry'},503):reply({entry:inserted.data})
}
export async function DELETE(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const uid=await owner();if(!uid)return reply({error:'AI access required'},403)
 const b=await req.json().catch(()=>null)
 if(!uuid(b?.id)||typeof b.updated_at!=='string')return reply({error:'Invalid entry'},400)
 const {data,error}=await createAdminClient().from('toolbox_ai_knowledge').delete().eq('user_id',uid).eq('id',b.id).eq('updated_at',b.updated_at).select('id').maybeSingle()
 return error?reply({error:'Could not remove entry'},503):!data?reply({error:'Entry changed or removed. Refresh first.'},409):reply({removed:true})
}
