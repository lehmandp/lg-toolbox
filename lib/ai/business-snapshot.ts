import 'server-only'
import {createAdminClient} from '@/lib/supabase/server'
import {localCalendar} from '@/lib/ai/local-calendar'
import {DEFAULT_SETTINGS,type WeeklyCloseout} from '@/components/originator-engine/storage'
import {dateAt,scheduleForDay} from '@/lib/ai/planning-context'

export async function businessSnapshot(uid:string,zone:string,requestedDate?:string){
 const db=createAdminClient(),calendar=localCalendar(zone),day=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].indexOf(calendar.weekday)
 const keys=['mon','tue','wed','thu','fri']
 const targetDate=requestedDate??calendar.date
 const targetWeekStart=dateAt(targetDate,-((new Date(targetDate+'T12:00:00Z').getUTCDay()+6)%7))
 const horizon=new Date(targetDate+'T12:00:00Z');horizon.setUTCDate(horizon.getUTCDate()+7);const through=horizon.toISOString().slice(0,10)
 const [settings,activity,realtors,tasks,projects,team,reviews]=await Promise.all([
 db.from('originator_engine_settings').select('settings').eq('user_id',uid).maybeSingle(),
 db.from('originator_engine_activity_entries').select('metrics').eq('user_id',uid).gte('activity_date',targetWeekStart).lte('activity_date',calendar.date).limit(1000),
 db.from('toolbox_realtor_prospector').select('store').eq('user_id',uid).maybeSingle(),
 db.from('toolbox_tasks').select('id,title').eq('user_id',uid).eq('done',false).limit(500),
 db.from('toolbox_projects').select('id,title,category,impact,speed').eq('user_id',uid).eq('done',false).limit(500),
 db.from('toolbox_team_workspaces').select('id').eq('owner_user_id',uid).maybeSingle(),
 db.from('toolbox_review_responses').select('id',{count:'exact',head:true}).eq('user_id',uid).is('read_at',null).is('archived_at',null)
 ])
 const resolved={...DEFAULT_SETTINGS,...(settings.data?.settings??{})}
 const prefix=keys[day]
 const totals:Record<string,number>={}
 for(const row of activity.data??[])for(const [k,v] of Object.entries(row.metrics??{}))if(typeof v==='number'&&Number.isFinite(v))totals[k]=(totals[k]??0)+v
 const goals=[['calls','weeklyCalls','Calls'],['face','weeklyFace','Face-to-face'],['bread','weeklyBread','Bread-and-butter activities'],['events','weeklyEvents','Events'],['content','weeklyContent','Content'],['cards','weeklyCards','Cards']].map(([metric,key,label])=>({metric,label,actual:totals[metric]??0,goal:Number(resolved[key as keyof typeof resolved])||0}))
 const n=(v:unknown)=>{const x=Number(v);return Number.isFinite(x)&&x>=0?x:0}
 const year=calendar.date.slice(0,4)
 const opening=resolved.startingProduction
 const openingDate=opening?.asOf??''
 const parsedOpening=new Date(openingDate+'T00:00:00Z')
 const validOpening=openingDate.startsWith(year+'-')&&Number.isFinite(parsedOpening.getTime())&&parsedOpening.toISOString().slice(0,10)===openingDate
 const closeouts=Object.values((resolved.weeklyCloseouts??{}) as Record<string,WeeklyCloseout>).filter(c=>c&&typeof c.weekEnd==='string'&&c.weekEnd.startsWith(year+'-')&&(!validOpening||c.weekStart>openingDate))
 const ytd=closeouts.reduce((a,c)=>({transactions:a.transactions+n(c.transactions),volume:a.volume+n(c.volume),income:a.income+n(c.income)}),{transactions:validOpening?n(opening.transactions):0,volume:validOpening?n(opening.volume):0,income:validOpening?n(opening.income):0})
 const revenuePerLoan=resolved.compType==='flat'?n(resolved.compFlat):n(resolved.avgLoan)*n(resolved.compBps)/10000
 const loansYear=revenuePerLoan>0?n(resolved.annualIncome)/revenuePerLoan:0
 const leadsYear=loansYear/Math.max(.01,n(resolved.conversion)/100)
 const volumeYear=loansYear*n(resolved.avgLoan)
 const businessPlan=settings.error||!settings.data?null:{year,assumptions:{annualIncome:n(resolved.annualIncome),avgLoan:n(resolved.avgLoan),compType:resolved.compType,compBps:n(resolved.compBps),compFlat:n(resolved.compFlat),conversion:n(resolved.conversion),workingWeeks:n(resolved.workingWeeks)},derived:{revenuePerLoan,loansYear,loansMonth:loansYear/12,volumeYear,leadsYear,leadsMonth:leadsYear/12,leadsWeek:leadsYear/Math.max(1,n(resolved.workingWeeks))},production:{ytd,startingThrough:validOpening?openingDate:null,finalizedWeeks:closeouts.length,source:'Starting production plus finalized weekly closeouts; excludes overlapping weeks; not live pipeline or unfinalized production'},monthlyTargets:{newRealtors:n(resolved.monthlyRealtors),newOffices:n(resolved.monthlyOffices),newVips:n(resolved.monthlyVips),gifts:n(resolved.monthlyGifts)},progressPercent:{transactions:loansYear>0?ytd.transactions/loansYear*100:null,volume:volumeYear>0?ytd.volume/volumeYear*100:null,income:n(resolved.annualIncome)>0?ytd.income/n(resolved.annualIncome)*100:null}}
 const schedule=settings.data?.settings?.timeBlocks
 const hours=schedule?.overrides?.[day]??schedule?.standard??null
 const people=Array.isArray(realtors.data?.store?.people)?realtors.data.store.people:[]
 const due=people.filter((p:any)=>p.next&&p.next<=calendar.date&&!['Meeting pending','Meeting scheduled','Post-meeting follow-up','Not pursuing'].includes(p.stage))
 const targetDue=people.filter((p:any)=>typeof p.next==='string'&&p.next&&p.next<=targetDate&&!['Meeting pending','Meeting scheduled','Post-meeting follow-up','Not pursuing'].includes(p.stage))
 const targetMeetings=people.filter((p:any)=>p.stage==='Meeting scheduled'&&p.meeting===targetDate)
 const pipeline=team.data?await db.from('toolbox_pipeline_loans').select('id,status,closing,contingency_removal,lock_exp,closeout_finalized_at').eq('workspace_id',team.data.id).limit(500):null
 const active=(pipeline?.data??[]).filter(p=>!['Funded','Cancelled'].includes(p.status))
 const deadlines=active.flatMap(p=>[['Closing',p.closing],['Contingency removal',p.contingency_removal],['Lock expiration',p.lock_exp]].filter(([,d])=>d&&d<=through).map(([kind,date])=>({loanId:p.id,kind,date}))).sort((a,b)=>String(a.date).localeCompare(String(b.date)))
 return {calendar,asOf:new Date().toISOString(),planning:{targetDate,targetWeekStart,activityThrough:calendar.date,weekNotStarted:targetWeekStart>calendar.date,schedule:settings.error?null:scheduleForDay(settings.data?.settings??{},targetDate),realtor:realtors.error||!realtors.data?null:{dueProspects:targetDue.filter((p:any)=>p.stage!=='Account').length,dueAccounts:targetDue.filter((p:any)=>p.stage==='Account').length,meetings:targetMeetings.length,meetingTimes:targetMeetings.map((p:any)=>typeof p.meetingTime==='string'?p.meetingTime:null),followups:people.filter((p:any)=>p.stage==='Post-meeting follow-up').length},tasksHaveNoDueDates:true,externalCalendarConnected:false},
 originator:settings.error||activity.error?null:{configured:!!settings.data,businessPlan,theme:prefix?String(resolved[(prefix+'Theme') as keyof typeof resolved]??''):'',morning:prefix?String(resolved[(prefix+'Am') as keyof typeof resolved]??''):'',afternoon:prefix?String(resolved[(prefix+'Pm') as keyof typeof resolved]??''):'',hours,sundayPlanning:day===6?schedule?.sundayPlanning??null:null,goals,totals,limited:(activity.data?.length??0)>=1000},
 realtor:realtors.error||!realtors.data?null:{dueProspects:due.filter((p:any)=>p.stage!=='Account').length,dueAccounts:due.filter((p:any)=>p.stage==='Account').length,meetings:people.filter((p:any)=>p.stage==='Meeting scheduled'&&p.meeting===calendar.date).length,todayTopic:realtors.data.store.topicDate===calendar.date?String(realtors.data.store.topic??'').slice(0,1000):null,followups:people.filter((p:any)=>p.stage==='Post-meeting follow-up').length},
 tasks:tasks.error?null:tasks.data??[],projects:projects.error?null:(projects.data??[]).sort((a,b)=>(b.impact+b.speed)-(a.impact+a.speed)),
 pipeline:!pipeline||pipeline.error?null:{active:active.length,deadlines,pendingCloseouts:(pipeline.data??[]).filter(p=>p.status==='Funded'&&!p.closeout_finalized_at).length,limited:(pipeline.data?.length??0)>=500,scope:'Owned team only'},
 annualReview:reviews.error?null:{unread:reviews.count??0}}
}
