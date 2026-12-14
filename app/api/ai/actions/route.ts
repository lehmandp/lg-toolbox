import {NextResponse} from 'next/server'
import {createClient,createAdminClient} from '@/lib/supabase/server'
import {hasToolboxAiAccess} from '@/lib/ai/access'
import {publicProposal} from '@/lib/ai/realtor-call'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
async function owner(){const db=await createClient();const {data:{user}}=await db.auth.getUser();return user&&await hasToolboxAiAccess(user.id)?user.id:null}
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export async function GET(req:Request){
 const uid=await owner();if(!uid)return reply({error:'AI access required'},403)
 const id=new URL(req.url).searchParams.get('conversationId');if(!uuid(id))return reply({error:'Invalid conversation'},400)
 const {data,error}=await createAdminClient().from('toolbox_ai_actions').select('id,actions,status,created_at,result').eq('user_id',uid).eq('conversation_id',id).order('created_at',{ascending:true}).limit(100)
 return error?reply({error:'Actions unavailable'},503):reply({proposals:(data??[]).map(publicProposal)})
}
export async function POST(req:Request){
 const uid=await owner();if(!uid)return reply({error:'AI access required'},403)
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const b=await req.json().catch(()=>null)
 if(!b||!uuid(b.id)||!['approve','cancel'].includes(b.decision))return reply({error:'Invalid decision'},400)
 const {data,error}=await createAdminClient().rpc('toolbox_execute_ai_actions',{p_user:uid,p_id:b.id,p_cancel:b.decision==='cancel'})
 if(error)return reply({error:'No updates confirmed. Proposal may be expired, changed or unavailable. Refresh its status before retrying.'},409)
 return reply(data)
}
