'use client'

import {Fragment,useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import {createPortal} from 'react-dom'
import {printReportElement} from '@/lib/print-report'
import LoanProgressReport, {type ReportProfile} from '@/components/loan-progress-report'

type Status='Submitted'|'Conditionally Approved'|'Resubmitted'|'Clear to Close'|'Docs Out'|'Docs Signed'|'Funded'|'Cancelled'
type LogEntry={canDelete?:boolean;id:string;loanId:string;author:string;createdAt:string;content:string}
const closeoutFields=[["closeout_crm","CRM updated"],["closeout_home_report","Client added to Home Report"],["closeout_strike_price","Client added to Strike Price"],["closeout_call_list","Client added to post-close call list"]] as const
type CloseoutField=typeof closeoutFields[number][0]
type Loan={closeoutChecks?:Record<CloseoutField,boolean>;workspaceId?:string;processorUserId?:string;loaUserId?:string;propertyAddress?:string;agentUpdate?:string;agentReportGeneratedAt?:string;appraisalNA?:boolean;titleNA?:boolean;insuranceNA?:boolean;termiteNA?:boolean;termiteRequested?:boolean;id:string;borrower:string;amount:number;purpose:'Purchase'|'Refi';loanType:string;processor:string;status:Status;locked:boolean;lockExp:string;submitted:string;approval:string;closing:string;notes:string;contingencyRemoval:string;appraisalOrdered:boolean;appraisalReceived:boolean;titleOrdered:boolean;titleReceived:boolean;termiteReportReceived:boolean;termiteCompletionReceived:boolean;hazardInsuranceOrdered:boolean;hazardInsuranceComplete:boolean;fundedDate:string;handoffComplete?:boolean;handoffAt?:string;handoffBy?:string;updatedAt?:string;updatedBy?:string}
const statuses:Status[]=['Submitted','Conditionally Approved','Resubmitted','Clear to Close','Docs Out','Docs Signed','Funded','Cancelled']
const closed=['Funded','Cancelled']
const sortColumns=[['borrower','Borrower'],['officer','Loan Officer'],['amount','Loan Amount'],['program','Program / Purpose'],['processor','Processor'],['status','Status'],['contingencyRemoval','Contingency'],['lockExp','Lock Exp.'],['closing','Closing'],['updatedAt','Last Updated']] as const
type SortKey=typeof sortColumns[number][0]
function sortValue(loan:Loan,key:SortKey):string|number{
 if(key==='officer')return loan.workspaceId??''
 if(key==='program')return loan.loanType+' '+loan.purpose
 if(key==='lockExp')return loan.locked?loan.lockExp:''
 if(key==='amount')return loan.amount
 return loan[key]??''
}
const blank:Loan={id:'',borrower:'',amount:0,purpose:'Purchase',loanType:'VA',processor:'',status:'Submitted',locked:false,lockExp:'',submitted:'',approval:'',closing:'',notes:'',contingencyRemoval:'',appraisalOrdered:false,appraisalReceived:false,titleOrdered:false,titleReceived:false,termiteReportReceived:false,termiteCompletionReceived:false,hazardInsuranceOrdered:false,hazardInsuranceComplete:false,fundedDate:''}
const money=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value)
const date=(value:string)=>value?new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—'
const input='w-full border border-[#ddd5ca] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#a26028]'
const trackingRows=[['Appraisal','appraisalOrdered','appraisalReceived','appraisalNA'],['Title','titleOrdered','titleReceived','titleNA'],['Insurance','hazardInsuranceOrdered','hazardInsuranceComplete','insuranceNA'],['Termite','termiteRequested','termiteReportReceived','termiteNA']] as const
function FileTracking({loan,onChange}:{loan:Loan;onChange?:(loan:Loan)=>void}){
 return <div className="grid gap-3 sm:grid-cols-2">{trackingRows.map(([label,requested,received,na])=><label key={label} className="text-xs font-medium">{label}<select className={'mt-1.5 '+input} disabled={!onChange} value={loan[na]?'N/A':loan[received]?'Received':loan[requested]?'Requested':'Not Started'} onChange={e=>{const v=e.target.value;onChange?.({...loan,[na]:v==='N/A',[requested]:v==='Requested'||v==='Received',[received]:v==='Received'})}}>{['Not Started','Requested','Received','N/A'].map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
}
const csvCell=(value:unknown)=>'"'+String(value??'').replace(/^[=+@\-\t\r]/,"'").replace(/"/g,'""')+'"'
const td='border-b border-[#e8e1d8] px-4 py-4 text-left text-xs'
export default function PipelineManager({initialWorkspaceId}:{initialWorkspaceId?:string}={}){
 const [data,setData]=useState<Loan[]>([])
 const [teamMembers,setTeamMembers]=useState<{id:string;name:string;role:string}[]>([])
 const [viewerId,setViewerId]=useState('')
 const [myLoans,setMyLoans]=useState(false)
 const [allTeams,setAllTeams]=useState(false)
 const [loFilter,setLoFilter]=useState('all')
 const [loadingTeams,setLoadingTeams]=useState(false)
 const [noteLoanId,setNoteLoanId]=useState<string|null>(null)
 const [noteNotice,setNoteNotice]=useState('')
 const [teamContexts,setTeamContexts]=useState<Record<string,{role:string;profile:ReportProfile|null;members:{id:string;name:string;role:string}[]}>>({})
 const [profile,setProfile]=useState<ReportProfile|null>(null)
 const [databaseReady,setDatabaseReady]=useState(false)
 const [databaseMessage,setDatabaseMessage]=useState('Connecting to your team workspace…')
 const [workspaceId,setWorkspaceId]=useState('')
 const [workspaceChoices,setWorkspaceChoices]=useState<{id:string;name:string;role:string}[]>([])
 const [workspaceRole,setWorkspaceRole]=useState('owner')
 const [saving,setSaving]=useState(false)
 const [search,setSearch]=useState('')
 const [status,setStatus]=useState('All')
 const [includeClosed,setIncludeClosed]=useState(false)
 const [sort,setSort]=useState<{key:SortKey;direction:'asc'|'desc'}>({key:'closing',direction:'asc'})
 const toggleSort=(key:SortKey)=>setSort(prev=>({key,direction:prev.key===key&&prev.direction==='asc'?'desc':'asc'}))
 const [selected,setSelected]=useState<Loan|null>(null)
 const [agentReport,setAgentReport]=useState<Loan|null>(null)
 const [editing,setEditing]=useState<Loan|null>(null)
 const [newLoanTeamId,setNewLoanTeamId]=useState('')
 const [newLoanRoster,setNewLoanRoster]=useState<{id:string;name:string;role:string}[]|null>(null)
 const [rosterLoading,setRosterLoading]=useState(false)
 const [editorError,setEditorError]=useState('')
 const editorRoster=editing?.id?(teamContexts[editing.workspaceId||workspaceId]?.members??teamMembers):newLoanRoster??teamMembers
 const writableTeams=workspaceChoices.filter(w=>w.role!=='viewer')
 const multiTeam=!initialWorkspaceId&&workspaceChoices.length>1
 const staffView=workspaceChoices.some(w=>w.role!=='owner')
 const filteredData=useMemo(()=>data.filter(l=>(loFilter==='all'||l.workspaceId===loFilter)&&(!myLoans||l.processorUserId===viewerId||l.loaUserId===viewerId)),[data,loFilter,myLoans,viewerId])
 const [meeting,setMeeting]=useState(false)
 const [printReport,setPrintReport]=useState(false)
 const [reportCopied,setReportCopied]=useState(false)
 const [reportBusy,setReportBusy]=useState<'copy'|'print'|null>(null)
 const [reportNotice,setReportNotice]=useState('')
 const [quickEdit,setQuickEdit]=useState<{loanId:string;field:'status'|'closing'|'contingency_removal'|'lock_exp';value:string}|null>(null)
 const [quickSaving,setQuickSaving]=useState(false)
 const [quickNotice,setQuickNotice]=useState('')
 const [closeoutNotice,setCloseoutNotice]=useState('')
 const [closeoutBusy,setCloseoutBusy]=useState(false)
 const [view,setView]=useState<'pipeline'|'calendar'|'funded'>('pipeline')
 const [calendarTooltip,setCalendarTooltip]=useState<{x:number;y:number;above:boolean;type:string;borrower:string;day:string;officer:string}|null>(null)
 useEffect(()=>{const hide=()=>setCalendarTooltip(null);window.addEventListener('scroll',hide,true);window.addEventListener('resize',hide);return()=>{window.removeEventListener('scroll',hide,true);window.removeEventListener('resize',hide)}},[])
 const [calendarMonth,setCalendarMonth]=useState(()=>new Date().toISOString().slice(0,7))
 const [activityLog,setActivityLog]=useState<LogEntry[]>([])
 const [drafts,setDrafts]=useState<Record<string,string>>({})
 const [author,setAuthor]=useState('Signed-in user')
 useEffect(()=>{let active=true;fetch('/api/pipeline/identity',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(x=>{if(active&&x?.name)setAuthor(x.name)}).catch(()=>{});return()=>{active=false}},[])
 const toLoan=(raw:Record<string,unknown>):Loan=>({
 workspaceId:String(raw.workspace_id??''),processorUserId:String(raw.processor_user_id??''),loaUserId:String(raw.loa_user_id??''),propertyAddress:String(raw.property_address??''),agentUpdate:String(raw.agent_update??''),agentReportGeneratedAt:String(raw.agent_report_generated_at??''),appraisalNA:!!raw.appraisal_na,titleNA:!!raw.title_na,insuranceNA:!!raw.insurance_na,termiteNA:!!raw.termite_na,termiteRequested:!!raw.termite_requested,
 id:String(raw.id),borrower:String(raw.borrower??''),amount:Number(raw.amount??0),purpose:raw.purpose==='Refi'?'Refi':'Purchase',
 loanType:String(raw.loan_type??'VA'),processor:String(raw.processor??''),status:statuses.includes(raw.status as Status)?raw.status as Status:'Submitted',
 locked:!!raw.locked,lockExp:String(raw.lock_exp??''),submitted:String(raw.submitted??''),approval:String(raw.approval??''),
 closing:String(raw.closing??''),contingencyRemoval:String(raw.contingency_removal??''),fundedDate:String(raw.funded_date??''),
 appraisalOrdered:!!raw.appraisal_ordered,appraisalReceived:!!raw.appraisal_received,titleOrdered:!!raw.title_ordered,titleReceived:!!raw.title_received,
 termiteReportReceived:!!raw.termite_report_received,termiteCompletionReceived:!!raw.termite_completion_received,hazardInsuranceOrdered:!!raw.hazard_insurance_ordered,
 hazardInsuranceComplete:!!raw.hazard_insurance_complete,notes:String(raw.notes??''),handoffComplete:!!raw.closeout_finalized_at,closeoutChecks:{closeout_crm:!!raw.closeout_crm,closeout_home_report:!!raw.closeout_home_report,closeout_strike_price:!!raw.closeout_strike_price,closeout_call_list:!!raw.closeout_call_list},
 handoffAt:String(raw.closeout_finalized_at??''),handoffBy:String(raw.closeout_finalized_by??''),updatedAt:String(raw.updated_at??''),updatedBy:String(raw.updated_by??'')
 })
 const serialize=(loan:Loan)=>({
 processor_user_id:loan.processorUserId||null,loa_user_id:loan.loaUserId||null,property_address:loan.propertyAddress??'',appraisal_na:!!loan.appraisalNA,title_na:!!loan.titleNA,insurance_na:!!loan.insuranceNA,termite_na:!!loan.termiteNA,termite_requested:!!loan.termiteRequested,
 borrower:loan.borrower,amount:loan.amount,purpose:loan.purpose,loan_type:loan.loanType,processor:loan.processor,status:loan.status,
 locked:loan.locked,lock_exp:loan.lockExp||null,submitted:loan.submitted||null,approval:loan.approval||null,closing:loan.closing||null,
 contingency_removal:loan.contingencyRemoval||null,funded_date:loan.fundedDate||null,notes:loan.notes,
 appraisal_ordered:loan.appraisalOrdered,appraisal_received:loan.appraisalReceived,title_ordered:loan.titleOrdered,title_received:loan.titleReceived,
 termite_report_received:loan.termiteReportReceived,termite_completion_received:loan.termiteCompletionReceived,
 hazard_insurance_ordered:loan.hazardInsuranceOrdered,hazard_insurance_complete:loan.hazardInsuranceComplete
 })
 const loanWorkspace=(loanId:string)=>data.find(l=>l.id===loanId)?.workspaceId||workspaceId
 const canEditLoan=(loanId:string)=>databaseReady&&(teamContexts[loanWorkspace(loanId)]?.role??workspaceRole)!=='viewer'
 const ownerName=(loan:Loan)=>teamContexts[loan.workspaceId||workspaceId]?.profile?.full_name||workspaceChoices.find(w=>w.id===(loan.workspaceId||workspaceId))?.name.replace(/ Team$/,'')||'Workspace owner'
 const rosterFor=(loan:Loan)=>teamContexts[loan.workspaceId||workspaceId]?.members??teamMembers
 async function loadPipeline(targetId?:string,choices=workspaceChoices){
  setLoadingTeams(true)
  try {
   if(targetId==='all'){
    const results=await Promise.all(choices.map(async w=>{
     const res=await fetch('/api/pipeline?workspaceId='+encodeURIComponent(w.id),{cache:'no-store'})
     const body=await res.json()
     if(!res.ok||body.workspaceId!==w.id)throw Error(body.error||'Could not load authorized team.')
     return body
    }))
    const contexts:Record<string,{role:string;profile:ReportProfile|null;members:{id:string;name:string;role:string}[]}>= {}
    const loans:Loan[]=[],entries:LogEntry[]=[]
    for(const body of results){
     contexts[body.workspaceId]={role:body.role,profile:body.profile??null,members:body.teamMembers??[]}
     const assigned=(body.loans??[]).map((l:Record<string,unknown>)=>toLoan(l))
     const ids=new Set(assigned.map((l:Loan)=>l.id))
     loans.push(...assigned)
     entries.push(...(body.activity??[]).filter((e:Record<string,unknown>)=>ids.has(String(e.loan_id))).map((e:Record<string,unknown>)=>({canDelete:!!e.can_delete,id:String(e.id),loanId:String(e.loan_id),author:String(e.author_name??'Team Member'),createdAt:String(e.created_at),content:String(e.content)})))
    }
    setTeamContexts(contexts);setData(loans);setActivityLog(entries);setAllTeams(true);setDatabaseReady(true);setDatabaseMessage('All authorized loan officer teams');return
   }
   const response=await fetch('/api/pipeline'+(targetId?'?workspaceId='+encodeURIComponent(targetId):''),{cache:'no-store'})
   const body=await response.json()
   if(!response.ok){setDatabaseReady(false);setDatabaseMessage(body.error??'Pipeline database is not available.');setData([]);setActivityLog([]);return}
   setAllTeams(false);setTeamContexts({[body.workspaceId]:{role:body.role,profile:body.profile??null,members:body.teamMembers??[]}});setDatabaseReady(true);setDatabaseMessage('Shared team database connected');setWorkspaceId(body.workspaceId);setWorkspaceRole(body.role)
   const available:{id:string;name:string;role:string}[]=Array.isArray(body.workspaces)?body.workspaces:[];setWorkspaceChoices(available);setProfile(body.profile??null);setTeamMembers(Array.isArray(body.teamMembers)?body.teamMembers:[]);setViewerId(body.viewerId??'')
   if(!targetId&&!initialWorkspaceId&&available.length>1){setLoFilter('all');await loadPipeline('all',available);return}
   setData((body.loans??[]).map((l:Record<string,unknown>)=>toLoan(l)))
   setActivityLog((body.activity??[]).map((e:Record<string,unknown>)=>({canDelete:!!e.can_delete,id:String(e.id),loanId:String(e.loan_id),author:String(e.author_name??'Team Member'),createdAt:String(e.created_at),content:String(e.content)})))
  } catch {setDatabaseReady(false);setDatabaseMessage('Could not connect to team database. Please retry.');setData([]);setActivityLog([])}finally{setLoadingTeams(false)}
 }
 const refreshPipeline=()=>loadPipeline(allTeams?'all':workspaceId)
 useEffect(()=>{void loadPipeline(initialWorkspaceId)},[initialWorkspaceId])
 async function persist(action:Record<string,unknown>,targetWorkspace=workspaceId){
  const response=await fetch('/api/pipeline',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...action,workspaceId:targetWorkspace})})
  const body=await response.json().catch(()=>({}))
  if(!response.ok)throw Error(body.error??'Could not save changes.')
 }

 async function post(loanId:string){
  const content=(drafts[loanId]??'').trim();if(!content||saving||!canEditLoan(loanId))return
  setSaving(true);setNoteNotice('Posting…')
  try{await persist({action:'note',loanId,content},loanWorkspace(loanId));await refreshPipeline();setDrafts(prev=>({...prev,[loanId]:''}));setNoteLoanId(null);setNoteNotice('✓ Note posted')}
  catch(e){setNoteNotice(e instanceof Error?e.message:'Could not post note.')}
  finally{setSaving(false)}
 }
 async function deleteNote(entry:LogEntry){
  if(!databaseReady||saving||!entry.canDelete||!window.confirm('Delete this individual note?'))return
  try{setSaving(true);await persist({action:'delete_note',noteId:entry.id,loanId:entry.loanId},loanWorkspace(entry.loanId));await refreshPipeline()}catch(e){window.alert(e instanceof Error?e.message:'Could not delete note.')}finally{setSaving(false)}
 }
 function renderLog(loanId:string){
  const entries=activityLog.filter(e=>e.loanId===loanId)
  return <div className="space-y-3"><h3 className="text-sm font-semibold">Activity Log</h3>
   <form onSubmit={event=>{event.preventDefault();void post(loanId)}} className="space-y-2">
    <label className="block text-xs text-[#6f665d]">Add meeting or file review note<textarea rows={3} maxLength={4000} value={drafts[loanId]??''} onChange={event=>setDrafts(p=>({...p,[loanId]:event.target.value}))} placeholder="Enter your file update. The newest posted note appears in the daily email update…" className={'mt-2 '+input}/></label>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] text-[#81776c]">Signed in as {author} · timestamp added automatically</span><button type="submit" disabled={saving||!canEditLoan(loanId)||!(drafts[loanId]??'').trim()} className="bg-[#a26028] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">Post note</button></div>
   </form>
   <div className="divide-y divide-[#e8e0d7] border-t border-[#e8e0d7]">{entries.map(entry=><article key={entry.id} className="py-3"><div className="flex flex-wrap justify-between gap-2 text-[11px]"><strong className="text-[#5d4530]">{entry.author}</strong><time dateTime={entry.createdAt} className="text-[#81776c]">{new Date(entry.createdAt).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}</time>{entry.canDelete&&<button type="button" disabled={saving} onClick={()=>void deleteNote(entry)} className="text-[#9a5036] underline">Delete note</button>}</div><p className="mt-2 whitespace-pre-wrap text-xs leading-5">{entry.content}</p></article>)}{!entries.length&&<p className="py-4 text-xs text-[#81776c]">No notes posted yet. Add an update before generating the report.</p>}</div>
  </div>
 }
 const active=filteredData.filter(l=>!closed.includes(l.status))
 const localMonth=new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0')
 const closingMonth=active.filter(l=>l.closing.startsWith(localMonth))
 const funded=filteredData.filter(l=>l.status==='Funded')
 const pendingCloseout=funded.filter(l=>!l.handoffComplete),archived=funded.filter(l=>l.handoffComplete)
 async function saveCloseout(loan:Loan,action:'closeout_check'|'closeout_finalize'|'closeout_reopen',field?:CloseoutField,checked?:boolean){
  if(closeoutBusy||loadingTeams||!canEditLoan(loan.id))return
  setCloseoutBusy(true);setCloseoutNotice('')
  try{await persist({action,loanId:loan.id,field,checked},loanWorkspace(loan.id));await refreshPipeline();setCloseoutNotice(action==='closeout_finalize'?'File finalized and archived.':action==='closeout_reopen'?'File returned to pending closeout.':'Checkpoint saved.')}
  catch(e){setCloseoutNotice(e instanceof Error?e.message:'Could not save closeout.');await refreshPipeline()}
  finally{setCloseoutBusy(false)}
 }
 const finalizerName=(loan:Loan)=>loan.handoffBy===viewerId?author:rosterFor(loan).find(m=>m.id===loan.handoffBy)?.name||loan.handoffBy||'Team member'
 const deadlineBadge=(value:string,label:string)=>{
  if(!value)return <span className="text-[#82796f]">—</span>
  const days=Math.ceil((new Date(value+'T12:00:00').getTime()-Date.now())/86400000)
  return <span title={label} className={days<0?'font-semibold text-[#a13222]':days<=3?'font-semibold text-[#a86421]':'text-[#5b5146]'}>{date(value)}{days<0?' · Overdue':days<=3?' · Soon':''}</span>
 }
 const lastUpdate=(loan:Loan)=>loan.updatedAt?new Date(loan.updatedAt).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Not yet updated'
 const reportLoans=[...active].sort((a,b)=>(a.closing||'9999').localeCompare(b.closing||'9999'))
 const trackingSummary=(loan:Loan)=>trackingRows.map(([label,requested,received,na])=>[label,loan[na]?'N/A':loan[received]?'Received':loan[requested]?'Requested':'Not Started'])
 const internalFields=(loan:Loan)=>[['Property',loan.propertyAddress||'Not entered'],['Loan Officer',ownerName(loan)],['Processor',rosterFor(loan).find(m=>m.id===loan.processorUserId)?.name||loan.processor||'Unassigned'],['LOA',rosterFor(loan).find(m=>m.id===loan.loaUserId)?.name||(loan.loaUserId?'Former team member':'Unassigned')],['Submitted',date(loan.submitted)],['Conditional Approval',date(loan.approval)],['Funded',date(loan.fundedDate)],['Rate Status',loan.locked?'Locked':'Floating'],...trackingSummary(loan),['Termite Completion',loan.termiteNA?'N/A':loan.termiteCompletionReceived?'Received':'Not recorded'],['Last Updated',lastUpdate(loan)],['Post-Close Finalization',loan.handoffComplete?'Complete':'Pending'],['Finalized Date',loan.handoffAt?new Date(loan.handoffAt).toLocaleString():'—'],['Agent Report Prepared',loan.agentReportGeneratedAt?new Date(loan.agentReportGeneratedAt).toLocaleString():'—']]
 const latestLog=(id:string)=>activityLog.filter(entry=>entry.loanId===id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]
 
 const calendarEvents=useMemo(()=>filteredData.filter(loan=>loan.status!=='Cancelled').flatMap(loan=>([
  {day:loan.closing,type:'Closing',loan,color:'bg-[#e8efe9] text-[#306747]'},
  {day:loan.contingencyRemoval,type:'Contingency',loan,color:'bg-[#f6e7d4] text-[#8b5728]'},
  {day:loan.locked?loan.lockExp:'',type:'Lock expiration',loan,color:'bg-[#eee7f6] text-[#65517f]'},
  {day:loan.submitted,type:'Submitted',loan,color:'bg-[#ecebe9] text-[#55524e]'},
  {day:loan.approval,type:'Conditional approval',loan,color:'bg-[#e7edf5] text-[#355f86]'},
  {day:loan.fundedDate,type:'Funded',loan,color:'bg-[#e4f2ed] text-[#236951]'}
 ]).filter(e=>e.day)),[filteredData])
 const monthDate=new Date(calendarMonth+'-01T12:00:00')
 const gridStart=new Date(monthDate.getFullYear(),monthDate.getMonth(),1-monthDate.getDay(),12)
 const calendarDays=Array.from({length:42},(_,i)=>{const d=new Date(gridStart);d.setDate(gridStart.getDate()+i);return {date:d.toISOString().slice(0,10),current:d.getMonth()===monthDate.getMonth(),number:d.getDate()}})
 function showCalendarTooltip(event:{type:string;loan:Loan;day:string},element:HTMLElement){
  const rect=element.getBoundingClientRect(),width=Math.min(300,window.innerWidth-24),above=window.innerHeight-rect.bottom<150&&rect.top>150
  setCalendarTooltip({x:Math.max(12,Math.min(rect.left,window.innerWidth-width-12)),y:above?rect.top-7:rect.bottom+7,above,type:event.type,borrower:event.loan.borrower,day:event.day,officer:multiTeam?ownerName(event.loan):''})
 }
 function changeMonth(amount:number){setCalendarTooltip(null);const d=new Date(monthDate.getFullYear(),monthDate.getMonth()+amount,1,12);setCalendarMonth(d.toISOString().slice(0,7))}
 async function copyReport(){
  if(reportBusy)return
  setReportBusy('copy');setReportCopied(false);setReportNotice('Copying…')
  const shortDate=(value:string)=>value?new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}):'TBD'
  const lines=[
   'DAILY PIPELINE UPDATE — '+new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}),
   'Active: '+reportLoans.length+' loans | '+money(reportLoans.reduce((sum,loan)=>sum+loan.amount,0))+' | Closing this month: '+closingMonth.length,
   '',
   ...reportLoans.flatMap(loan=>{
    const latest=latestLog(loan.id)
    return [
     loan.borrower+(multiTeam?' ('+ownerName(loan)+')':'')+' — '+loan.loanType+' '+loan.purpose+' | '+money(loan.amount),
     loan.status+' | Close: '+shortDate(loan.closing)+(loan.purpose==='Purchase'?' | CR: '+shortDate(loan.contingencyRemoval):'')+' | '+(loan.locked?'Locked'+(loan.lockExp?' to '+shortDate(loan.lockExp):''):'Floating'),
     'Latest ('+(latest?new Date(latest.createdAt).toLocaleDateString('en-US',{month:'short',day:'numeric'}):'—')+'): '+(latest?.content?.trim().replace(/\s+/g,' ')||'No posted update yet.'),
     ''
    ]
   }),
   ...(reportLoans.length?[]:['No active loans.'])
  ]
  try{await navigator.clipboard.writeText(lines.join('\n'));setReportCopied(true);setReportNotice('Copied to clipboard.')}
  catch{setReportCopied(false);setReportNotice('Could not copy the report. Please retry.')}
  finally{setReportBusy(null)}
 }
 async function printPipeline(){
  if(reportBusy)return
  setReportBusy('print');setReportNotice('Preparing print preview…')
  try{await printReportElement('pipeline-print-report','landscape');setReportNotice('Print dialog opened.')}
  catch(e){setReportNotice(e instanceof Error?e.message:'Unable to print report.')}
  finally{setReportBusy(null)}
 }
 async function commitQuickEdit(){
  if(!quickEdit||quickSaving||saving||!canEditLoan(quickEdit.loanId))return
  const draft=quickEdit
  if(draft.field==='status'&&draft.value==='Funded'&&!window.confirm('Mark this loan Funded and move it to Funded & Archive?'))return
  if(draft.field==='status'&&draft.value==='Cancelled'&&!window.confirm('Cancel this loan? It will leave the active pipeline and calendar, but the record and notes will be preserved.'))return
  setQuickSaving(true);setQuickNotice('Saving…')
  try{
   const patch:Record<string,unknown>={[draft.field]:draft.value||null}
   if(draft.field==='lock_exp')patch.locked=!!draft.value
   const response=await fetch('/api/pipeline',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'quick_update',workspaceId:loanWorkspace(draft.loanId),loanId:draft.loanId,patch})})
   const result=await response.json().catch(()=>({}))
   if(!response.ok||!result.loan)throw Error(result.error||'Unable to save change.')
   const updated=toLoan(result.loan)
   setData(prev=>prev.map(l=>l.id===updated.id?updated:l));setQuickEdit(null);setQuickNotice('✓ Saved')
  }catch(e){setQuickNotice(e instanceof Error?e.message:'Unable to save change.')}
  finally{setQuickSaving(false)}
 }
 function quickCell(loan:Loan,field:'status'|'closing'|'contingency_removal'|'lock_exp',label:string,value:string,display:React.ReactNode){
  if(!canEditLoan(loan.id))return display
  const isOpen=quickEdit?.loanId===loan.id&&quickEdit.field===field
  return <div className="relative" onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
   <button type="button" aria-expanded={isOpen} title={'Quick edit '+label} aria-label={'Edit '+label+' for '+loan.borrower} disabled={quickSaving||saving} onClick={()=>{setQuickEdit({loanId:loan.id,field,value});setQuickNotice('')}} className="flex items-center gap-1 text-left hover:text-[#a26028] disabled:opacity-60">{display}<span className="text-[#a26028]" aria-hidden="true">✎</span></button>
   {isOpen&&quickEdit&&<div className="mt-2 min-w-[190px] border border-[#d8cec4] bg-white p-3">
    <label className="block text-[11px] font-semibold">{label}{field==='status'?<select aria-label={label} value={quickEdit.value} onChange={e=>setQuickEdit({...quickEdit,value:e.target.value})} className={'mt-2 '+input}>{statuses.filter(st=>st!=='Cancelled'||loan.status!=='Funded').map(st=><option key={st}>{st}</option>)}</select>:<input aria-label={label} type="date" value={quickEdit.value} onChange={e=>setQuickEdit({...quickEdit,value:e.target.value})} className={'mt-2 '+input}/>}</label>
    {field==='lock_exp'&&<p className="mt-2 text-[10px] text-[#81776b]">Set a date to lock; clear the date to float.</p>}
    <div className="mt-3 flex justify-end gap-2"><button type="button" disabled={quickSaving} onClick={()=>setQuickEdit(null)} className="border border-[#ddd5ca] px-2 py-1.5 text-xs">Cancel</button><button type="button" disabled={quickSaving} onClick={()=>void commitQuickEdit()} className="bg-[#a26028] px-3 py-1.5 text-xs text-white disabled:opacity-60">{quickSaving?'Saving…':'Save'}</button></div>
    {quickNotice&&<p role="status" className="mt-2 text-[11px]">{quickNotice}</p>}
   </div>}
  </div>
 }
 function exportFunded(){
  if(!funded.length)return
  const columns=['Borrower','Loan Amount','Loan Type','Purpose','Processor','Funded Date','Closing Date','Status','Closeout Complete','Finalized By','Finalized At','CRM Updated','Home Report','Strike Price','Post-Close Call List','Appraisal Ordered','Appraisal Received','Title Ordered','Title Received','Termite Report Received','Termite Completion Received','Hazard Insurance Ordered','Hazard Insurance Complete']
  const values=funded.map(l=>[l.borrower,l.amount,l.loanType,l.purpose,l.processor,l.fundedDate,l.closing,l.status,!!l.handoffComplete,l.handoffBy??'',l.handoffAt??'',...closeoutFields.map(([field])=>!!l.closeoutChecks?.[field]),l.appraisalOrdered,l.appraisalReceived,l.titleOrdered,l.titleReceived,l.termiteReportReceived,l.termiteCompletionReceived,l.hazardInsuranceOrdered,l.hazardInsuranceComplete])
  const csv=[columns,...values].map(row=>row.map(csvCell).join(',')).join('\r\n')
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  const anchor=document.createElement('a');anchor.href=url;anchor.download='pipeline-funded-closeout.csv';document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 const shown=filteredData.filter(l=>(includeClosed||!closed.includes(l.status))&&(status==='All'||l.status===status)&&[l.borrower,l.loanType,l.purpose,l.processor,l.notes,l.propertyAddress,l.status,ownerName(l)].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>{const av=sort.key==='officer'?ownerName(a):sortValue(a,sort.key),bv=sort.key==='officer'?ownerName(b):sortValue(b,sort.key);if(av===''||bv==='')return av===''?(bv===''?a.borrower.localeCompare(b.borrower):1):-1;const diff=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv),'en',{numeric:true,sensitivity:'base'});return (sort.direction==='asc'?diff:-diff)||a.borrower.localeCompare(b.borrower)})
 async function changeNewLoanTeam(id:string){
  if(!editing||editing.id||rosterLoading||saving||!writableTeams.some(w=>w.id===id))return
  setRosterLoading(true);setEditorError('')
  try{
   const res=await fetch('/api/pipeline?workspaceId='+encodeURIComponent(id),{cache:'no-store'})
   const body=await res.json()
   if(!res.ok||body.workspaceId!==id||body.role==='viewer')throw Error(body.error||'This team is not available for new loans.')
   setNewLoanTeamId(id);setNewLoanRoster(Array.isArray(body.teamMembers)?body.teamMembers:[])
   setEditing(prev=>prev&&!prev.id?{...prev,processor:'',processorUserId:'',loaUserId:''}:prev)
  }catch(e){setEditorError(e instanceof Error?e.message:'Could not load loan officer team.')}
  finally{setRosterLoading(false)}
 }
 async function save(loan:Loan){
  if(!databaseReady||(loan.id?!canEditLoan(loan.id):!writableTeams.length)||!loan.borrower.trim()||!Number.isFinite(loan.amount)||loan.amount<0||saving||rosterLoading)return
  if(loan.status==='Cancelled'&&data.find(l=>l.id===loan.id)?.status!=='Cancelled'&&!window.confirm('Cancel this loan? It will leave the active pipeline and calendar, but the record and notes will be preserved.'))return
  const target=loan.id?loanWorkspace(loan.id):(newLoanTeamId||workspaceId)
  if(!loan.id&&!writableTeams.some(w=>w.id===target)){setEditorError('Select an authorized loan officer.');return}
  if(databaseReady){
   try{setSaving(true);setEditorError('');await persist({action:'save',loanId:loan.id||undefined,loan:serialize(loan)},target);await loadPipeline(allTeams?'all':target);if(allTeams&&loFilter!=='all'&&loFilter!==target)setLoFilter(target);setEditing(null);setSelected(null)}
   catch(e){setEditorError(e instanceof Error?e.message:'Could not save loan.')}finally{setSaving(false)}
   return
  }
  // No local-only edits when the database is disconnected.
 }
 return <div className="mx-auto max-w-[1280px] px-5 py-8 text-[#292621] lg:px-9">
  <div className="flex flex-wrap items-end justify-between gap-4">
   <div><div className="text-[11px] font-medium uppercase tracking-[.16em] text-[#a26028]">Native Module</div><h1 className="mt-2 text-3xl font-semibold tracking-tight">Pipeline Manager</h1><p className="mt-2 text-sm text-[#746f68]">Your pipeline, milestones, and weekly team review in one place.</p></div>
   <div className="flex flex-wrap gap-2"><button onClick={()=>{setReportCopied(false);setReportNotice('');setPrintReport(true)}} className="border border-[#cfc6bb] bg-white px-4 py-2.5 text-xs font-medium">Pipeline Meeting Sheet</button><button onClick={()=>setMeeting(v=>!v)} className="border border-[#cfc6bb] bg-white px-4 py-2.5 text-xs font-medium">{meeting?'Exit Update':'Pipeline Update'}</button><button disabled={!databaseReady||saving||loadingTeams||!writableTeams.length} onClick={()=>{const target=writableTeams.find(w=>w.id===loFilter)?.id||writableTeams.find(w=>w.id===workspaceId)?.id||writableTeams[0]?.id||'';setNewLoanTeamId(target);setNewLoanRoster(teamContexts[target]?.members??null);setEditorError('');setEditing({...blank});if(!teamContexts[target]&&target!==workspaceId){setRosterLoading(true);fetch('/api/pipeline?workspaceId='+encodeURIComponent(target),{cache:'no-store'}).then(async r=>{const b=await r.json();if(!r.ok||b.workspaceId!==target||b.role==='viewer')throw Error(b.error||'Could not load team');setNewLoanRoster(b.teamMembers??[])}).catch(e=>setEditorError(e.message)).finally(()=>setRosterLoading(false))}}} className="bg-[#a26028] px-4 py-2.5 text-xs font-semibold text-white">+ Add Loan</button></div>
  </div>
  <div role="status" className="mt-6 border-l-[3px] border-[#a26028] bg-[#f1eae2] px-4 py-3 text-xs leading-5 text-[#675440]"><strong>{databaseReady?'Shared Pipeline Connected':'Pipeline Unavailable'}</strong> {databaseReady?'Changes are saved to your authorized workspace. ':databaseMessage+' Editing is disabled until the authorized workspace is available.'}</div>
  <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   {[{name:'Active Loans',value:String(active.length),sub:'Open pipeline'},{name:'Pipeline Volume',value:money(active.reduce((v,l)=>v+l.amount,0)),sub:'Active loan amounts'},{name:'Closing This Month',value:String(closingMonth.length),sub:'Scheduled active loans'},{name:'Closing Volume This Month',value:money(closingMonth.reduce((v,l)=>v+l.amount,0)),sub:'Scheduled active loan amounts'}].map(metric=><div key={metric.name} className="border border-[#e2dcd4] bg-white px-5 py-4"><div className="text-xs text-[#79726b]">{metric.name}</div><div className="mt-2 text-2xl font-semibold tracking-tight">{metric.value}</div><div className="mt-2 text-[11px] text-[#9a9085]">{metric.sub}</div></div>)}
  </div>
  <div className="mt-6 flex flex-wrap items-center gap-1 border-b border-[#dfd8cf]"><button aria-pressed={view==='pipeline'} onClick={()=>setView('pipeline')} className={'px-5 py-3 text-xs font-semibold '+(view==='pipeline'?'border-b-2 border-[#a26028] text-[#a26028]':'text-[#756c64]')}>Pipeline</button><button aria-pressed={view==='calendar'} onClick={()=>setView('calendar')} className={'px-5 py-3 text-xs font-semibold '+(view==='calendar'?'border-b-2 border-[#a26028] text-[#a26028]':'text-[#756c64]')}>Calendar Tracker</button><button aria-pressed={view==='funded'} onClick={()=>setView('funded')} className={'px-5 py-3 text-xs font-semibold '+(view==='funded'?'border-b-2 border-[#a26028] text-[#a26028]':'text-[#756c64]')}>Funded & Archive ({pendingCloseout.length} pending)</button></div>
  {(view==='pipeline'||multiTeam||staffView)&&<div className="mt-3 flex flex-wrap items-center gap-2">
   {multiTeam&&<select aria-label="Filter by loan officer" value={loFilter} disabled={saving||quickSaving||loadingTeams} onChange={e=>{setLoFilter(e.target.value);setQuickEdit(null);setQuickNotice('');setNoteLoanId(null);setNoteNotice('')}} className="border border-[#ded6cc] bg-white px-3 py-2.5 text-xs"><option value="all">All Loan Officers</option>{workspaceChoices.map(w=><option key={w.id} value={w.id}>{w.name.replace(/ Team$/,'')}</option>)}</select>}
   {staffView&&<label className="flex items-center gap-2 px-2 text-xs text-[#726d67]"><input type="checkbox" checked={myLoans} onChange={e=>setMyLoans(e.target.checked)} className="accent-[#a26028]"/> My Assigned Loans</label>}
   {view==='pipeline'&&<>
   <select aria-label="Filter loan status" value={status} onChange={e=>{setStatus(e.target.value);if(closed.includes(e.target.value))setIncludeClosed(true)}} className="border border-[#ded6cc] bg-white px-3 py-2.5 text-xs"><option value="All">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select>
   <label className="flex items-center gap-2 px-2 text-xs text-[#726d67]"><input type="checkbox" checked={includeClosed} onChange={e=>setIncludeClosed(e.target.checked)} className="accent-[#a26028]"/> Show closed</label>
   <input aria-label="Search pipeline" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search pipeline…" className="ml-auto min-w-[180px] flex-1 max-w-[320px] border border-[#ded6cc] bg-white px-3 py-2 text-xs outline-none focus:border-[#a26028]"/></>}
  </div>}
  {view==='pipeline'&&<>
  {loadingTeams&&<p role="status" className="mt-2 text-xs text-[#81776b]">Loading authorized pipelines…</p>}{noteNotice&&!noteLoanId&&<p role="status" className="mt-2 text-xs text-[#74685b]">{noteNotice}</p>}{quickNotice&&!quickEdit&&<p role="status" className="mt-2 text-xs text-[#74685b]">{quickNotice}</p>}
  <div className="mt-4 overflow-x-auto border border-[#e2dcd4] bg-white"><table className="w-full min-w-[850px] border-collapse">
   <thead className="bg-[#f3eee8] text-[10px] uppercase tracking-wide text-[#7d756c]"><tr>{sortColumns.filter(([key])=>key!=='officer'||multiTeam).map(([key,label])=><th key={key} aria-sort={sort.key===key?(sort.direction==='asc'?'ascending':'descending'):'none'} className="border-b border-[#e2dcd4] px-4 py-3 text-left font-semibold"><button type="button" onClick={()=>toggleSort(key)} className={'inline-flex items-center gap-1 whitespace-nowrap hover:text-[#a26028] '+(sort.key===key?'text-[#a26028]':'')} title={'Sort by '+label}>{label}<span aria-hidden="true" className={sort.key===key?'':'opacity-40'}>{sort.key===key?(sort.direction==='asc'?'↑':'↓'):'↕'}</span></button></th>)}</tr></thead>
   <tbody>{shown.map(loan=><Fragment key={loan.id}><tr tabIndex={0} aria-label={"Open loan for "+loan.borrower} onClick={()=>setSelected(loan)} onKeyDown={e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setSelected(loan)}}} className="cursor-pointer hover:bg-[#fbf8f5] focus-visible:outline-2 focus-visible:outline-[#a26028]">
    <td className={td}><span className="font-semibold text-[#382d24]">{loan.borrower}</span></td>{multiTeam&&<td className={td}>{ownerName(loan)}</td>}
    <td className={td}><div className="font-semibold">{money(loan.amount)}</div></td>
    <td className={td}><div className="font-semibold">{loan.loanType}</div><div className="mt-1 text-[#857d75]">{loan.purpose}</div></td><td className={td}>{loan.processor||'Unassigned'}</td>
    <td className={td}>{quickCell(loan,'status','Status',loan.status,<span className={'inline-block px-2 py-1 text-[11px] '+(loan.status==='Cancelled'?'bg-[#f5e4e1] text-[#8f4840]':loan.status==='Clear to Close'?'bg-[#e6f1e9] text-[#306744]':loan.status==='Conditionally Approved'?'bg-[#f5eadb] text-[#91632d]':'bg-[#f1eee9] text-[#5f554a]')}>{loan.status}</span>)}</td>
    <td className={td}>{quickCell(loan,'contingency_removal','Contingency Removal',loan.contingencyRemoval,deadlineBadge(loan.contingencyRemoval,'Contingency Removal'))}</td><td className={td}>{quickCell(loan,'lock_exp','Lock Expiration',loan.locked?loan.lockExp:'',loan.locked?deadlineBadge(loan.lockExp,'Rate lock expiration'):'Floating')}</td><td className={td}>{quickCell(loan,'closing','Closing Date',loan.closing,deadlineBadge(loan.closing,'Closing Date'))}</td><td className={td}><div className="group relative"><div>{lastUpdate(loan)}</div><button type="button" onClick={e=>{e.stopPropagation();setSelected(loan)}} className="mt-1 text-left text-[#a26028] underline decoration-dotted underline-offset-4" aria-label={"View latest note for "+loan.borrower}>▤ {latestLog(loan.id)?"Hover for latest note":"No posted note"}</button><div className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 hidden w-72 whitespace-pre-wrap break-words border border-[#d8cec4] bg-white p-3 text-left text-xs shadow-lg group-hover:block group-focus-within:block" role="tooltip"><strong>{latestLog(loan.id)?.author||"File notes"}</strong><p className="mt-1 text-[#847a70]">{latestLog(loan.id)?new Date(latestLog(loan.id).createdAt).toLocaleString():""}</p><p className="mt-2">{latestLog(loan.id)?.content||loan.notes||"No note posted yet."}</p></div></div>{canEditLoan(loan.id)&&<button type="button" disabled={saving||loadingTeams} onClick={e=>{e.stopPropagation();setNoteLoanId(loan.id);setNoteNotice('')}} className="mt-2 text-xs font-semibold text-[#a26028] hover:underline">+ Note</button>}</td>
   </tr>{noteLoanId===loan.id&&<tr><td colSpan={multiTeam?10:9} className="border-b border-[#e2dcd4] bg-[#faf8f5] px-4 py-3"><form onSubmit={e=>{e.preventDefault();void post(loan.id)}} className="space-y-2"><label className="block text-xs font-semibold">Update for {loan.borrower}<textarea autoFocus rows={3} maxLength={4000} value={drafts[loan.id]??''} onChange={e=>setDrafts(p=>({...p,[loan.id]:e.target.value}))} placeholder="Enter today's file update…" className={'mt-2 '+input}/></label><div className="flex items-center justify-end gap-2"><span role="status" className="mr-auto text-xs text-[#81776b]">{noteNotice}</span><button type="button" disabled={saving} onClick={()=>{setNoteLoanId(null);setNoteNotice('')}} className="border border-[#ddd5ca] px-3 py-2 text-xs">Cancel</button><button type="submit" disabled={saving||!drafts[loan.id]?.trim()} className="bg-[#a26028] px-4 py-2 text-xs text-white disabled:opacity-50">{saving?'Posting…':'Post Note'}</button></div></form></td></tr>}</Fragment>)}{shown.length===0&&<tr><td colSpan={multiTeam?10:9} className="px-5 py-12 text-center text-sm text-[#888078]">No loans match these filters.</td></tr>}</tbody>
  </table></div>
  </>}
  {view==='funded'&&<section className="mt-5 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Post-Close Finalization</h2><p className="mt-2 text-xs text-[#82796f]">Complete the four administrative checkpoints before archiving a funded file.</p></div><button onClick={exportFunded} disabled={!funded.length} className="border border-[#a26028] px-4 py-2 text-xs font-semibold text-[#a26028] disabled:opacity-40">Export Funded CSV</button></div>
    {closeoutNotice&&<p role="status" className="text-xs text-[#675440]">{closeoutNotice}</p>}
    <div className="border border-[#e2dcd4] bg-white"><div className="border-b border-[#e2dcd4] bg-[#f7f3ef] px-5 py-3"><h3 className="text-sm font-semibold">Pending Closeout ({pendingCloseout.length})</h3></div>
    {pendingCloseout.map(loan=>{const count=closeoutFields.filter(([field])=>loan.closeoutChecks?.[field]).length;return <article key={loan.id} className="border-b border-[#eee8e0] p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-semibold">{loan.borrower}</h4><p className="mt-1 text-xs text-[#81776b]">{multiTeam?ownerName(loan)+' · ':''}{money(loan.amount)} · Funded {date(loan.fundedDate||loan.closing)} · LOA: {rosterFor(loan).find(m=>m.id===loan.loaUserId)?.name||'Unassigned'}</p></div><span className="text-xs font-semibold text-[#a26028]">{count} of 4 complete</span></div><div className="mt-3 h-1.5 bg-[#ede6dd]"><div className="h-full bg-[#a26028]" style={{width:count*25+'%'}}/></div><div className="mt-4 grid gap-3 sm:grid-cols-2">{closeoutFields.map(([field,label])=><label key={field} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!loan.closeoutChecks?.[field]} disabled={closeoutBusy||loadingTeams||!canEditLoan(loan.id)} onChange={e=>void saveCloseout(loan,'closeout_check',field,e.target.checked)} className="accent-[#a26028]"/>{label}</label>)}</div><div className="mt-4 flex flex-wrap items-center justify-between gap-2"><button onClick={()=>setSelected(loan)} className="text-xs text-[#a26028] hover:underline">View loan</button><button disabled={count!==4||closeoutBusy||loadingTeams||!canEditLoan(loan.id)} onClick={()=>void saveCloseout(loan,'closeout_finalize')} className="bg-[#a26028] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40">Finalize & Archive</button></div></article>})}
    {!pendingCloseout.length&&<p className="px-5 py-7 text-center text-xs text-[#81776b]">No funded loans awaiting closeout.</p>}</div>
    <div className="border border-[#e2dcd4] bg-white"><div className="border-b border-[#e2dcd4] bg-[#f7f3ef] px-5 py-3"><h3 className="text-sm font-semibold">Archived ({archived.length})</h3></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-xs"><thead><tr className="border-b border-[#e2dcd4]">{['Borrower','Loan Amount','Funded Date','Finalized',''].map(x=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{archived.map(loan=><tr key={loan.id} className="border-b border-[#eee8e0]"><td className="px-4 py-3 font-semibold">{loan.borrower}{multiTeam&&<div className="mt-1 font-normal text-[#81776b]">{ownerName(loan)}</div>}</td><td className="px-4 py-3">{money(loan.amount)}</td><td className="px-4 py-3">{date(loan.fundedDate||loan.closing)}</td><td className="px-4 py-3"><span className="font-semibold text-[#306744]">4 of 4 complete</span><div className="mt-1 text-[#81776b]">{loan.handoffAt?new Date(loan.handoffAt).toLocaleString():''}</div><div className="mt-1 text-[#81776b]">{finalizerName(loan)}</div></td><td className="px-4 py-3"><button onClick={()=>setSelected(loan)} className="mr-3 text-[#a26028]">View</button><button disabled={closeoutBusy||loadingTeams||!canEditLoan(loan.id)} onClick={()=>{if(window.confirm('Return this file to pending closeout?'))void saveCloseout(loan,'closeout_reopen')}} className="text-[#a26028] disabled:opacity-40">Reopen</button></td></tr>)}{!archived.length&&<tr><td colSpan={5} className="px-5 py-7 text-center text-[#81776b]">No finalized files yet.</td></tr>}</tbody></table></div></div>
    <div className="text-xs text-[#81776b]"><strong>Production summary:</strong> {funded.length} funded loans · {money(funded.reduce((sum,l)=>sum+l.amount,0))} total volume · {archived.length} finalized.</div>
   </section>}
  {view==='calendar'&&<section className="mt-5 border border-[#e2dcd4] bg-white">
   <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8e2dc] px-5 py-4"><div><h2 className="text-lg font-semibold">{monthDate.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2><p className="mt-1 text-xs text-[#81766b]">Dates update as you edit loans. Select an event to open its loan.</p></div><div className="flex gap-2"><button onClick={()=>changeMonth(-1)} aria-label="Previous month" className="border border-[#d8d0c7] px-4 py-2 text-sm">‹</button><button onClick={()=>setCalendarMonth(new Date().toISOString().slice(0,7))} className="border border-[#d8d0c7] px-3 py-2 text-xs">Today</button><button onClick={()=>changeMonth(1)} aria-label="Next month" className="border border-[#d8d0c7] px-4 py-2 text-sm">›</button></div></div>
   <div className="grid grid-cols-7 border-b border-[#e9e4de] bg-[#f7f3ef]">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=><div key={day} className="px-2 py-3 text-center text-[11px] font-semibold text-[#7f7469]">{day}</div>)}</div>
   <div className="grid grid-cols-7">{calendarDays.map(day=><div key={day.date} className={'min-h-[100px] border-b border-r border-[#e9e4de] p-1.5 sm:min-h-[123px] sm:p-2 '+(day.current?'bg-white':'bg-[#faf8f5]')}><div className={'text-right text-[11px] '+(day.current?'text-[#5c5148]':'text-[#b2aaa1]')}>{day.number}</div><div className="mt-1 space-y-1">{calendarEvents.filter(event=>event.day===day.date).map((event,i)=><button key={event.loan.id+'-'+event.type+'-'+i} onClick={()=>{setCalendarTooltip(null);setSelected(event.loan)}} onMouseEnter={e=>showCalendarTooltip(event,e.currentTarget)} onMouseLeave={()=>setCalendarTooltip(null)} onFocus={e=>showCalendarTooltip(event,e.currentTarget)} onBlur={()=>setCalendarTooltip(null)} onKeyDown={e=>{if(e.key==='Escape')setCalendarTooltip(null)}} aria-label={event.type+' — '+event.loan.borrower+' — '+date(event.day)} className={'block w-full truncate rounded-sm px-1 py-1 text-left text-[9px] sm:text-[10px] '+event.color}><span className="font-semibold">{event.type}</span><span className="hidden sm:inline"> · {event.loan.borrower}</span></button>)}</div></div>)}</div>
   <div className="flex flex-wrap gap-3 px-5 py-4 text-[11px] text-[#756d65]">{['Closing','Contingency','Lock expiration','Submitted','Conditional approval','Funded'].map(type=><span key={type}>{type}</span>)}</div>
  </section>}
  {meeting&&<section className="mt-7 border border-[#ddd5cb] bg-white p-6">
   <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#a26028]">All Active Loans</p><h2 className="mt-1 text-lg font-semibold">Pipeline Update</h2><p className="mt-2 text-xs text-[#82796f]">Update every active loan here, or open an individual loan from the pipeline to add a single note. Both views use the same activity log.</p>
   <div className="mt-5 space-y-4">{active.map(loan=><div key={loan.id} className="border border-[#e6dfd7] p-4"><button onClick={()=>setSelected(loan)} className="text-sm font-semibold text-[#62452d]">{loan.borrower}</button><p className="mb-4 mt-1 text-[11px] text-[#82796f]">{loan.status} · Closing {date(loan.closing)}</p>{renderLog(loan.id)}</div>)}</div>
  </section>}
  {calendarTooltip&&view==='calendar'&&createPortal(<div role="tooltip" className="pointer-events-none fixed z-[100] border border-[#d8cec4] bg-white p-3 text-[#292621] shadow-lg" style={{left:calendarTooltip.x,top:calendarTooltip.y,width:'min(300px, calc(100vw - 24px))',transform:calendarTooltip.above?'translateY(-100%)':undefined}}><p className="text-[11px] font-semibold uppercase tracking-wide text-[#a26028]">{calendarTooltip.type}</p><p className="mt-1 break-words text-sm font-semibold">{calendarTooltip.borrower}</p><p className="mt-1 text-xs text-[#74685b]">{date(calendarTooltip.day)}{calendarTooltip.officer?' · '+calendarTooltip.officer:''}</p></div>,document.body)}
  {selected&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><div role="dialog" aria-modal="true" aria-label="Loan details" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-xl"><div className="flex justify-between gap-3"><div><p className="text-[11px] uppercase tracking-wide text-[#a26028]">Loan detail</p><h2 className="mt-2 text-xl font-semibold">{selected.borrower}</h2></div><button aria-label="Close details" onClick={()=>setSelected(null)} className="text-xl text-[#71695f]">×</button></div><div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">{[['Subject Property',selected.propertyAddress||'Not entered'],['Amount',money(selected.amount)],['Type',selected.loanType+' · '+selected.purpose],['Loan Officer',ownerName(selected)],['Processor',rosterFor(selected).find(m=>m.id===selected.processorUserId)?.name||selected.processor||'Unassigned'],['LOA',rosterFor(selected).find(m=>m.id===selected.loaUserId)?.name||(selected.loaUserId?'Former team member':'Unassigned')],['Status',selected.status],['Rate lock',selected.locked?'Locked':'Floating'],['Lock expiration',date(selected.lockExp)],['Submitted',date(selected.submitted)],['Conditional approval',date(selected.approval)],['Estimated close',date(selected.closing)],['Contingency removal',date(selected.contingencyRemoval)],['Funded date',date(selected.fundedDate)]].map(([label,value])=><div key={label} className="border-b border-[#e6e0d9] py-2"><div className="text-[#81786e]">{label}</div><div className="mt-1 font-medium">{value}</div></div>)}</div><div className="mt-5"><h3 className="mb-3 text-sm font-semibold">File Tracking</h3><FileTracking loan={selected}/><p className="mt-2 text-[11px] text-[#81776b]">Update tracking under Edit Loan and save.</p></div><div className="mt-6 border-t border-[#e6dfd7] pt-5">{renderLog(selected.id)}</div><div className="mt-5 border-t border-[#e8e1d9] pt-4"><p className="text-[11px] font-semibold text-[#81776c]">General File Notes</p><p className="mt-2 whitespace-pre-wrap text-xs">{selected.notes||'No general notes.'}</p></div><div className="mt-5 flex justify-end gap-2"><button onClick={()=>setSelected(null)} className="border border-[#d5cfc7] px-4 py-2 text-xs">Close</button><button disabled={selected.status==='Cancelled'} title={selected.status==='Cancelled'?'Reactivate this loan before generating a progress report':undefined} onClick={()=>{setAgentReport(selected);setSelected(null)}} className="border border-[#a26028] px-4 py-2 text-xs font-semibold text-[#a26028] disabled:opacity-40">Agent Progress Report</button><button disabled={!canEditLoan(selected.id)} onClick={()=>{setEditorError('');setEditing({...selected});setSelected(null)}} className="bg-[#a26028] px-4 py-2 text-xs text-white">Edit loan</button></div></div></div>}
  {editing&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-3 sm:p-5" onMouseDown={e=>{if(e.target===e.currentTarget&&!rosterLoading&&!saving)setEditing(null)}}>
   <form onSubmit={e=>{e.preventDefault();void save(editing)}} role="dialog" aria-modal="true" aria-label={editing.id?'Edit loan':'Add loan'} className="flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden bg-[#fcfaf8] shadow-2xl">
     <div className="flex items-start justify-between gap-4 border-b border-[#e7e0d8] bg-white px-6 py-5">
       <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#a26028]">Pipeline Manager</p><h2 className="mt-1 text-xl font-semibold">{editing.id?'Edit Loan':'Add New Loan'}</h2><p className="mt-1 text-xs text-[#847c72]">Organize loan details, critical dates, and milestones.</p></div>
       <button type="button" aria-label="Close loan editor" disabled={rosterLoading||saving} onClick={()=>setEditing(null)} className="px-2 text-2xl text-[#6d655d]">×</button>
     </div>
     <div className="space-y-6 overflow-y-auto px-6 py-5">
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">01 · Loan Information</p><p className="mt-1 text-[11px] text-[#857c72]">Basic file details and ownership</p></div>
         <div className="grid gap-4 sm:grid-cols-2">
           <label className="text-xs font-medium">Loan Officer<select value={editing.id?loanWorkspace(editing.id):newLoanTeamId||workspaceId} disabled={!!editing.id||rosterLoading||saving} onChange={e=>void changeNewLoanTeam(e.target.value)} className={'mt-1.5 disabled:bg-[#f7f3ef] '+input}>{(editing.id?workspaceChoices.filter(w=>w.id===loanWorkspace(editing.id)):writableTeams).map(w=><option key={w.id} value={w.id}>{w.name.replace(/ Team$/,'')}</option>)}</select>{rosterLoading&&<span className="mt-1 block text-[11px] text-[#81776b]">Loading team…</span>}{editing.id&&<span className="mt-1 block text-[11px] text-[#81776b]">Existing loan ownership is fixed.</span>}</label>
           <label className="text-xs font-medium">Borrower Name<input required maxLength={120} value={editing.borrower} onChange={e=>setEditing({...editing,borrower:e.target.value})} placeholder="Borrower name" className={'mt-1.5 '+input}/></label>
           <label className="text-xs font-medium">Subject Property Address<input maxLength={160} value={editing.propertyAddress??''} onChange={e=>setEditing({...editing,propertyAddress:e.target.value})} placeholder="123 Main Street" className={'mt-1.5 '+input}/></label><label className="text-xs font-medium">Loan Amount<input inputMode="numeric" value={money(editing.amount)} onChange={e=>{const digits=e.target.value.replace(/[^0-9]/g,'').slice(0,12);setEditing({...editing,amount:Number(digits)})}} className={'mt-1.5 '+input}/></label>
           <label className="text-xs font-medium">Purpose<select value={editing.purpose} onChange={e=>setEditing({...editing,purpose:e.target.value as Loan['purpose']})} className={'mt-1.5 '+input}><option>Purchase</option><option>Refi</option></select></label>
           <label className="text-xs font-medium">Loan Program<select value={editing.loanType} onChange={e=>setEditing({...editing,loanType:e.target.value})} className={'mt-1.5 '+input}>{['VA','Conventional','FHA','USDA','Jumbo','Other'].map(t=><option key={t}>{t}</option>)}</select></label>
           <label className="text-xs font-medium">Processor<select disabled={rosterLoading||saving} value={editing.processorUserId??''} onChange={e=>setEditing({...editing,processorUserId:e.target.value,processor:editorRoster.find(m=>m.id===e.target.value)?.name??''})} className={'mt-1.5 '+input}><option value="">Unassigned</option>{editing.processorUserId&&!editorRoster.some(m=>m.id===editing.processorUserId&&m.role==='processor')&&<option value={editing.processorUserId} disabled>Former assignment — select replacement</option>}{editorRoster.filter(m=>m.role==='processor').map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
           <label className="text-xs font-medium">Loan Officer Assistant<select disabled={rosterLoading||saving} value={editing.loaUserId??''} onChange={e=>setEditing({...editing,loaUserId:e.target.value})} className={'mt-1.5 '+input}><option value="">Unassigned</option>{editing.loaUserId&&!editorRoster.some(m=>m.id===editing.loaUserId&&m.role==='assistant')&&<option value={editing.loaUserId} disabled>Former assignment — select replacement</option>}{editorRoster.filter(m=>m.role==='assistant').map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
           
           <label className="text-xs font-medium">Current Status<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value as Status})} className={'mt-1.5 '+input}>{statuses.filter(st=>st!=='Cancelled'||data.find(l=>l.id===editing.id)?.status!=='Funded').map(st=><option key={st}>{st}</option>)}</select></label>
         </div>
       </section>
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">02 · Important Dates</p><p className="mt-1 text-[11px] text-[#857c72]">These dates automatically appear in Calendar Tracker.</p></div>
         <div className="grid gap-4 sm:grid-cols-2">
           {([['contingencyRemoval','Contingency Removal'],['closing','Scheduled Closing'],['submitted','Submitted'],['approval','Conditional Approval']] as const).map(([field,label])=><label key={field} className="text-xs font-medium">{label}<input type="date" value={editing[field]} onChange={e=>setEditing({...editing,[field]:e.target.value})} className={'mt-1.5 '+input}/></label>)}
           <label className="text-xs font-medium">Rate Status<select value={editing.locked?'Locked':'Floating'} onChange={e=>setEditing({...editing,locked:e.target.value==='Locked',lockExp:e.target.value==='Locked'?editing.lockExp:''})} className={'mt-1.5 '+input}><option>Floating</option><option>Locked</option></select></label>
           <label className="text-xs font-medium">Lock Expiration<input type="date" disabled={!editing.locked} value={editing.lockExp} onChange={e=>setEditing({...editing,lockExp:e.target.value})} className={'mt-1.5 disabled:opacity-40 '+input}/></label>
           <label className="text-xs font-medium">Funded Date<input type="date" value={editing.fundedDate} onChange={e=>setEditing({...editing,fundedDate:e.target.value})} className={'mt-1.5 '+input}/></label>
         </div>
       </section>
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">03 · File Tracking</p><p className="mt-1 text-[11px] text-[#857c72]">Select one status per item. Internal tracking only.</p></div><FileTracking loan={editing} onChange={setEditing}/></section>
       <section className="border border-[#e8e1d9] bg-white p-5">
         <div className="mb-4"><p className="text-sm font-semibold">04 · File Notes</p><p className="mt-1 text-[11px] text-[#857c72]">General file notes. Weekly meeting follow-ups are tracked separately.</p></div>
         <label className="text-xs font-medium">Loan Notes<textarea value={editing.notes} maxLength={2500} onChange={e=>setEditing({...editing,notes:e.target.value})} rows={4} placeholder="Key file information, lender updates, and considerations…" className={'mt-1.5 '+input}/></label>
       </section>
       <p className="text-xs text-[#a26028]">Changes are saved to your authorized team workspace.</p>{editorError&&<p role="alert" className="text-xs text-red-700">{editorError}</p>}
     </div>
     <div className="flex justify-end gap-3 border-t border-[#e7e0d8] bg-white px-6 py-4"><button type="button" disabled={rosterLoading||saving} onClick={()=>setEditing(null)} className="border border-[#d6cfc7] px-5 py-2.5 text-xs font-semibold">Cancel</button><button disabled={saving||rosterLoading} type="submit" className="bg-[#a26028] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving?'Saving…':'Save Loan'}</button></div>
   </form>
  </div>}
  {agentReport&&<LoanProgressReport loan={data.find(loan=>loan.id===agentReport.id)??agentReport} profile={teamContexts[loanWorkspace(agentReport.id)]?.profile??null} readOnly={!canEditLoan(agentReport.id)} onSave={async(content,generated)=>{await persist({action:'agent_report',loanId:agentReport.id,content,generated},loanWorkspace(agentReport.id));await refreshPipeline()}} onClose={()=>setAgentReport(null)}/>}
  {printReport&&<div className="fixed inset-0 z-[80] overflow-auto bg-black/50 p-3 sm:p-6" onMouseDown={event=>{if(event.target===event.currentTarget)setPrintReport(false)}}>
   <div className="mx-auto max-w-[1150px] bg-white shadow-xl">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e0d8] px-6 py-4 print:hidden">
     <div><h2 className="text-base font-semibold">Pipeline Meeting Sheet Preview</h2><p className="mt-1 text-xs text-[#81766b]">Active loans only · Handwritten meeting notes (landscape) or brief daily email</p></div>
     <div className="flex flex-wrap items-center gap-3"><button disabled={!!reportBusy} onClick={()=>void copyReport()} className="border border-[#a26028] px-4 py-2 text-xs font-semibold text-[#a26028] disabled:opacity-60">{reportBusy==='copy'?'Copying…':reportCopied?'✓ Copied' :'Copy Daily Email Update'}</button><button disabled={!!reportBusy} onClick={()=>void printPipeline()} className="bg-[#a26028] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">{reportBusy==='print'?'Preparing…':'Print / Save PDF'}</button><span role="status" className="text-xs text-[#74685b]">{reportNotice}</span><button aria-label="Close print preview" onClick={()=>setPrintReport(false)} className="border border-[#ded6cc] px-3 py-2 text-xs">Close</button></div>
    </div>
    <section id="pipeline-print-report" className="bg-white px-7 py-7 text-[#28241f] sm:px-9">
     <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#a26028] pb-4"><div><div className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#a26028]">LG Loan Toolbox</div><h1 className="mt-1 text-2xl font-semibold">Pipeline Meeting Sheet</h1><p className="mt-1 text-xs text-[#726a62]">Internal team meeting · Active files · Confidential</p></div><div className="text-right text-xs text-[#63594f]"><p><strong>Generated:</strong> {new Date().toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}</p><p className="mt-1"><strong>Prepared by:</strong> {author}</p></div></div>
     <div className="my-5 flex flex-wrap gap-7 text-xs"><div><span className="text-[#81776b]">Active loans</span><p className="mt-1 text-xl font-semibold">{active.length}</p></div><div><span className="text-[#81776b]">Pipeline volume</span><p className="mt-1 text-xl font-semibold">{money(active.reduce((total,l)=>total+l.amount,0))}</p></div><div><span className="text-[#81776b]">Closing this month</span><p className="mt-1 text-xl font-semibold">{closingMonth.length}</p></div><div><span className="text-[#81776b]">Closing volume this month</span><p className="mt-1 text-xl font-semibold">{money(closingMonth.reduce((v,l)=>v+l.amount,0))}</p></div></div>
     <div className="space-y-4">
      {reportLoans.map(loan=><article key={loan.id} className="meeting-loan border border-[#bfb5aa]">
       <div className="flex items-start justify-between gap-3 border-b border-[#d6cfc6] bg-[#f3eee8] px-3 py-2"><div><h2 className="text-sm font-semibold">{loan.borrower}</h2><p className="mt-1 text-[11px] text-[#62594f]">{loan.propertyAddress||'Property address not entered'}</p></div><div className="text-right"><p className="text-sm font-semibold">{money(loan.amount)} · {loan.loanType} {loan.purpose}</p><p className="mt-1 text-[11px] font-semibold text-[#79512e]">{loan.status}</p></div></div>
       <div className="px-3 py-2.5">
        <div className="grid grid-cols-3 gap-x-4 gap-y-1.5 text-[10px]">
         {[['Loan Officer',ownerName(loan)],['Processor',rosterFor(loan).find(m=>m.id===loan.processorUserId)?.name||loan.processor||'Unassigned'],['LOA',rosterFor(loan).find(m=>m.id===loan.loaUserId)?.name||(loan.loaUserId?'Former team member':'Unassigned')],['Submitted',date(loan.submitted)],['Conditional Approval',date(loan.approval)],['Contingency Removal',loan.purpose==='Refi'?'N/A':date(loan.contingencyRemoval)],['Rate Status',loan.locked?'Locked':'Floating'],['Lock Expiration',loan.locked?date(loan.lockExp):'—'],['Scheduled Closing',date(loan.closing)]].map(([label,value])=><div key={label} className="min-w-0 break-words"><span className="text-[#726a62]">{label}: </span><strong>{value}</strong></div>)}
        </div>
        <div className="mt-2.5 grid grid-cols-4 gap-2 border-y border-[#ded6cc] py-2 text-[10px]">{trackingSummary(loan).map(([label,value])=><div key={label}><span className="text-[#726a62]">{label}: </span><strong>{value}</strong></div>)}</div>
        <div className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-[#726a62]">Meeting Notes / Action Items</div>
        {[0,1,2,3].map(i=><div key={i} className="meeting-line h-[23px] border-b border-[#cfc6bb]"/>)}
       </div>
      </article>)}
      {!reportLoans.length&&<p className="py-7 text-center text-xs text-[#81776b]">No active loans to review.</p>}
     </div>
     <p className="mt-4 border-t border-[#e5dfd7] pt-2 text-[10px] text-[#81776b]">Confidential · Internal team use only · Record meeting follow-ups in Loan Pilot after the meeting.</p>
    </section>
   </div>

  </div>}
  <div className="mt-6 flex flex-wrap justify-between gap-3 text-xs text-[#827b73]"><p>Adapted from Loan Pilot's core pipeline fields and weekly operations workflow.</p><Link href="/teams" className="text-[#a26028] underline">Manage team access →</Link></div>
 </div>
}
