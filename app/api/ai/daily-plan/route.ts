import {NextResponse} from 'next/server'
import {getViewer} from '@/lib/auth'
import {hasToolboxAiAccess} from '@/lib/ai/access'
import {createAdminClient} from '@/lib/supabase/server'
import {businessSnapshot} from '@/lib/ai/business-snapshot'
import {localCalendar} from '@/lib/ai/local-calendar'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
async function owner(){const v=await getViewer();return v&&await hasToolboxAiAccess(v.user.id)?v.user.id:null}
const sources=['Originator Engine','Realtor Prospector','Pipeline Manager','Post Close Manager','Tasks & Projects','Personal']
type Item={id:string;title:string;source:string;done:boolean}
function valid(x:unknown):x is Item[]{
 if(!Array.isArray(x)||x.length>40)return false
 const ids=new Set<string>()
 for(const i of x){if(!i||typeof i.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(i.id)||ids.has(i.id)||typeof i.title!=='string'||!i.title.trim()||i.title.length>300||!sources.includes(i.source)||typeof i.done!=='boolean')return false;ids.add(i.id)}
 return true
}
export async function GET(req:Request){
 const uid=await owner();if(!uid)return reply({error:'Loan officer AI access required'},403)
 const zone=new URL(req.url).searchParams.get('zone')||'UTC'
 try{const snapshot=await businessSnapshot(uid,zone.slice(0,100));const {data,error}=await createAdminClient().from('toolbox_daily_plans').select('items,revision,updated_at').eq('user_id',uid).eq('plan_date',snapshot.calendar.date).maybeSingle()
 if(error)return reply({error:'Daily Plan unavailable'},503)
 return reply({snapshot,plan:data??{items:[],revision:0,updated_at:null}})
 }catch{return reply({error:'Business data unavailable'},503)}
}
export async function PUT(req:Request){
 const uid=await owner();if(!uid)return reply({error:'Loan officer AI access required'},403)
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const b=await req.json().catch(()=>null)
 if(!b||typeof b.zone!=='string'||b.zone.length>100||b.date!==localCalendar(b.zone).date||!Number.isInteger(b.revision)||b.revision<0||b.revision>2147483645||!valid(b.items))return reply({error:'Invalid plan or date changed. Refresh the workspace.'},400)
 const db=createAdminClient(),revision=b.revision+1,updated_at=new Date().toISOString()
 const items=b.items.map((i:Item)=>({id:i.id,title:i.title.trim(),source:i.source,done:i.done}))
 if(b.revision===0){const {error}=await db.from('toolbox_daily_plans').insert({user_id:uid,plan_date:b.date,items,revision,updated_at});if(error)return reply({error:error.code==='23505'?'Another tab saved a plan. Refresh before editing.':'Could not save plan'},error.code==='23505'?409:503)}
 else{const {data,error}=await db.from('toolbox_daily_plans').update({items,revision,updated_at}).eq('user_id',uid).eq('plan_date',b.date).eq('revision',b.revision).select('revision').maybeSingle();if(error)return reply({error:'Could not save plan'},503);if(!data)return reply({error:'Another tab saved a newer plan. Refresh before editing.'},409)}
 return reply({revision,updated_at})
}
