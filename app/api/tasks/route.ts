import {NextResponse} from 'next/server'
import {createClient} from '@/lib/supabase/server'
import {hasToolboxAiAccess} from '@/lib/ai/access'

const fail=(message:string,status=400)=>NextResponse.json({error:message},{status})
const safeId=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0
const safeTask=(v:unknown):v is {id:number;title:string;done:boolean}=>{
 if(!v||typeof v!=='object'||Array.isArray(v))return false
 const x=v as Record<string,unknown>
 return safeId(x.id)&&typeof x.title==='string'&&x.title.trim().length>0&&x.title.trim().length<=240&&typeof x.done==='boolean'
}
const safeProject=(v:unknown):v is {id:number;title:string;category:'Business'|'Personal';impact:number;speed:number;done:boolean}=>{
 if(!v||typeof v!=='object'||Array.isArray(v))return false
 const x=v as Record<string,unknown>
 return safeId(x.id)&&typeof x.title==='string'&&x.title.trim().length>0&&x.title.trim().length<=180&&(x.category==='Business'||x.category==='Personal')&&Number.isInteger(x.impact)&&Number(x.impact)>=1&&Number(x.impact)<=10&&Number.isInteger(x.speed)&&Number(x.speed)>=1&&Number(x.speed)<=10&&typeof x.done==='boolean'
}
async function authorized(){
 const db=await createClient()
 const {data:{user}}=await db.auth.getUser()
 if(!user)return null
 if(!await hasToolboxAiAccess(user.id))return null
 return {db,user}
}
export async function GET(){
 const context=await authorized()
 if(!context)return fail('Loan Officer sign-in required',403)
 const {db,user}=context
 const [tasks,projects]=await Promise.all([
  db.from('toolbox_tasks').select('id,title,done').eq('user_id',user.id).order('created_at',{ascending:false}).limit(500),
  db.from('toolbox_projects').select('id,title,category,impact,speed,done').eq('user_id',user.id).order('created_at',{ascending:false}).limit(500)
 ])
 if(tasks.error||projects.error)return fail('Cloud tasks are temporarily unavailable.',503)
 return NextResponse.json({userId:user.id,tasks:tasks.data??[],projects:projects.data??[]},{headers:{'Cache-Control':'no-store'}})
}
export async function POST(req:Request){
 const context=await authorized()
 if(!context)return fail('Loan Officer sign-in required',403)
 const {db,user}=context
 const body=await req.json().catch(()=>null)
 if(!body||typeof body!=='object'||Array.isArray(body))return fail('Invalid request')
 const action=body.action
 if(action==='saveTask'){
  if(!safeTask(body.task))return fail('Invalid task')
  const task=body.task
  const {error}=await db.from('toolbox_tasks').upsert({user_id:user.id,id:task.id,title:task.title.trim(),done:task.done,updated_at:new Date().toISOString()},{onConflict:'user_id,id'})
  return error?fail('Could not save task',500):NextResponse.json({ok:true})
 }
 if(action==='saveProject'){
  if(!safeProject(body.project))return fail('Invalid project')
  const p=body.project
  const {error}=await db.from('toolbox_projects').upsert({user_id:user.id,id:p.id,title:p.title.trim(),category:p.category,impact:p.impact,speed:p.speed,done:p.done,updated_at:new Date().toISOString()},{onConflict:'user_id,id'})
  return error?fail('Could not save project',500):NextResponse.json({ok:true})
 }
 if(action==='deleteTask'||action==='deleteProject'){
  if(!safeId(body.id))return fail('Invalid record')
  const table=action==='deleteTask'?'toolbox_tasks':'toolbox_projects'
  const {error}=await db.from(table).delete().eq('user_id',user.id).eq('id',body.id)
  return error?fail('Could not delete record',500):NextResponse.json({ok:true})
 }
 if(action==='clearTasks'||action==='clearProjects'){
  const table=action==='clearTasks'?'toolbox_tasks':'toolbox_projects'
  const {error}=await db.from(table).delete().eq('user_id',user.id).eq('done',true)
  return error?fail('Could not clear completed records',500):NextResponse.json({ok:true})
 }
 if(action==='import'){
  const tasks=body.tasks,projects=body.projects
  if(!Array.isArray(tasks)||!Array.isArray(projects)||tasks.length>100||projects.length>100||!tasks.every(safeTask)||!projects.every(safeProject))return fail('Invalid browser import')
  if(new Set(tasks.map(t=>t.id)).size!==tasks.length||new Set(projects.map(p=>p.id)).size!==projects.length)return fail('Duplicate browser record identifiers')
  if(tasks.length){
   const {error}=await db.from('toolbox_tasks').upsert(tasks.map(t=>({user_id:user.id,id:t.id,title:t.title.trim(),done:t.done})),{onConflict:'user_id,id',ignoreDuplicates:true})
   if(error)return fail('Browser task import failed. Retry safely.',500)
  }
  if(projects.length){
   const {error}=await db.from('toolbox_projects').upsert(projects.map(p=>({user_id:user.id,id:p.id,title:p.title.trim(),category:p.category,impact:p.impact,speed:p.speed,done:p.done})),{onConflict:'user_id,id',ignoreDuplicates:true})
   if(error)return fail('Browser project import failed. Retry safely.',500)
  }
  return NextResponse.json({ok:true,importedTasks:tasks.length,importedProjects:projects.length})
 }
 return fail('Unknown action')
}
