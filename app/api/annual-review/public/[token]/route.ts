import {NextResponse} from 'next/server'
import {createAdminClient} from '@/lib/supabase/server'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}})
type Context={params:Promise<{token:string}>}
const valid=(t:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)
function expandToken(token:string){
 if(valid(token))return token
 if(!/^[A-Za-z0-9_-]{22}$/.test(token))return null
 const bytes=Buffer.from(token,'base64url')
 if(bytes.length!==16||bytes.toString('base64url')!==token)return null
 const hex=bytes.toString('hex')
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}
async function owner(code:string){const token=expandToken(code);if(!token)return null;const {data}=await createAdminClient().from('toolbox_review_forms').select('user_id').eq('token',token).maybeSingle();return data?.user_id??null}
export async function GET(_req:Request,ctx:Context){
 const uid=await owner((await ctx.params).token);if(!uid)return reply({error:'Form not found'},404)
 const {data,error}=await createAdminClient().from('toolbox_profiles').select('full_name,company,nmls,company_nmls,logo_url,headshot_url,branding_default,disclosure,phone,email,website,license_state,license_number,business_address,tagline').eq('user_id',uid).maybeSingle()
 return error?reply({error:'Branding unavailable'},503):reply({profile:data??{}})
}
const allowed=new Set('fullName email property residence lifeChanges lifeChangeNotes homeSatisfaction homeChallenges paymentChange insuranceReview ownershipIssues expenseNotes mortgageGoal strikeTarget strikeCustom mortgageOpportunities payoff mortgageQuestions valueAwareness cma improvements improvementNotes equityPlans equityNotes moveTimeline futurePlans currentHomeDisposition futurePlanningHelp professionalNeeds recommendProfessional professionalInfo professionalEmail professionalPhone referrals otherQuestions delivery'.split(' '))
export async function POST(req:Request,ctx:Context){
 const uid=await owner((await ctx.params).token);if(!uid)return reply({error:'Form not found'},404)
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403)
 const raw=await req.text();if(raw.length>32000)return reply({error:'Submission too large'},413)
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Invalid submission'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b)||b.website_fax)return reply({error:'Invalid submission'},400)
 const answers:Record<string,string|string[]>={}
 for(const [k,v] of Object.entries(b)){if(!allowed.has(k))continue;if(typeof v==='string'&&v.length<=2500)answers[k]=v.trim();else if(Array.isArray(v)&&v.length<=12&&v.every(x=>typeof x==='string'&&x.length<=250))answers[k]=v;else return reply({error:'Invalid answer'},400)}
 if(typeof answers.fullName!=='string'||!answers.fullName||answers.fullName.length>200||typeof answers.email!=='string'||!/^\S+@\S+\.\S+$/.test(answers.email)||answers.email.length>254)return reply({error:'Name and valid email required'},400)
 const db=createAdminClient()
 const {count,error:rateError}=await db.from('toolbox_review_responses').select('id',{count:'exact',head:true}).eq('user_id',uid).gte('created_at',new Date(Date.now()-60000).toISOString())
 if(rateError)return reply({error:'Unable to submit'},503)
 if((count??0)>=15)return reply({error:'Please try again shortly'},429)
 const {error}=await db.from('toolbox_review_responses').insert({user_id:uid,answers})
 return error?reply({error:'Unable to submit. Please contact your loan officer.'},503):reply({ok:true})
}
