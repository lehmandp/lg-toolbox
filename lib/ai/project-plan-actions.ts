import 'server-only'
import {randomUUID} from 'node:crypto'
import {createAdminClient} from '@/lib/supabase/server'
const score=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=10
const title=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max
const category=(v:unknown)=>v==='Business'||v==='Personal'
export async function prepareProject(uid:string,x:any){
 const db=createAdminClient()
 if(x.type==='create_project'){
  if(!title(x.title,180)||!category(x.category)||!score(x.impact)||!score(x.speed))throw Error('Project needs a title, category, impact and speed.')
  return {type:x.type,title:x.title.trim(),category:x.category,impact:x.impact,speed:x.speed}
 }
 if(!Number.isSafeInteger(x.id)||x.id<=0)throw Error('Choose an existing project.')
 const {data,error}=await db.from('toolbox_projects').select('id,title,category,impact,speed,done,updated_at').eq('user_id',uid).eq('id',x.id).maybeSingle()
 if(error||!data||data.done)throw Error('Project unavailable or complete.')
 const p=x.type==='complete_project'?data:{...data,title:x.title??data.title,category:x.category??data.category,impact:x.impact??data.impact,speed:x.speed??data.speed}
 if(!title(p.title,180)||!category(p.category)||!score(p.impact)||!score(p.speed))throw Error('Invalid project details.')
 return {type:x.type,id:data.id,title:p.title.trim(),category:p.category,impact:p.impact,speed:p.speed,expectedUpdatedAt:data.updated_at,before:{title:data.title,category:data.category,impact:data.impact,speed:data.speed}}
}
const sources=['Originator Engine','Realtor Prospector','Pipeline Manager','Post Close Manager','Tasks & Projects','Personal']
type Item={id:string;title:string;source:string;done:boolean}
export async function prepareDailyPlan(uid:string,x:any,today:string){
 if(x.date!==today||!Array.isArray(x.changes)||!x.changes.length||x.changes.length>40)throw Error('Specify today’s plan changes.')
 const db=createAdminClient()
 const {data,error}=await db.from('toolbox_daily_plans').select('items,revision').eq('user_id',uid).eq('plan_date',today).maybeSingle()
 if(error)throw Error('Daily plan unavailable.')
 const old:Item[]=data?.items??[]
 const items=old.map(i=>({...i}))
 const summary:string[]=[]
 for(const change of x.changes){
  if(change.op==='add'){
   if(!title(change.title,300)||!sources.includes(change.source))throw Error('Invalid commitment.')
   items.push({id:randomUUID(),title:change.title.trim(),source:change.source,done:false})
   summary.push('Add: '+change.title.trim())
  }else{
   const i=items.findIndex(i=>i.id===change.itemId)
   if(i<0)throw Error('Commitment no longer exists.')
   const item=items[i]
   if(change.op==='complete'||change.op==='reopen'){item.done=change.op==='complete';summary.push((item.done?'Complete: ':'Reopen: ')+item.title)}
   else if(change.op==='remove'){summary.push('Remove: '+item.title);items.splice(i,1)}
   else if(change.op==='edit'){if(!title(change.title,300))throw Error('Invalid commitment title.');summary.push('Rename: '+item.title+' → '+change.title.trim());item.title=change.title.trim()}
   else if(change.op==='move'){if(!Number.isInteger(change.position)||change.position<1||change.position>items.length)throw Error('Invalid priority position.');items.splice(i,1);items.splice(change.position-1,0,item);summary.push('Move to #'+change.position+': '+item.title)}
   else throw Error('Unknown commitment change.')
  }
 }
 if(items.length>40)throw Error('Maximum 40 commitments.')
 return {type:'save_daily_plan',date:today,revision:data?.revision??0,items,summary}
}
