import {NextResponse} from 'next/server'
import {resolveModuleAccess} from '@/lib/team/module-access'
import {createAdminClient} from '@/lib/supabase/server'
import {fromRows} from '@/lib/team/realtor-legacy'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET(req:Request){
 const access=await resolveModuleAccess(req,'realtor-partner')
 if(!access)return reply({error:'Realtor Prospector access required'},403)
 const uid=access.userId,db=createAdminClient()
 const {data,error}=await db.from('toolbox_realtor_prospector').select('store,revision').eq('user_id',uid).maybeSingle()
 if(error)return reply({error:'Could not load saved records'},503)
 const scope={owner:uid,delegated:access.viewerId!==uid,readOnly:access.role==='viewer'}
 if(data)return reply({...scope,...data})
 const legacy=await db.from('realtor_relationships').select('*').eq('user_id',uid).order('created_at',{ascending:true})
 if(legacy.error)return reply({error:'Could not load original records'},503)
 return reply({...scope,revision:0,legacy:fromRows(legacy.data??[])})
}
function valid(s:any):boolean{
 if(!s||typeof s!=='object'||Array.isArray(s)||!Array.isArray(s.people)||s.people.length>10000||!s.strategy||!Array.isArray(s.strategy.levels)||s.strategy.levels.length!==4||!Array.isArray(s.strategy.followup)||!Array.isArray(s.strategy.impact)||!Array.isArray(s.topicHistory))return false
 const st=s.strategy
 if(!['pitch','acquisition','ae','marketing'].every(k=>typeof st[k]==='string')||!Number.isFinite(st.prospectDays)||!st.levels.every((l:any)=>l&&typeof l.name==='string'&&typeof l.meeting==='string'&&Number.isFinite(l.days)&&Number.isFinite(l.target))||!st.followup.every((x:any)=>typeof x==='string')||!st.impact.every((r:any)=>Array.isArray(r)&&r.length===6&&r.every(x=>typeof x==='string')))return false
 if(typeof s.topic!=='string'||typeof s.topicDate!=='string')return false
 const ids=new Set()
 for(const p of s.people){
  if(!p||typeof p.id!=='string'||!/^[A-Za-z0-9_-]{1,250}$/.test(p.id)||ids.has(p.id)||typeof p.name!=='string'||!['company','phone','email','stage','notes','next','source','market'].every(k=>typeof p[k]==='string')||!Array.isArray(p.history))return false
  if(p.stage==='Account'&&(!Number.isInteger(p.level)||p.level<1||p.level>4))return false
  if(p.history.some((h:any)=>!h||typeof h.date!=='string'||typeof h.outcome!=='string'))return false
  ids.add(p.id)
 }
 return true
}
export async function PUT(req:Request){
 const access=await resolveModuleAccess(req,'realtor-partner',true);if(!access)return reply({error:'Realtor Prospector editing access required'},403)
 const uid=access.userId
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const raw=await req.text();if(new TextEncoder().encode(raw).length>2900000)return reply({error:'Store too large; export a backup'},413)
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Invalid request'},400)}
 if(!b||!Number.isInteger(b.revision)||b.revision<0||b.revision>2147483645||!valid(b.store))return reply({error:'Invalid records; export a backup before retrying'},400)
 const db=createAdminClient(),revision=b.revision+1
 if(b.revision===0){
  const {error}=await db.from('toolbox_realtor_prospector').insert({user_id:uid,store:b.store,revision})
  if(error)return error.code==='23505'?reply({error:'A saved version already exists. Export your local copy and reload.'},409):reply({error:'Could not initialize saved records'},503)
 }else{
  const {data,error}=await db.from('toolbox_realtor_prospector').update({store:b.store,revision,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('revision',b.revision).select('revision').maybeSingle()
  if(error)return reply({error:'Could not save records'},503)
  if(!data)return reply({error:'Another tab or device saved a newer version. Export your local copy before reloading.'},409)
 }
 return reply({revision})
}
