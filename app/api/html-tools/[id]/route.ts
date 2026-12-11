import {NextResponse} from 'next/server'
import {getViewer} from '@/lib/auth'
import {createAdminClient} from '@/lib/supabase/server'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const v=await getViewer();if(!v)return reply({error:'Sign in required'},401)
 const {id}=await params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return reply({error:'Tool unavailable'},404)
 const db=createAdminClient()
 const {data:meta,error}=await db.from('toolbox_html_tools').select('live_version').eq('tool_id',id).maybeSingle()
 if(error||!meta?.live_version)return reply({error:'Tool unavailable'},404)
 const {data:version,error:versionError}=await db.from('toolbox_html_tool_versions').select('snapshot').eq('id',meta.live_version).eq('tool_id',id).maybeSingle()
 if(versionError||!version)return reply({error:'Tool unavailable'},404)
 const s=version.snapshot
 if(s.availability!=='all'&&!v.isAdmin)return reply({error:'Tool unavailable'},404)
 const {data:catalog}=await db.from('tools').select('published,tool_url').eq('id',id).maybeSingle()
 if(!catalog||catalog.tool_url!=='/html-tool/'+id||(!catalog.published&&!v.isAdmin))return reply({error:'Tool unavailable'},404)
 return reply({name:s.name,html:s.html})
}
