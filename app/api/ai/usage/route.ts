import {NextResponse} from 'next/server'
import {createClient,createAdminClient} from '@/lib/supabase/server'
import {hasToolboxAiAccess} from '@/lib/ai/access'
import {readAIUsage} from '@/lib/ai/usage'
const reply=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
async function owner(){const db=await createClient(),{data:{user}}=await db.auth.getUser();return user&&await hasToolboxAiAccess(user.id)?user.id:null}
export async function GET(){const id=await owner();if(!id)return reply({error:'Loan officer AI access required'},403);try{return reply(await readAIUsage(id))}catch{return reply({error:'Usage unavailable'},503)}}
export async function PUT(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const id=await owner();if(!id)return reply({error:'Loan officer AI access required'},403)
 const b=await req.json().catch(()=>null)
 if(!Number.isInteger(b?.monthlyBudgetCents)||b.monthlyBudgetCents<100||b.monthlyBudgetCents>1000000||typeof b.pauseResearch!=='boolean')return reply({error:'Budget must be between $1 and $10,000.'},400)
 const {error}=await createAdminClient().from('toolbox_ai_budgets').upsert({user_id:id,monthly_budget_cents:b.monthlyBudgetCents,pause_research:b.pauseResearch},{onConflict:'user_id'})
 if(error)return reply({error:'Could not save budget'},503)
 try{return reply(await readAIUsage(id))}catch{return reply({error:'Budget saved; usage unavailable'},503)}
}
