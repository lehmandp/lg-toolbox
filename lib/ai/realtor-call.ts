import 'server-only'
import {createAdminClient} from '@/lib/supabase/server'
export async function prepareRealtorCall(uid:string,x:any,today:string){
 if(typeof x.name!=='string'||!x.name.trim()||x.name.length>200||x.date!==today||typeof x.outcome!=='string')throw Error('Give the Realtor’s full name, today’s call outcome, and any notes.')
 const db=createAdminClient()
 const {data,error}=await db.from('toolbox_realtor_prospector').select('store,revision').eq('user_id',uid).maybeSingle()
 if(error||!data||!Array.isArray(data.store?.people))throw Error('Open Realtor Prospector and confirm your records are saved.')
 const matches=data.store.people.filter((p:any)=>typeof p.name==='string'&&p.name.trim().toLowerCase()===x.name.trim().toLowerCase()&&(!x.company||String(p.company??'').trim().toLowerCase()===String(x.company).trim().toLowerCase()))
 if(matches.length!==1)throw Error('No unique Realtor match. Use the exact saved full name and company.')
 const p=matches[0],service=p.stage==='Account'
 if(['Meeting scheduled','Post-meeting follow-up','Not pursuing'].includes(p.stage))throw Error('Use the native app for meeting outcomes or conversion follow-up.')
 const allowed=service?['Connected','Detailed voicemail left','Referral received','Meeting / invitation accepted']:['Connected — follow up','Left message / no answer','Meeting pending','Meeting scheduled']
 if(!allowed.includes(x.outcome))throw Error('Specify a supported call outcome for this relationship.')
 const kinds=['Leads','Pre-approvals','Go-To Conversation','Invitation','Other']
 if(service&&!kinds.includes(x.kind))throw Error('Specify the AE conversation type.')
 const date=(v:any)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v
 const days=Number(service?data.store.strategy?.levels?.[(p.level||3)-1]?.days:data.store.strategy?.prospectDays)
 if(!Number.isInteger(days)||days<1||days>3650)throw Error('Check the saved follow-up cadence.')
 const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);const normalNext=d.toISOString().slice(0,10)
 const note=typeof x.note==='string'?x.note.slice(0,1500):''
 const topic=service&&x.kind==='Go-To Conversation'&&data.store.topicDate===today?String(data.store.topic??'').slice(0,1000):''
 const replacement={...p,history:[...p.history,{date:today,outcome:x.outcome,note,kind:service?x.kind:'Prospecting',topic}]}
 if(service){replacement.last=today;replacement.next=normalNext;if(x.outcome==='Referral received')replacement.leads=Number(p.leads||0)+1}
 else{
  if(x.outcome==='Meeting scheduled'&&(!date(x.meeting)||x.meeting<today||typeof x.meetingTime!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.meetingTime)))throw Error('A verified meeting date and time are required.')
  if(x.next&&(!date(x.next)||x.next<today))throw Error('Specify a valid follow-up date.')
  replacement.stage=['Meeting pending','Meeting scheduled'].includes(x.outcome)?x.outcome:p.stage==='Meeting pending'?'Meeting pending':'Outreach started'
  replacement.meeting=x.outcome==='Meeting scheduled'?x.meeting:''
  replacement.meetingTime=x.outcome==='Meeting scheduled'?x.meetingTime:''
  replacement.next=replacement.stage==='Meeting pending'?'':replacement.stage==='Meeting scheduled'?replacement.meeting:x.next||normalNext
 }
 return {type:'realtor_call',title:p.name,company:p.company,personId:p.id,revision:data.revision,date:today,outcome:x.outcome,kind:service?x.kind:'Prospecting',note,topic,next:replacement.next,stage:replacement.stage,meeting:replacement.meeting??'',meetingTime:replacement.meetingTime??'',referralAdded:service&&x.outcome==='Referral received',replacement}
}
export function publicProposal(p:any){return {...p,actions:p.actions.map((a:any)=>{const {replacement,revision,personId,...visible}=a;return visible})}}
