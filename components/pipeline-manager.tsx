'use client'

import {useMemo,useState} from 'react'
import Link from 'next/link'

type Status='Active'|'Submitted'|'Approved w/ Conditions'|'CTC'|'Suspended'|'Pending Sale'|'Funded'|'Paid'|'Denied'|'Withdrawn'
type Loan={id:string;borrower:string;amount:number;purpose:'Purchase'|'Refi';loanType:string;processor:string;status:Status;locked:boolean;lockExp:string;submitted:string;approval:string;closing:string;notes:string}
const statuses:Status[]=['Active','Submitted','Approved w/ Conditions','CTC','Suspended','Pending Sale','Funded','Paid','Denied','Withdrawn']
const closed=['Funded','Paid','Denied','Withdrawn']
const loansExample:Loan[]=[
 {id:'example-a',borrower:'Example: VA Purchase',amount:650000,purpose:'Purchase',loanType:'VA',processor:'Processor A',status:'Approved w/ Conditions',locked:true,lockExp:'2027-01-05',submitted:'2026-12-01',approval:'2026-12-08',closing:'2027-01-12',notes:'Illustrative sample only. Review remaining conditions at the next pipeline meeting.'},
 {id:'example-b',borrower:'Example: Conventional Purchase',amount:485000,purpose:'Purchase',loanType:'Conventional',processor:'Processor B',status:'CTC',locked:true,lockExp:'2027-01-15',submitted:'2026-12-03',approval:'2026-12-07',closing:'2026-12-29',notes:'Illustrative sample only. Confirm closing package and final figures.'},
 {id:'example-c',borrower:'Example: VA Refinance',amount:380000,purpose:'Refi',loanType:'VA',processor:'Processor A',status:'Submitted',locked:false,lockExp:'',submitted:'2026-12-06',approval:'',closing:'2027-01-22',notes:'Illustrative sample only. Await underwriting response.'},
]
const blank:Loan={id:'',borrower:'',amount:0,purpose:'Purchase',loanType:'VA',processor:'',status:'Active',locked:false,lockExp:'',submitted:'',approval:'',closing:'',notes:''}
const money=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value)
const date=(value:string)=>value?new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—'
const input='w-full border border-[#ddd5ca] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#a26028]'
const td='border-b border-[#e8e1d8] px-4 py-4 text-left text-xs'
export default function PipelineManager(){
 const [data,setData]=useState<Loan[]>(loansExample)
 const [search,setSearch]=useState('')
 const [status,setStatus]=useState('All')
 const [includeClosed,setIncludeClosed]=useState(false)
 const [sortBy,setSortBy]=useState<'closing'|'borrower'|'amount'>('closing')
 const [selected,setSelected]=useState<Loan|null>(null)
 const [editing,setEditing]=useState<Loan|null>(null)
 const [meeting,setMeeting]=useState(false)
 const [meetingNotes,setMeetingNotes]=useState<Record<string,string>>({})
 const active=data.filter(l=>!closed.includes(l.status))
 const shown=useMemo(()=>data.filter(l=>(includeClosed||!closed.includes(l.status))&&(status==='All'||l.status===status)&&[l.borrower,l.loanType,l.processor,l.notes].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sortBy==='borrower'?a.borrower.localeCompare(b.borrower):sortBy==='amount'?b.amount-a.amount:(a.closing||'9999').localeCompare(b.closing||'9999')),[data,search,status,includeClosed,sortBy])
 function save(loan:Loan){
  if(!loan.borrower.trim()||!Number.isFinite(loan.amount)||loan.amount<0)return
  if(loan.id)setData(d=>d.map(l=>l.id===loan.id?loan:l))
  else setData(d=>[{...loan,id:'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2,6)},...d])
  setEditing(null);setSelected(null)
 }
 return <div className="mx-auto max-w-[1280px] px-5 py-8 text-[#292621] lg:px-9">
  <div className="flex flex-wrap items-end justify-between gap-4">
   <div><div className="text-[11px] font-medium uppercase tracking-[.16em] text-[#a26028]">Native Module</div><h1 className="mt-2 text-3xl font-semibold tracking-tight">Pipeline Manager</h1><p className="mt-2 text-sm text-[#746f68]">Your pipeline, milestones, and weekly team review in one place.</p></div>
   <div className="flex flex-wrap gap-2"><button onClick={()=>setMeeting(v=>!v)} className="border border-[#cfc6bb] bg-white px-4 py-2.5 text-xs font-medium">{meeting?'Exit meeting':'Tuesday Pipeline Review'}</button><button onClick={()=>setEditing({...blank})} className="bg-[#a26028] px-4 py-2.5 text-xs font-semibold text-white">+ Add Loan</button></div>
  </div>
  <div role="status" className="mt-6 border-l-[3px] border-[#a26028] bg-[#f1eae2] px-4 py-3 text-xs leading-5 text-[#675440]"><strong>Interactive development preview.</strong> These are fictional examples. Edits and meeting notes are temporary and are not saved to Loan Pilot or Supabase. Please do not enter real borrower information yet.</div>
  <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   {[{name:'Active Loans',value:String(active.length),sub:'Open pipeline'},{name:'Pipeline Volume',value:money(active.reduce((v,l)=>v+l.amount,0)),sub:'Active loan amounts'},{name:'Clear to Close',value:String(active.filter(l=>l.status==='CTC').length),sub:'Ready for closing'},{name:'Needs Attention',value:String(active.filter(l=>['Suspended','Approved w/ Conditions','Pending Sale'].includes(l.status)).length),sub:'Conditions or dependencies'}].map(metric=><div key={metric.name} className="border border-[#e2dcd4] bg-white px-5 py-4"><div className="text-xs text-[#79726b]">{metric.name}</div><div className="mt-2 text-2xl font-semibold tracking-tight">{metric.value}</div><div className="mt-2 text-[11px] text-[#9a9085]">{metric.sub}</div></div>)}
  </div>
  <div className="mt-7 flex flex-wrap items-center gap-2">
   <input aria-label="Search pipeline" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search borrower, processor, notes…" className="min-w-[220px] flex-1 border border-[#ded6cc] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#a26028]"/>
   <select aria-label="Filter loan status" value={status} onChange={e=>setStatus(e.target.value)} className="border border-[#ded6cc] bg-white px-3 py-2.5 text-xs"><option value="All">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select>
   <select aria-label="Sort loans" value={sortBy} onChange={e=>setSortBy(e.target.value as typeof sortBy)} className="border border-[#ded6cc] bg-white px-3 py-2.5 text-xs"><option value="closing">Closing date</option><option value="borrower">Borrower</option><option value="amount">Loan amount</option></select>
   <label className="flex items-center gap-2 px-2 text-xs text-[#726d67]"><input type="checkbox" checked={includeClosed} onChange={e=>setIncludeClosed(e.target.checked)} className="accent-[#a26028]"/> Show closed</label>
  </div>
  <div className="mt-4 overflow-x-auto border border-[#e2dcd4] bg-white"><table className="w-full min-w-[850px] border-collapse">
   <thead className="bg-[#f3eee8] text-[10px] uppercase tracking-wide text-[#7d756c]"><tr>{['Borrower','Loan','Purpose','Processor','Status','Lock Exp.','Closing',''].map(label=><th key={label} className="border-b border-[#e2dcd4] px-4 py-3 text-left font-semibold">{label}</th>)}</tr></thead>
   <tbody>{shown.map(loan=><tr key={loan.id} className="hover:bg-[#fbf8f5]">
    <td className={td}><button onClick={()=>setSelected(loan)} className="font-semibold text-[#382d24] hover:text-[#a26028]">{loan.borrower}</button></td>
    <td className={td}><div className="font-semibold">{money(loan.amount)}</div><div className="mt-1 text-[#857d75]">{loan.loanType}</div></td>
    <td className={td}>{loan.purpose}</td><td className={td}>{loan.processor||'Unassigned'}</td>
    <td className={td}><span className={'inline-block px-2 py-1 text-[11px] '+(loan.status==='CTC'?'bg-[#e6f1e9] text-[#306744]':loan.status==='Approved w/ Conditions'?'bg-[#f5eadb] text-[#91632d]':'bg-[#f1eee9] text-[#5f554a]')}>{loan.status}</span></td>
    <td className={td}>{loan.locked?date(loan.lockExp):'Floating'}</td><td className={td}>{date(loan.closing)}</td>
    <td className={td}><button onClick={()=>setSelected(loan)} className="text-[#a26028]">Details →</button></td>
   </tr>)}{shown.length===0&&<tr><td colSpan={8} className="px-5 py-12 text-center text-sm text-[#888078]">No loans match these filters.</td></tr>}</tbody>
  </table></div>
  {meeting&&<section className="mt-7 border border-[#ddd5cb] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Weekly Pipeline Review</h2><span className="text-xs text-[#a26028]">Meeting-mode preview</span></div><p className="mt-2 text-xs text-[#82796f]">Review each open loan, record the next action, and identify who owns it. Notes are not synchronized yet.</p><div className="mt-5 divide-y divide-[#e8e2dc]">{active.map(loan=><div key={loan.id} className="grid gap-2 py-4 md:grid-cols-[220px_1fr]"><div><button onClick={()=>setSelected(loan)} className="text-left text-sm font-semibold text-[#614126]">{loan.borrower}</button><p className="mt-1 text-[11px] text-[#847a70]">{loan.status} · Closing {date(loan.closing)}</p></div><textarea aria-label={'Next actions for '+loan.borrower} value={meetingNotes[loan.id]??''} onChange={e=>setMeetingNotes(n=>({...n,[loan.id]:e.target.value}))} rows={2} placeholder="Next action, owner, blockers…" className="w-full border border-[#ddd5cc] bg-[#fcfaf8] px-3 py-2 text-xs outline-none focus:border-[#a26028]"/></div>)}</div></section>}
  {selected&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><div role="dialog" aria-modal="true" aria-label="Loan details" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-xl"><div className="flex justify-between gap-3"><div><p className="text-[11px] uppercase tracking-wide text-[#a26028]">Loan detail</p><h2 className="mt-2 text-xl font-semibold">{selected.borrower}</h2></div><button aria-label="Close details" onClick={()=>setSelected(null)} className="text-xl text-[#71695f]">×</button></div><div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">{[['Amount',money(selected.amount)],['Type',selected.loanType+' · '+selected.purpose],['Processor',selected.processor||'Unassigned'],['Status',selected.status],['Rate lock',selected.locked?'Locked':'Floating'],['Lock expiration',date(selected.lockExp)],['Submitted',date(selected.submitted)],['Conditional approval',date(selected.approval)],['Estimated close',date(selected.closing)]].map(([label,value])=><div key={label} className="border-b border-[#e6e0d9] py-2"><div className="text-[#81786e]">{label}</div><div className="mt-1 font-medium">{value}</div></div>)}</div><p className="mt-5 text-xs leading-6">{selected.notes||'No notes.'}</p><div className="mt-5 flex justify-end gap-2"><button onClick={()=>setSelected(null)} className="border border-[#d5cfc7] px-4 py-2 text-xs">Close</button><button onClick={()=>{setEditing({...selected});setSelected(null)}} className="bg-[#a26028] px-4 py-2 text-xs text-white">Edit loan</button></div></div></div>}
  {editing&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setEditing(null)}}><form onSubmit={e=>{e.preventDefault();save(editing)}} role="dialog" aria-modal="true" aria-label="Edit loan" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-xl"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold">{editing.id?'Edit loan':'Add loan'} <span className="text-xs font-normal text-[#a26028]">Demo only</span></h2><button type="button" onClick={()=>setEditing(null)} className="text-xl text-[#6d655d]">×</button></div><div className="mt-5 grid gap-4 sm:grid-cols-2">
   <label className="text-xs">Borrower<input required maxLength={120} value={editing.borrower} onChange={e=>setEditing({...editing,borrower:e.target.value})} className={'mt-1 '+input}/></label>
   <label className="text-xs">Loan Amount<input min={0} type="number" value={editing.amount} onChange={e=>setEditing({...editing,amount:Number(e.target.value)})} className={'mt-1 '+input}/></label>
   <label className="text-xs">Purpose<select value={editing.purpose} onChange={e=>setEditing({...editing,purpose:e.target.value as Loan['purpose']})} className={'mt-1 '+input}><option>Purchase</option><option>Refi</option></select></label>
   <label className="text-xs">Loan Type<select value={editing.loanType} onChange={e=>setEditing({...editing,loanType:e.target.value})} className={'mt-1 '+input}>{['VA','Conventional','FHA','USDA','Jumbo','Other'].map(t=><option key={t}>{t}</option>)}</select></label>
   <label className="text-xs">Processor<input maxLength={120} value={editing.processor} onChange={e=>setEditing({...editing,processor:e.target.value})} placeholder="Assignment requires team integration" className={'mt-1 '+input}/></label>
   <label className="text-xs">Status<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value as Status})} className={'mt-1 '+input}>{statuses.map(st=><option key={st}>{st}</option>)}</select></label>
   <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={editing.locked} onChange={e=>setEditing({...editing,locked:e.target.checked})} className="accent-[#a26028]"/> Rate locked</label>
   {([['lockExp','Lock expiration'],['submitted','Submitted'],['approval','Conditional approval'],['closing','Expected closing']] as const).map(([field,label])=><label className="text-xs" key={field}>{label}<input type="date" value={editing[field]} onChange={e=>setEditing({...editing,[field]:e.target.value})} className={'mt-1 '+input}/></label>)}
   <label className="text-xs sm:col-span-2">Notes<textarea value={editing.notes} maxLength={2500} onChange={e=>setEditing({...editing,notes:e.target.value})} rows={3} className={'mt-1 '+input}/></label>
  </div><p className="mt-4 text-xs text-[#a26028]">Demo: Changes reset when you refresh. Do not enter real borrower data.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={()=>setEditing(null)} className="border border-[#d6cfc7] px-4 py-2 text-xs">Cancel</button><button type="submit" className="bg-[#a26028] px-5 py-2 text-xs text-white">Save demo loan</button></div></form></div>}
  <div className="mt-6 flex flex-wrap justify-between gap-3 text-xs text-[#827b73]"><p>Adapted from Loan Pilot's core pipeline fields and weekly operations workflow.</p><Link href="/teams" className="text-[#a26028] underline">Manage team access →</Link></div>
 </div>
}
