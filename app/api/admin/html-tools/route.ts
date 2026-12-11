import {NextResponse} from 'next/server'
import {requireAdmin} from '@/lib/admin-guard'
import {createAdminClient} from '@/lib/supabase/server'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}})
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
const categories=['Calculator','Business Planning','Qualification','Database / CRM','Marketing','Income','Planning','Other']
export async function GET(req:Request){
 const guard=await requireAdmin();if('response' in guard)return guard.response
 const db=createAdminClient(),id=new URL(req.url).searchParams.get('id')
 if(id){
  if(!uuid(id))return reply({error:'Invalid tool'},400)
  const [tool,history]=await Promise.all([db.from('toolbox_html_tools').select('*').eq('tool_id',id).maybeSingle(),db.from('toolbox_html_tool_versions').select('id,created_at').eq('tool_id',id).order('created_at',{ascending:false}).limit(100)])
  if(tool.error||history.error)return reply({error:'Unable to load tool'},503)
  if(!tool.data)return reply({error:'Tool not found'},404)
  return reply({tool:tool.data,history:history.data})
 }
 const {data,error}=await db.from('toolbox_html_tools').select('tool_id,live_version,updated_at')
 return error?reply({error:'Unable to load HTML tools'},503):reply({tools:data})
}
export async function POST(req:Request){
 const guard=await requireAdmin();if('response' in guard)return guard.response
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const raw=await req.text();if(new TextEncoder().encode(raw).length>3400000)return reply({error:'File is too large. Limit 3 MB of HTML.'},413)
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Invalid request'},400)}
 if(!b||!['save','publish','unpublish','restore'].includes(b.action)||(b.id!=null&&!uuid(b.id)))return reply({error:'Invalid request'},400)
 if(['restore','unpublish'].includes(b.action)&&!uuid(b.id))return reply({error:'Tool required'},400)
 if(b.action==='restore'&&!uuid(b.version))return reply({error:'Invalid version'},400)
 let snapshot=null
 if(['save','publish'].includes(b.action)){
  const d=b.draft
  if(!d||typeof d.name!=='string'||!d.name.trim()||d.name.length>150||typeof d.description!=='string'||d.description.length>2000||!categories.includes(d.category)||!['all','admin'].includes(d.availability)||typeof d.html!=='string'||!d.html.trim()||new TextEncoder().encode(d.html).length>3000000)return reply({error:'Enter name, category, access and nonempty HTML (up to 3 MB).'},400)
  snapshot={name:d.name.trim(),description:d.description.trim(),category:d.category,availability:d.availability,html:d.html}
 }
 const {data,error}=await createAdminClient().rpc('toolbox_manage_html_tool',{p_action:b.action,p_tool_id:b.id??null,p_snapshot:snapshot,p_version_id:b.version??null,p_actor:guard.user.id})
 if(error){console.error('[html-tools] action failed',error.code);return reply({error:'Unable to complete action. Your existing published version has not been changed.'},503)}
 return reply({id:data})
}
