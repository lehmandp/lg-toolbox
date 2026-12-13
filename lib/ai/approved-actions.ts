import 'server-only'
import {createAdminClient} from '@/lib/supabase/server'
const metricNames=['calls','face','bread','events','content','cards','gifts','newRealtors','newOffices','newVips','leads','deals']
export const actionTool={type:'function',function:{name:'propose_business_updates',description:'Prepare explicit user-requested task creation, task completion, or already completed activity logging for review. Never execute. Do not infer activity counts, task identity or dates. Use only when the latest user message clearly requests recording or changing records.',parameters:{type:'object',properties:{actions:{type:'array',items:{type:'object',properties:{type:{enum:['log_activity','create_task','complete_task']},date:{type:'string'},note:{type:'string'},metrics:{type:'object',properties:Object.fromEntries(metricNames.map(k=>[k,{type:'integer',minimum:1,maximum:1000}])),additionalProperties:false},title:{type:'string'},id:{type:'integer'}},required:['type'],additionalProperties:false},minItems:1,maxItems:10}},required:['actions'],additionalProperties:false}}}
export async function prepareActions(uid:string,chatId:string,raw:unknown,today:string){
 const db=createAdminClient()
 const b=raw as any
 if(!b||!Array.isArray(b.actions)||!b.actions.length||b.actions.length>10)throw Error('Invalid proposed actions')
 const actions:any[]=[]
 const used=new Set<number>()
 for(const x of b.actions){
  if(x?.type==='log_activity'){
   if(typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||x.date>today||!Number.isFinite(Date.parse(x.date+'T00:00:00Z'))||new Date(x.date+'T00:00:00Z').toISOString().slice(0,10)!==x.date||Date.parse(today)-Date.parse(x.date)>365*86400000||!x.metrics||typeof x.metrics!=='object'||Array.isArray(x.metrics))throw Error('Invalid activity date or counts')
   const pairs=Object.entries(x.metrics);if(!pairs.length||pairs.some(([k,v])=>!metricNames.includes(k)||typeof v!=='number'||!Number.isInteger(v)||v<1||v>1000))throw Error('Invalid activity counts')
   actions.push({type:x.type,date:x.date,metrics:Object.fromEntries(pairs),note:typeof x.note==='string'?x.note.slice(0,500):''})
  }else if(x?.type==='create_task'){
   if(typeof x.title!=='string'||!x.title.trim()||x.title.trim().length>240)throw Error('Invalid task title')
   actions.push({type:x.type,title:x.title.trim()})
  }else if(x?.type==='complete_task'){
   if(!Number.isSafeInteger(x.id)||x.id<=0||used.has(x.id))throw Error('Choose a specific existing task')
   used.add(x.id)
   const {data,error}=await db.from('toolbox_tasks').select('id,title,done').eq('user_id',uid).eq('id',x.id).maybeSingle()
   if(error||!data||data.done)throw Error('Task unavailable or already complete')
   actions.push({type:x.type,id:data.id,title:data.title})
  }else throw Error('Unsupported action')
 }
 const {data,error}=await db.from('toolbox_ai_actions').insert({user_id:uid,conversation_id:chatId,actions}).select('id,actions,status,created_at').single()
 if(error||!data)throw Error('Could not save proposal')
 return data
}
