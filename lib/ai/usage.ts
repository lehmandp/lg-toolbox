import 'server-only'
import {createAdminClient} from '@/lib/supabase/server'
export const pricingDate='2026-12-13'
const rates:Record<string,[number,number,number]>={'gpt-4.1-mini':[0.4,0.1,1.6],'gpt-6.1-terra':[1,0.05,5]}
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=2147483647?v:0
export async function recordAIUsage(userId:string,category:'internal'|'research',model:string,data:any){
 const u=data?.usage
 const input=count(u?.input_tokens??u?.prompt_tokens),output=count(u?.output_tokens??u?.completion_tokens)
 const cached=Math.min(input,count(u?.input_tokens_details?.cached_tokens??u?.prompt_tokens_details?.cached_tokens))
 const search=category==='research'&&Array.isArray(data?.output)?data.output.filter((o:any)=>o?.type==='web_search_call').length:0
 const r=rates[model]
 const unpriced=!r||!u||!(input+output)?1:0
 const micros=Math.round((r?(input-cached)*r[0]+cached*r[1]+output*r[2]:0)+search*10000)
 try{const {error}=await createAdminClient().rpc('toolbox_record_ai_usage',{p_user:userId,p_category:category,p_input:input,p_output:output,p_search:search,p_micros:micros,p_unpriced:unpriced});if(error)console.warn('AI usage recording failed',error.code)}catch{console.warn('AI usage recording unavailable')}
}
export async function readAIUsage(userId:string){
 const db=createAdminClient(),month=new Date().toISOString().slice(0,7)
 const [budget,usage]=await Promise.all([db.from('toolbox_ai_budgets').select('monthly_budget_cents,pause_research').eq('user_id',userId).maybeSingle(),db.from('toolbox_ai_usage_daily').select('category,requests,input_tokens,output_tokens,search_calls,estimated_micros,unpriced_requests').eq('user_id',userId).gte('usage_date',month+'-01')])
 if(budget.error||usage.error)throw Error('Usage information unavailable')
 const blank=()=>({requests:0,input_tokens:0,output_tokens:0,search_calls:0,estimated_micros:0,unpriced_requests:0})
 const internal=blank(),research=blank()
 for(const row of usage.data??[]){const target=row.category==='research'?research:internal;for(const key of Object.keys(target) as (keyof typeof target)[])target[key]+=Number(row[key]??0)}
 const monthlyBudgetCents=budget.data?.monthly_budget_cents??1500,pauseResearch=budget.data?.pause_research??false
 const totalMicros=internal.estimated_micros+research.estimated_micros
 const percent=totalMicros/(monthlyBudgetCents*10000)*100
 return {month,internal,research,monthlyBudgetCents,pauseResearch,totalMicros,percent,researchPaused:pauseResearch&&(percent>=100||internal.unpriced_requests+research.unpriced_requests>0),pricingDate}
}
