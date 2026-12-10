'use client'

import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import LoanProgressReport from '@/components/loan-progress-report'

type Status='Submitted'|'Conditionally Approved'|'Resubmitted'|'Clear to Close'|'Docs Out'|'Docs Signed'|'Funded'
type LogEntry={id:string;loanId:string;author:string;createdAt:string;content:string}
type Loan={id:string;borrower:string;amount:number;purpose:'Purchase'|'Refi';loanType:string;processor:string;status:Status;locked:boolean;lockExp:string;submitted:string;approval:string;closing:string;notes:string;contingencyRemoval:string;appraisalOrdered:boolean;appraisalReceived:boolean;titleOrdered:boolean;titleReceived:boolean;termiteReportReceived:boolean;termiteCompletionReceived:boolean;hazardInsuranceOrdered:boolean;hazardInsuranceComplete:boolean;fundedDate:string;handoffComplete?:boolean;handoffAt?:string;handoffBy?:string;updatedAt?:string;updatedBy?:string}
const statuses:Status[]=['Submitted','Conditionally Approved','Resubmitted','Clear to Close','Docs Out','Docs Signed','Funded']
const closed=['Funded']
const loansExample:Loan[]=[
 {id:'example-a',borrower:'Example: VA Purchase',amount:650000,purpose:'Purchase',loanType:'VA',processor:'Processor A',status:'Conditionally Approved',locked:true,lockExp:'2027-01-05',submitted:'2026-12-01',approval:'2026-12-08',closing:'2027-01-12',notes:'Illustrative sample only. Review remaining conditions at the next pipeline meeting.',contingencyRemoval:'2026-12-18',appraisalOrdered:true,appraisalReceived:true,titleOrdered:true,titleReceived:false,termiteReportReceived:false,termiteCompletionReceived:false,hazardInsuranceOrdered:false,hazardInsuranceComplete:false,fundedDate:''},
 {id:'example-b',borrower:'Example: Conventional Purchase',amount:485000,purpose:'Purchase',loanType:'Conventional',processor:'Processor B',status:'Clear to Close',locked:true,lockExp:'2027-01-15',submitted:'2026-12-03',approval:'2026-12-07',closing:'2026-12-29',notes:'Illustrative sample only. Confirm closing package and final figures.',contingencyRemoval:'2026-12-15',appraisalOrdered:true,appraisalReceived:true,titleOrdered:true,titleReceived:true,termiteReportReceived:true,termiteCompletionReceived:true,hazardInsuranceOrdered:true,hazardInsuranceComplete:true,fundedDate:''},
 {id:'example-c',borrower:'Example: VA Refinance',amount:380000,purpose:'Refi',loanType:'VA',processor:'Processor A',status:'Submitted',locked:false,lockExp:'',submitted:'2026-12-06',approval:'',closing:'2027-01-22',notes:'Illustrative sample only. Await underwriting response.',contingencyRemoval:'',appraisalOrdered:true,appraisalReceived:false,titleOrdered:false,titleReceived:false,termiteReportReceived:false,termiteCompletionReceived:false,hazardInsuranceOrdered:false,hazardInsuranceComplete:false,fundedDate:''},
]
const blank:Loan={id:'',borrower:'',amount:0,purpose:'Purchase',loanType:'VA',processor:'',status:'Submitted',locked:false,lockExp:'',submitted:'',approval:'',closing:'',notes:'',contingencyRemoval:'',appraisalOrdered:false,appraisalReceived:false,titleOrdered:false,titleReceived:false,termiteReportReceived:false,termiteCompletionReceived:false,hazardInsuranceOrdered:false,hazardInsuranceComplete:false,fundedDate:''}
const money=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value)
const date=(value:string)=>value?new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—'
const input='w-full border border-[#ddd5ca] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#a26028]'
const steps=[['appraisalOrdered','Appraisal Ordered'],['appraisalReceived','Appraisal Received'],['titleOrdered','Title Ordered'],['titleReceived','Title Received'],['termiteReportReceived','Termite Report Received'],['termiteCompletionReceived','Termite Completion Received'],['hazardInsuranceOrdered','Hazard Insurance Ordered'],['hazardInsuranceComplete','Hazard Insurance Complete']] as const
const csvCell=(value:unknown)=>'"'+String(value??'').replace(/^[=+@\-\t\r]/,"'").replace(/"/g,'""')+'"'
const td='border-b border-[#e8e1d8] px-4 py-4 text-left text-xs'
export default function PipelineManager({initialWorkspaceId}:{initialWorkspaceId?:string}={}){
 const [data,setData]=useState<Loan[]>(loansExample)
 const [databaseReady,setDatabaseReady]=useState(false)
 const [databaseMessage,setDatabaseMessage]=useState('Demo only — team database is not activated.')
 const [workspaceId,setWorkspaceId]=useState('')
 const [workspaceChoices,setWorkspaceChoices]=useState<{id:string;name:string;role:string}[]>([])
 const [workspaceRole,setWorkspaceRole]=useState('owner')
 const [saving,setSaving]=useState(false)
 const [search,setSearch]=useState('')
 const [status,setStatus]=useState('All')
 const [includeClosed,setIncludeClosed]=useState(false)
 const [sortBy,setSortBy]=useState<'closing'|'borrower'|'amount'>('closing')
 const [selected,setSelected]=useState<Loan|null>(null)
 const [agentReport,setAgentReport]=useState<Loan|null>(null)
 const [editing,setEditing]=useState<Loan|null>(null)
 const [meeting,setMeeting]=useState(false)
 const [printReport,setPrintReport]=useState(false)
 const [reportCopied,setReportCopied]=useState(false)
 const [view,setView]=useState<'pipeline'|'calendar'|'funded'>('pipeline')
 const [calendarMonth,setCalendarMonth]=useState(()=>new Date().toISOString().slice(0,7))
 const [activityLog,setActivityLog]=useState<LogEntry[]>([])
 const [drafts,setDrafts]=useState<Record<string,string>>({})
 const [author,setAuthor]=useState('Signed-in user')
 useEffect(()=>{let active=true;fetch('/api/pipeline/identity',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(x=>{if(active&&x?.name)setAuthor(x.name)}).catch(()=>{});return()=>{active=false}},[])
 const toLoan=(raw:Record<string,unknown>):Loan=>({
 id:String(raw.id),borrower:String(raw.borrower??''),amount:Number(raw.amount??0),purpose:raw.purpose==='Refi'?'Refi':'Purchase',
 loanType:String(raw.loan_type??'VA'),processor:String(raw.processor??''),status:statuses.includes(raw.status as Status)?raw.status as Status:'Submitted',
 locked:!!raw.locked,lockExp:String(raw.lock_exp??''),submitted:String(raw.submitted??''),approval:String(raw.approval??''),
 closing:String(raw.closing??''),contingencyRemoval:String(raw.contingency_removal??''),fundedDate:String(raw.funded_date??''),
 appraisalOrdered:!!raw.appraisal_ordered,appraisalReceived:!!raw.appraisal_received,titleOrdered:!!raw.title_ordered,titleReceived:!!raw.title_received,
 termiteReportReceived:!!raw.termite_report_received,termiteCompletionReceived:!!raw.termite_completion_received,hazardInsuranceOrdered:!!raw.hazard_insurance_ordered,
 hazardInsuranceComplete:!!raw.hazard_insurance_complete,notes:String(raw.notes??''),handoffComplete:!!raw.handoff_complete,
 handoffAt:String(raw.handoff_at??''),handoffBy:String(raw.handoff_by??''),updatedAt:String(raw.updated_at??''),updatedBy:String(raw.updated_by??'')
 })
 const serialize=(loan:Loan)=>({
 borrower:loan.borrower,amount:loan.amount,purpose:loan.purpose,loan_type:loan.loanType,processor:loan.processor,status:loan.status,
 locked:loan.locked,lock_exp:loan.lockExp||null,submitted:loan.submitted||null,approval:loan.approval||null,closing:loan.closing||null,
 contingency_removal:loan.contingencyRemoval||null,funded_date:loan.fundedDate||null,notes:loan.notes,
 appraisal_ordered:loan.appraisalOrdered,appraisal_received:loan.appraisalReceived,title_ordered:loan.titleOrdered,title_received:loan.titleReceived,
 termite_report_received:loan.termiteReportReceived,termite_completion_received:loan.termiteCompletionReceived,
 hazard_insurance_ordered:loan.hazardInsuranceOrdered,hazard_insurance_complete:loan.hazardInsuranceComplete
 })
 async function loadPipeline(targetId?:string){
  try {
   const response=await fetch('/api/pipeline'+(targetId?'?workspaceId='+encodeURIComponent(targetId):''),{cache:'no-store'})
   const body=await response.json()
   if(!response.ok){setDatabaseReady(false);setDatabaseMessage(body.error??'Pipeline database is not available.');setData(loansExample);setActivityLog([]);return}
   setDatabaseReady(true);setDatabaseMessage('Shared team database connected');setWorkspaceId(body.workspaceId);setWorkspaceRole(body.role)
   setWorkspaceChoices(Array.isArray(body.workspaces)?body.workspaces:[])
   setData((body.loans??[]).map((l:Record<string,unknown>)=>toLoan(l)))
   setActivityLog((body.activity??[]).map((e:Record<string,unknown>)=>({id:String(e.id),loanId:String(e.loan_id),author:String(e.author_name??'Team Member'),createdAt:String(e.created_at),content:String(e.content)})))
  } catch {setDatabaseReady(false);setDatabaseMessage('Could not connect to team database. Demo mode only.');setData(loansExample)}
 }
 useEffect(()=>{void loadPipeline(initialWorkspaceId)},[initialWorkspaceId])
 async function persist(action:Record<string,unknown>){
  const response=await fetch('/api/pipeline',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...action,workspaceId})})
  const body=await response.json().catch(()=>({}))
  if(!response.ok)throw Error(body.error??'Could not save changes.')
 }

 async function post(loanId:string){
  const content=(drafts[loanId]??'').trim();if(!content||saving||workspaceRole==='viewer'&&databaseReady)return
  if(databaseReady){try{setSaving(true);await persist({action:'note',loanId,content});await loadPipeline(workspaceId);setDrafts(prev=>({...prev,[loanId]:''}))}catch(e){setDatabaseMessage(e instanceof Error?e.message:'Could not post note.')}finally{setSaving(false)}return}
  const now=new Date().toISOString();setActivityLog(prev=>[{id:crypto.randomUUID(),loanId,content,author,createdAt:now},...prev]);setData(prev=>prev.map(l=>l.id===loanId?{...l,updatedAt:now,updatedBy:author}:l));setDrafts(prev=>({...prev,[loanId]:''}))
 }
 function renderLog(loanId:string){
  const entries=activityLog.filter(e=>e.loanId===loanId)
  return <div className="space-y-3"><h3 className="text-sm font-semibold">Activity Log</h3>
   <form onSubmit={event=>{event.preventDefault();void post(loanId)}} className="space-y-2">
    <label className="block text-xs text-[#6f665d]">Add meeting or file review note<textarea rows={3} maxLength={4000} value={drafts[loanId]??''} onChange={event=>setDrafts(p=>({...p,[loanId]:event.target.value}))} placeholder="Enter your file update. The newest posted note appears on the printable pipeline report…" className={'mt-2 '+input}/></label>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] text-[#81776c]">Signed in as {author} · timestamp added automatically</span><button type="submit" disabled={saving||databaseReady&&workspaceRole==='viewer'||!(drafts[loanId]??'').trim()} className="bg-[#a26028] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">Post note</button></div>
   </form>
   <div className="divide-y divide-[#e8e0d7] border-t border-[#e8e0d7]">{entries.map(entry=><article key={entry.id} className="py-3"><div className="flex flex-wrap justify-between gap-2 text-[11px]"><strong className="text-[#5d4530]">{entry.author}</strong><time dateTime={entry.createdAt} className="text-[#81776c]">{new Date(entry.createdAt).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}</time></div><p className="mt-2 whitespace-pre-wrap text-xs leading-5">{entry.content}</p></article>)}{!entries.length&&<p className="py-4 text-xs text-[#81776c]">No notes posted yet. Add an update before generating the report.</p>}</div>
  </div>
 }
 const active=data.filter(l=>!closed.includes(l.status))
 const funded=data.filter(l=>l.status==='Funded')
 async function markHandoff(id:string,complete:boolean){
  if(databaseReady){try{await persist({action:'handoff',loanId:id,complete});await loadPipeline(workspaceId)}catch(e){setDatabaseMessage(e instanceof Error?e.message:'Could not update handoff.')}return}
  setData(prev=>prev.map(l=>l.id===id?{...l,handoffComplete:complete,handoffAt:complete?new Date().toISOString():'',handoffBy:complete?author:'',updatedAt:new Date().toISOString(),updatedBy:author}:l))
 }
 const deadlineBadge=(value:string,label:string)=>{
  if(!value)return <span className="text-[#82796f]">—</span>
  const days=Math.ceil((new Date(value+'T12:00:00').getTime()-Date.now())/86400000)
  return <span title={label} className={days<0?'font-semibold text-[#a13222]':days<=3?'font-semibold text-[#a86421]':'text-[#5b5146]'}>{date(value)}{days<0?' · Overdue':days<=3?' · Soon':''}</span>
 }
 const lastUpdate=(loan:Loan)=>loan.updatedAt?new Date(loan.updatedAt).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Not yet updated'
 const reportLoans=[...active].sort((a,b)=>(a.closing||'9999').localeCompare(b.closing||'9999'))
 const latestLog=(id:string)=>activityLog.find(entry=>entry.loanId===id)
 const upcomingContingencies=active.filter(l=>l.contingencyRemoval).sort((a,b)=>a.contingencyRemoval.localeCompare(b.contingencyRemoval))
 const calendarEvents=useMemo(()=>data.flatMap(loan=>([
  {day:loan.closing,type:'Closing',loan,color:'bg-[#e8efe9] text-[#306747]'},
  {day:loan.contingencyRemoval,type:'Contingency',loan,color:'bg-[#f6e7d4] text-[#8b5728]'},
  {day:loan.locked?loan.lockExp:'',type:'Lock expiration',loan,color:'bg-[#eee7f6] text-[#65517f]'},
  {day:loan.submitted,type:'Submitted',loan,color:'bg-[#ecebe9] text-[#55524e]'},
  {day:loan.approval,type:'Conditional approval',loan,color:'bg-[#e7edf5] text-[#355f86]'},
  {day:loan.fundedDate,type:'Funded',loan,color:'bg-[#e4f2ed] text-[#236951]'}
 ]).filter(e=>e.day)),[data])
 const monthDate=new Date(calendarMonth+'-01T12:00:00')
 const gridStart=new Date(monthDate.getFullYear(),monthDate.getMonth(),1-monthDate.getDay(),12)
 const calendarDays=Array.from({length:42},(_,i)=>{const d=new Date(gridStart);d.setDate(gridStart.getDate()+i);return {date:d.toISOString().slice(0,10),current:d.getMonth()===monthDate.getMonth(),number:d.getDate()}})
 function changeMonth(amount:number){const d=new Date(monthDate.getFullYear(),monthDate.getMonth()+amount,1,12);setCalendarMonth(d.toISOString().slice(0,7))}
 async function copyReport(){
  const lines=[
   'PIPELINE REPORT — INTERNAL / CONFIDENTIAL',
   'Prepared: '+new Date().toLocaleString('en-US'),
   'Active Loans: '+active.length+' | Pipeline Volume: '+money(active.reduce((sum,loan)=>sum+loan.amount,0)),
   '',
   ...reportLoans.flatMap(loan=>{
    const latest=latestLog(loan.id)
    return [
     loan.borrower+' | '+loan.loanType+' '+loan.purpose+' | '+money(loan.amount),
     'Status: '+loan.status+' | Processor: '+(loan.processor||'Unassigned'),
     'Contingency Removal: '+date(loan.contingencyRemoval)+' | Closing: '+date(loan.closing)+' | Rate Lock Expiration: '+(loan.locked?date(loan.lockExp):'Floating'),
     'Milestones: '+steps.filter(([key])=>loan[key]).length+'/'+steps.length,
     'Latest note: '+(latest?latest.content:'No update recorded.'),
     latest?'Updated by '+latest.author+' · '+new Date(latest.createdAt).toLocaleString('en-US'):'',
     ''
    ]
   })
  ]
  try{await navigator.clipboard.writeText(lines.join('\n'));setReportCopied(true)}
  catch{setReportCopied(false)}
 }
 function exportFunded(){
  if(!funded.length)return
  const columns=['Borrower','Loan Amount','Loan Type','Purpose','Processor','Funded Date','Closing Date','Status','Handoff Complete','Handoff By','Appraisal Ordered','Appraisal Received','Title Ordered','Title Received','Termite Report Received','Termite Completion Received','Hazard Insurance Ordered','Hazard Insurance Complete']
  const values=funded.map(l=>[l.borrower,l.amount,l.loanType,l.purpose,l.processor,l.fundedDate,l.closing,l.status,!!l.handoffComplete,l.handoffBy??'',l.appraisalOrdered,l.appraisalReceived,l.titleOrdered,l.titleReceived,l.termiteReportReceived,l.termiteCompletionReceived,l.hazardInsuranceOrdered,l.hazardInsuranceComplete])
  const csv=[columns,...values].map(row=>row.map(csvCell).join(',')).join('\r\n')
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  const anchor=document.createElement('a');anchor.href=url;anchor.download='pipeline-funded-handoff-demo.csv';document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 const shown=useMemo(()=>data.filter(l=>(includeClosed||!closed.includes(l.status))&&(status==='All'||l.status===status)&&[l.borrower,l.loanType,l.processor,l.notes].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sortBy==='borrower'?a.borrower.localeCompare(b.borrower):sortBy==='amount'?b.amount-a.amount:(a.closing||'9999').localeCompare(b.closing||'9999')),[data,search,status,includeClosed,sortBy])
 async function save(loan:Loan){
  if(!loan.borrower.trim()||!Number.isFinite(loan.amount)||loan.amount<0||saving)return
  if(databaseReady){
   try{setSaving(true);await persist({action:'save',loanId:loan.id||undefined,loan:serialize(loan)});await loadPipeline(workspaceId);setEditing(null);setSelected(null)}
   catch(e){setDatabaseMessage(e instanceof Error?e.message:'Could not save loan.')}finally{setSaving(false)}
   return
  }
  if(loan.id)setData(d=>d.map(l=>l.id===loan.id?{...loan,updatedAt:new Date().toISOString(),updatedBy:author}:l))
  else setData(d=>[{...loan,id:'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),updatedAt:new Date().toISOString(),updatedBy:author},...d])
  setEditing(null);setSelected(null)
 }
 return <div className="mx-auto max-w-[1280px] px-5 py-8 text-[#292621] lg:px-9">
  <div className="flex flex-wrap items-end justify-between gap-4">
   <div><div className="text-[11px] font-medium uppercase tracking-[.16em] text-[#a26028]">Native Module</div><h1 className="mt-2 text-3xl font-semibold tracking-tight">Pipeline Manager</h1><p className="mt-2 text-sm text-[#746f68]">Your pipeline, milestones, and weekly team review in one place.</p></div>
   <div className="flex flex-wrap gap-2"><button onClick={()=>setPrintReport(true)} className="border border-[#cfc6bb] bg-white px-4 py-2.5 text-xs font-medium">Print Pipeline Report</button><button onClick={()=>setMeeting(v=>!v)} className="border border-[#cfc6bb] bg-white px-4 py-2.5 text-xs font-medium">{meeting?'Exit Update':'Pipeline Update'}</button><button disabled={saving||databaseReady&&workspaceRole==='viewer'} onClick={()=>setEditing({...blank})} className="bg-[#a26028] px-4 py-2.5 text-xs font-semibold text-white">+ Add Loan</button></div>
  </div>
  {workspaceChoices.length>1&&<label className="mt-5 flex items-center gap-2 text-xs font-medium">Team Workspace <select value={workspaceId} onChange={e=>void loadPipeline(e.target.value)} className="border border-[#ded6cc] bg-white px-3 py-2">{workspaceChoices.map(workspace=><option key={workspace.id} value={workspace.id}>{workspace.name} ({workspace.role})</option>)}</select></label>}
  <div role="status" className="mt-6 border-l-[3px] border-[#a26028] bg-[#f1eae2] px-4 py-3 text-xs leading-5 text-[#675440]"><strong>{databaseReady?'Shared Pipeline Connected':'Interactive Development Preview'}</strong> {databaseReady?'Changes are saved to your authorized workspace. ':databaseMessage+' These are fictional examples. Changes are temporary. Do not enter real borrower information yet.'}</div>
  <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   {[{name:'Active Loans',value:String(active.length),sub:'Open pipeline'},{name:'Pipeline Volume',value:money(active.reduce((v,l)=>v+l.amount,0)),sub:'Active loan amounts'},{name:'Clear to Close',value:String(active.filter(l=>l.status==='Clear to Close').length),sub:'Ready for closing'},{name:'Needs Attention',value:String(active.filter(l=>l.status==='Conditionally Approved'||(!!l.contingencyRemoval&&l.contingencyRemoval<new Date().toISOString().slice(0,10)&&l.status!=='Clear to Close')).length),sub:'Conditions or dependencies'}].map(metric=><div key={metric.name} className="border border-[#e2dcd4] bg-white px-5 py-4"><div className="text-xs text-[#79726b]">{metric.name}</div><div className="mt-2 text-2xl font-semibold tracking-tight">{metric.value}</div><div className="mt-2 text-[11px] text-[#9a9085]">{metric.sub}</div></div>)}
  </div>
  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-[#e2dcd4] bg-white px-4 py-4"><div><h2 className="text-sm font-semibold">Contingency Removal Tracking</h2><p className="mt-1 text-xs text-[#827b73]">{upcomingContingencies.length?upcomingContingencies.map(l=>l.borrower+': '+date(l.contingencyRemoval)).join('  ·  '):'Add contingency removal dates to monitor deadlines.'}</p></div><div className="flex items-center gap-2"><span className="text-xs text-[#81766b]">{funded.length} funded</span><button onClick={exportFunded} disabled={!funded.length} className="border border-[#a26028] px-3 py-2 text-xs font-medium text-[#a26028] disabled:opacity-40">Export Funded CSV</button></div></div>
  <div className="mt-6 flex gap-1 border-b border-[#dfd8cf]"><button aria-pressed={view==='pipeline'} onClick={()=>setView('pipeline')} className={'px-5 py-3 text-xs font-semibold '+(view==='pipeline'?'border-b-2 border-[#a26028] text-[#a26028]':'text-[#756c64]')}>Pipeline</button><button aria-pressed={view==='calendar'} onClick={()=>setView('calendar')} className={'px-5 py-3 text-xs font-semibold '+(view==='calendar'?'border-b-2 border-[#a26028] text-[#a26028]':'text-[#756c64]')}>Calendar Tracker</button><button aria-pressed={view==='funded'} onClick={()=>setView('funded')} className={'px-5 py-3 text-xs font-semibold '+(view==='funded'?'border-b-2 border-[#a26028] text-[#a26028]':'text-[#756c64]')}>Funded & Archive ({funded.length})</button></div>
  {view==='pipeline'&&<>
  <div className="mt-7 flex flex-wrap items-center gap-2">
   <input aria-label="Search pipeline" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search borrower, processor, notes…" className="min-w-[220px] flex-1 border border-[#ded6cc] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#a26028]"/>
   <select aria-label="Filter loan status" value={status} onChange={e=>setStatus(e.target.value)} className="border border-[#ded6cc] bg-white px-3 py-2.5 text-xs"><option value="All">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select>
   <select aria-label="Sort loans" value={sortBy} onChange={e=>setSortBy(e.target.value as typeof sortBy)} className="border border-[#ded6cc] bg-white px-3 py-2.5 text-xs"><option value="closing">Closing date</option><option value="borrower">Borrower</option><option value="amount">Loan amount</option></select>
   <label className="flex items-center gap-2 px-2 text-xs text-[#726d67]"><input type="checkbox" checked={includeClosed} onChange={e=>setIncludeClosed(e.target.checked)} className="accent-[#a26028]"/> Show closed</label>
  </div>
  <div className="mt-4 overflow-x-auto border border-[#e2dcd4] bg-white"><table className="w-full min-w-[850px] border-collapse">
   <thead className="bg-[#f3eee8] text-[10px] uppercase tracking-wide text-[#7d756c]"><tr>{['Borrower','Loan','Purpose','Processor','Status','Contingency','Steps','Closing','Last Updated',''].map(label=><th key={label} className="border-b border-[#e2dcd4] px-4 py-3 text-left font-semibold">{label}</th>)}</tr></thead>
   <tbody>{shown.map(loan=><tr key={loan.id} className="hover:bg-[#fbf8f5]">
    <td className={td}><button onClick={()=>setSelected(loan)} className="font-semibold text-[#382d24] hover:text-[#a26028]">{loan.borrower}</button></td>
    <td className={td}><div className="font-semibold">{money(loan.amount)}</div><div className="mt-1 text-[#857d75]">{loan.loanType}</div></td>
    <td className={td}>{loan.purpose}</td><td className={td}>{loan.processor||'Unassigned'}</td>
    <td className={td}><span className={'inline-block px-2 py-1 text-[11px] '+(loan.status==='Clear to Close'?'bg-[#e6f1e9] text-[#306744]':loan.status==='Conditionally Approved'?'bg-[#f5eadb] text-[#91632d]':'bg-[#f1eee9] text-[#5f554a]')}>{loan.status}</span></td>
    <td className={td}>{deadlineBadge(loan.contingencyRemoval,'Contingency Removal')}</td><td className={td}><button onClick={()=>setSelected(loan)} className="text-[#7e7266] hover:text-[#a26028]">{steps.filter(([key])=>loan[key]).length}/{steps.length} done</button></td><td className={td}>{deadlineBadge(loan.closing,'Closing Date')}</td><td className={td}><div>{lastUpdate(loan)}</div><div className="mt-1 text-[#847a70]">{loan.updatedBy||'—'}</div></td>
    <td className={td}><button onClick={()=>setSelected(loan)} className="text-[#a26028]">Details →</button></td>
   </tr>)}{shown.length===0&&<tr><td colSpan={10} className="px-5 py-12 text-center text-sm text-[#888078]">No loans match these filters.</td></tr>}</tbody>
  </table></div>
  </>}
  {view==='funded'&&<section className="mt-5 border border-[#e2dcd4] bg-white p-6">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Funded Handoff & Archive</h2><p className="mt-2 text-xs text-[#82796f]">Funded loans leave the active pipeline but remain available for historical production and LOA handoff.</p></div><button onClick={exportFunded} disabled={!funded.length} className="border border-[#a26028] px-4 py-2 text-xs font-semibold text-[#a26028] disabled:opacity-40">Export Funded CSV</button></div>
   <div className="mt-5 overflow-x-auto"><table className="min-w-[700px] w-full text-left text-xs"><thead className="border-b border-[#e2dcd4] bg-[#f7f3ef]"><tr>{['Borrower','Loan Amount','Funded Date','Processor','Post-Close Handoff',''].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead><tbody>{funded.map(loan=><tr key={loan.id} className="border-b border-[#eee8e0]"><td className="px-3 py-4 font-semibold">{loan.borrower}</td><td className="px-3 py-4">{money(loan.amount)}</td><td className="px-3 py-4">{date(loan.fundedDate||loan.closing)}</td><td className="px-3 py-4">{loan.processor||'—'}</td><td className="px-3 py-4"><label className="flex items-center gap-2"><input type="checkbox" checked={!!loan.handoffComplete} onChange={e=>void markHandoff(loan.id,e.target.checked)} className="accent-[#a26028]"/>Handoff complete</label>{loan.handoffComplete&&<p className="mt-1 text-[10px] text-[#81776b]">{loan.handoffBy} · {loan.handoffAt?new Date(loan.handoffAt).toLocaleString('en-US'):''}</p>}</td><td className="px-3 py-4"><button onClick={()=>setSelected(loan)} className="text-[#a26028]">View</button></td></tr>)}{!funded.length&&<tr><td colSpan={6} className="px-3 py-8 text-center text-[#81776b]">No funded loans yet. Set a loan status to Funded to move it here.</td></tr>}</tbody></table></div>
   <div className="mt-5 border-t border-[#e9e1d8] pt-4 text-xs text-[#81776b]"><strong>Production summary:</strong> {funded.length} funded loans · {money(funded.reduce((sum,l)=>sum+l.amount,0))} total volume · {funded.filter(l=>l.handoffComplete).length} handoffs complete.</div>
  </section>}
  {view==='calendar'&&<section className="mt-5 border border-[#e2dcd4] bg-white">
   <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8e2dc] px-5 py-4"><div><h2 className="text-lg font-semibold">{monthDate.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2><p className="mt-1 text-xs text-[#81766b]">Dates update as you edit loans. Select an event to open its loan.</p></div><div className="flex gap-2"><button onClick={()=>changeMonth(-1)} aria-label="Previous month" className="border border-[#d8d0c7] px-4 py-2 text-sm">‹</button><button onClick={()=>setCalendarMonth(new Date().toISOString().slice(0,7))} className="border border-[#d8d0c7] px-3 py-2 text-xs">Today</button><button onClick={()=>changeMonth(1)} aria-label="Next month" className="border border-[#d8d0c7] px-4 py-2 text-sm">›</button></div></div>
   <div className="grid grid-cols-7 border-b border-[#e9e4de] bg-[#f7f3ef]">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=><div key={day} className="px-2 py-3 text-center text-[11px] font-semibold text-[#7f7469]">{day}</div>)}</div>
   <div className="grid grid-cols-7">{calendarDays.map(day=><div key={day.date} className={'min-h-[100px] border-b border-r border-[#e9e4de] p-1.5 sm:min-h-[123px] sm:p-2 '+(day.current?'bg-white':'bg-[#faf8f5]')}><div className={'text-right text-[11px] '+(day.current?'text-[#5c5148]':'text-[#b2aaa1]')}>{day.number}</div><div className="mt-1 space-y-1">{calendarEvents.filter(event=>event.day===day.date).map((event,i)=><button key={event.loan.id+'-'+event.type+'-'+i} onClick={()=>setSelected(event.loan)} title={event.type+' — '+event.loan.borrower} className={'block w-full truncate rounded-sm px-1 py-1 text-left text-[9px] sm:text-[10px] '+event.color}><span className="font-semibold">{event.type}</span><span className="hidden sm:inline"> · {event.loan.borrower}</span></button>)}</div></div>)}</div>
   <div className="flex flex-wrap gap-3 px-5 py-4 text-[11px] text-[#756d65]">{['Closing','Contingency','Lock expiration','Submitted','Conditional approval','Funded'].map(type=><span key={type}>{type}</span>)}</div>
  </section>}
  {meeting&&<section className="mt-7 border border-[#ddd5cb] bg-white p-6">
   <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#a26028]">All Active Loans</p><h2 className="mt-1 text-lg font-semibold">Pipeline Update</h2><p className="mt-2 text-xs text-[#82796f]">Update every active loan here, or open an individual loan from the pipeline to add a single note. Both views use the same activity log.</p>
   <div className="mt-5 space-y-4">{active.map(loan=><div key={loan.id} className="border border-[#e6dfd7] p-4"><button onClick={()=>setSelected(loan)} className="text-sm font-semibold text-[#62452d]">{loan.borrower}</button><p className="mb-4 mt-1 text-[11px] text-[#82796f]">{loan.status} · Closing {date(loan.closing)}</p>{renderLog(loan.id)}</div>)}</div>
  </section>}
  {selected&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><div role="dialog" aria-modal="true" aria-label="Loan details" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-xl"><div className="flex justify-between gap-3"><div><p className="text-[11px] uppercase tracking-wide text-[#a26028]">Loan detail</p><h2 className="mt-2 text-xl font-semibold">{selected.borrower}</h2></div><button aria-label="Close details" onClick={()=>setSelected(null)} className="text-xl text-[#71695f]">×</button></div><div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">{[['Amount',money(selected.amount)],['Type',selected.loanType+' · '+selected.purpose],['Processor',selected.processor||'Unassigned'],['Status',selected.status],['Rate lock',selected.locked?'Locked':'Floating'],['Lock expiration',date(selected.lockExp)],['Submitted',date(selected.submitted)],['Conditional approval',date(selected.approval)],['Estimated close',date(selected.closing)],['Contingency removal',date(selected.contingencyRemoval)],['Funded date',date(selected.fundedDate)]].map(([label,value])=><div key={label} className="border-b border-[#e6e0d9] py-2"><div className="text-[#81786e]">{label}</div><div className="mt-1 font-medium">{value}</div></div>)}</div><div className="mt-5"><h3 className="mb-3 text-sm font-semibold">Key Milestones</h3><div className="grid gap-2 sm:grid-cols-2">{steps.map(([key,label])=><label key={key} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={selected[key]} onChange={e=>{const updated={...selected,[key]:e.target.checked};setSelected(updated);setData(d=>d.map(l=>l.id===updated.id?updated:l))}} className="accent-[#a26028]"/>{label}</label>)}</div></div><div className="mt-6 border-t border-[#e6dfd7] pt-5">{renderLog(selected.id)}</div><div className="mt-5 border-t border-[#e8e1d9] pt-4"><p className="text-[11px] font-semibold text-[#81776c]">General File Notes</p><p className="mt-2 whitespace-pre-wrap text-xs">{selected.notes||'No general notes.'}</p></div><div className="mt-5 flex justify-end gap-2"><button onClick={()=>setSelected(null)} className="border border-[#d5cfc7] px-4 py-2 text-xs">Close</button><button onClick={()=>{setAgentReport(selected);setSelected(null)}} className="border border-[#a26028] px-4 py-2 text-xs font-semibold text-[#a26028]">Agent Progress Report</button><button onClick={()=>{setEditing({...selected});setSelected(null)}} className="bg-[#a26028] px-4 py-2 text-xs text-white">Edit loan</button></div></div></div>}
  {editing&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-3 sm:p-5" onMouseDown={e=>{if(e.target===e.currentTarget)setEditing(null)}}>
   <form onSubmit={e=>{e.preventDefault();void save(editing)}} role="dialog" aria-modal="true" aria-label={editing.id?'Edit loan':'Add loan'} className="flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden bg-[#fcfaf8] shadow-2xl">
     <div className="flex items-start justify-between gap-4 border-b border-[#e7e0d8] bg-white px-6 py-5">
       <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#a26028]">Pipeline Manager</p><h2 className="mt-1 text-xl font-semibold">{editing.id?'Edit Loan':'Add New Loan'}</h2><p className="mt-1 text-xs text-[#847c72]">Organize loan details, critical dates, and milestones.</p></div>
       <button type="button" aria-label="Close loan editor" onClick={()=>setEditing(null)} className="px-2 text-2xl text-[#6d655d]">×</button>
     </div>
     <div className="space-y-6 overflow-y-auto px-6 py-5">
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">01 · Loan Information</p><p className="mt-1 text-[11px] text-[#857c72]">Basic file details and ownership</p></div>
         <div className="grid gap-4 sm:grid-cols-2">
           <label className="text-xs font-medium">Borrower Name<input required maxLength={120} value={editing.borrower} onChange={e=>setEditing({...editing,borrower:e.target.value})} placeholder="Borrower name" className={'mt-1.5 '+input}/></label>
           <label className="text-xs font-medium">Loan Amount<input min={0} type="number" value={editing.amount} onChange={e=>setEditing({...editing,amount:Number(e.target.value)})} className={'mt-1.5 '+input}/></label>
           <label className="text-xs font-medium">Purpose<select value={editing.purpose} onChange={e=>setEditing({...editing,purpose:e.target.value as Loan['purpose']})} className={'mt-1.5 '+input}><option>Purchase</option><option>Refi</option></select></label>
           <label className="text-xs font-medium">Loan Program<select value={editing.loanType} onChange={e=>setEditing({...editing,loanType:e.target.value})} className={'mt-1.5 '+input}>{['VA','Conventional','FHA','USDA','Jumbo','Other'].map(t=><option key={t}>{t}</option>)}</select></label>
           <label className="text-xs font-medium">Processor<input maxLength={120} value={editing.processor} onChange={e=>setEditing({...editing,processor:e.target.value})} placeholder="Team assignment (demo)" className={'mt-1.5 '+input}/></label>
           <label className="text-xs font-medium">Current Status<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value as Status})} className={'mt-1.5 '+input}>{statuses.map(st=><option key={st}>{st}</option>)}</select></label>
         </div>
       </section>
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">02 · Important Dates</p><p className="mt-1 text-[11px] text-[#857c72]">These dates automatically appear in Calendar Tracker.</p></div>
         <div className="grid gap-4 sm:grid-cols-2">
           {([['contingencyRemoval','Contingency Removal'],['closing','Scheduled Closing'],['submitted','Submitted'],['approval','Conditional Approval'],['fundedDate','Funded Date']] as const).map(([field,label])=><label key={field} className="text-xs font-medium">{label}<input type="date" value={editing[field]} onChange={e=>setEditing({...editing,[field]:e.target.value})} className={'mt-1.5 '+input}/></label>)}
           <div className="space-y-3">
             <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={editing.locked} onChange={e=>setEditing({...editing,locked:e.target.checked})} className="accent-[#a26028]"/> Rate Locked</label>
             <label className="block text-xs font-medium">Lock Expiration<input type="date" disabled={!editing.locked} value={editing.lockExp} onChange={e=>setEditing({...editing,lockExp:e.target.value})} className={'mt-1.5 disabled:opacity-40 '+input}/></label>
           </div>
         </div>
       </section>
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">03 · File Milestones</p><p className="mt-1 text-[11px] text-[#857c72]">{steps.filter(([key])=>editing[key]).length} of {steps.length} completed</p></div>
         <div className="grid gap-3 sm:grid-cols-2">{steps.map(([key,label])=><label key={key} className="flex items-center gap-3 border border-[#eee8e1] bg-[#fcfaf8] px-3 py-3 text-xs"><input type="checkbox" checked={editing[key]} onChange={e=>setEditing({...editing,[key]:e.target.checked})} className="accent-[#a26028]"/>{label}</label>)}</div>
       </section>
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">04 · File Notes</p><p className="mt-1 text-[11px] text-[#857c72]">General file notes. Weekly meeting follow-ups are tracked separately.</p></div>
         <label className="text-xs font-medium">Loan Notes<textarea value={editing.notes} maxLength={2500} onChange={e=>setEditing({...editing,notes:e.target.value})} rows={4} placeholder="Key file information, lender updates, and considerations…" className={'mt-1.5 '+input}/></label>
       </section>
       <p className="text-xs text-[#a26028]">Preview only — changes reset when you refresh. Do not enter actual borrower data.</p>
     </div>
     <div className="flex justify-end gap-3 border-t border-[#e7e0d8] bg-white px-6 py-4"><button type="button" onClick={()=>setEditing(null)} className="border border-[#d6cfc7] px-5 py-2.5 text-xs font-semibold">Cancel</button><button disabled={saving} type="submit" className="bg-[#a26028] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving?'Saving…':'Save Loan'}</button></div>
   </form>
  </div>}
  {agentReport&&<LoanProgressReport loan={data.find(loan=>loan.id===agentReport.id)??agentReport} onClose={()=>setAgentReport(null)}/>}
  {printReport&&<div className="fixed inset-0 z-[80] overflow-auto bg-black/50 p-3 sm:p-6" onMouseDown={event=>{if(event.target===event.currentTarget)setPrintReport(false)}}>
   <div className="mx-auto max-w-[1150px] bg-white shadow-xl">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e0d8] px-6 py-4 print:hidden">
     <div><h2 className="text-base font-semibold">Pipeline Report Preview</h2><p className="mt-1 text-xs text-[#81766b]">Active loans only · Use landscape orientation for best results.</p></div>
     <div className="flex flex-wrap items-center gap-3"><button onClick={()=>void copyReport()} className="border border-[#a26028] px-4 py-2 text-xs font-semibold text-[#a26028]">{reportCopied?'Copied to Clipboard':'Copy Report for Email'}</button><button onClick={()=>window.print()} className="bg-[#a26028] px-4 py-2 text-xs font-semibold text-white">Print / Save PDF</button><button aria-label="Close print preview" onClick={()=>setPrintReport(false)} className="border border-[#ded6cc] px-3 py-2 text-xs">Close</button></div>
    </div>
    <section id="pipeline-print-report" className="bg-white px-7 py-7 text-[#28241f] sm:px-9">
     <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#a26028] pb-4"><div><div className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#a26028]">LG Loan Toolbox</div><h1 className="mt-1 text-2xl font-semibold">Pipeline Report</h1><p className="mt-1 text-xs text-[#726a62]">Internal team review · Active files · Confidential</p></div><div className="text-right text-xs text-[#63594f]"><p><strong>Generated:</strong> {new Date().toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}</p><p className="mt-1"><strong>Prepared by:</strong> {author}</p></div></div>
     <div className="my-5 flex flex-wrap gap-7 text-xs"><div><span className="text-[#81776b]">Active loans</span><p className="mt-1 text-xl font-semibold">{active.length}</p></div><div><span className="text-[#81776b]">Pipeline volume</span><p className="mt-1 text-xl font-semibold">{money(active.reduce((total,l)=>total+l.amount,0))}</p></div><div><span className="text-[#81776b]">Clear to close</span><p className="mt-1 text-xl font-semibold">{active.filter(l=>l.status==='Clear to Close').length}</p></div></div>
     <table className="w-full border-collapse text-left text-[10px]">
      <thead><tr className="border-b border-[#b3a79b] bg-[#f6f2ed]">{['Borrower / Program','Amount','Status','Processor','Contingency','Lock Exp.','Closing','Milestones'].map(x=><th key={x} className="px-2 py-2 font-semibold">{x}</th>)}</tr></thead>
      <tbody>{reportLoans.map(loan=><tr key={loan.id} className="border-b border-[#e5dfd7]"><td className="px-2 py-3 align-top"><strong>{loan.borrower}</strong><p className="mt-1 text-[#726a62]">{loan.loanType} · {loan.purpose}</p></td><td className="px-2 py-3 align-top">{money(loan.amount)}</td><td className="px-2 py-3 align-top">{loan.status}</td><td className="px-2 py-3 align-top">{loan.processor||'—'}</td><td className="px-2 py-3 align-top">{date(loan.contingencyRemoval)}</td><td className="px-2 py-3 align-top">{loan.locked?date(loan.lockExp):'Floating'}</td><td className="px-2 py-3 align-top">{date(loan.closing)}</td><td className="px-2 py-3 align-top">{steps.filter(([key])=>loan[key]).length} / {steps.length}</td></tr>)}
      {!reportLoans.length&&<tr><td colSpan={8} className="py-7 text-center text-[#81776b]">No active loans to report.</td></tr>}</tbody>
     </table>
     <div className="mt-6"><h2 className="mb-3 border-b border-[#d8d0c7] pb-2 text-sm font-semibold">Latest Posted Note by Loan</h2><div className="space-y-3">{reportLoans.map(loan=>{const entry=latestLog(loan.id);return <div key={loan.id} className="break-inside-avoid border-b border-[#eee8e0] pb-3 text-[11px]"><strong>{loan.borrower}</strong>{entry?<><span className="ml-2 text-[#81776b]">{entry.author} · {new Date(entry.createdAt).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}</span><p className="mt-1 whitespace-pre-wrap">{entry.content}</p></>:<p className="mt-1 text-[#81776b]">No activity logged.</p>}</div>})}</div></div>
     <p className="mt-7 border-t border-[#e5dfd7] pt-3 text-[10px] text-[#81776b]">Internal team report. Latest posted notes may contain confidential file details; review before emailing outside the team. Development preview uses fictional data.</p>
    </section>
   </div>
   <style jsx global>{`@media print {
    @page { size: landscape; margin: 0.45in; }
    body * { visibility: hidden !important; }
    #pipeline-print-report, #pipeline-print-report * { visibility: visible !important; }
    #pipeline-print-report { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; padding: 0 !important; box-shadow: none !important; }
    #pipeline-print-report table { width: 100%; border-collapse: collapse; }
    #pipeline-print-report thead { display: table-header-group; }
    #pipeline-print-report tr { break-inside: avoid; }
    #pipeline-print-report { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
   }`}</style>
  </div>}
  <div className="mt-6 flex flex-wrap justify-between gap-3 text-xs text-[#827b73]"><p>Adapted from Loan Pilot's core pipeline fields and weekly operations workflow.</p><Link href="/teams" className="text-[#a26028] underline">Manage team access →</Link></div>
 </div>
}
