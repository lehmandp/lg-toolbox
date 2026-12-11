'use client'
import {useState} from 'react'
import {printReportElement} from '@/lib/print-report'

export type ProgressLoan={borrower:string;loanType:string;purpose:string;status:string;closing:string;contingencyRemoval:string;propertyAddress?:string;agentUpdate?:string;agentReportGeneratedAt?:string}
export type ReportProfile={full_name?:string;company?:string;nmls?:string;company_nmls?:string;phone?:string;email?:string;website?:string;license_state?:string;license_number?:string;tagline?:string;disclosure?:string;logo_url?:string;headshot_url?:string}
type Props={loan:ProgressLoan;profile:ReportProfile|null;readOnly?:boolean;onSave:(message:string,generated:boolean)=>Promise<void>;onClose:()=>void}
const fmt=(v:string)=>v?new Date(v+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'To be confirmed'
const phoneFormat=(v?:string)=>{if(!v)return '';const digits=v.replace(/\D/g,'');const n=digits.length===11&&digits.startsWith('1')?digits.slice(1):digits;return n.length===10?'('+n.slice(0,3)+')'+n.slice(3,6)+'-'+n.slice(6):v}
const stages=['Submitted','Approved','Clear to Close','Docs','Funded']
const stageIndex:Record<string,number>={'Submitted':0,'Conditionally Approved':1,'Resubmitted':1,'Clear to Close':2,'Docs Out':3,'Docs Signed':3,'Funded':4}
export default function LoanProgressReport({loan,profile,readOnly=false,onSave,onClose}:Props){
 const [message,setMessage]=useState(loan.agentUpdate||'We are making progress toward closing and will continue to keep everyone informed. Please let us know if you need anything from our team.')
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState<'save'|'copy'|'print'|null>(null)
 const [completed,setCompleted]=useState<'save'|'copy'|'print'|null>(null)
 const current=stageIndex[loan.status]??0
 const prepared=new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})
 const disclosure=[profile?.nmls?'Individual NMLS #'+profile.nmls:'',profile?.company_nmls?'Company NMLS #'+profile.company_nmls:'',[profile?.license_state,profile?.license_number].filter(Boolean).join(' ')].filter(Boolean).join(' · ')
 const phone=phoneFormat(profile?.phone)
 const text=['LOAN PROGRESS REPORT',loan.propertyAddress||'Subject property not yet entered','Prepared '+prepared,'Current status: '+loan.status,'Contingency removal: '+fmt(loan.contingencyRemoval),'Scheduled closing: '+fmt(loan.closing),'','Your Loan Update:',message,'','Thank you for the opportunity to work together on this transaction. Our team is available to assist throughout the process and help support a smooth closing.',profile?.full_name,profile?.company,phone,profile?.email,profile?.website,disclosure,profile?.disclosure,'Anticipated dates and loan status are subject to change.'].filter(v=>v!==undefined).join('\n')
 async function act(kind:'save'|'copy'|'print'){
  if(busy)return
  setBusy(kind);setCompleted(null);setNotice(kind==='copy'?'Copying…':kind==='print'?'Preparing print preview…':'Saving update…')
  try{
   if(kind==='copy'){await navigator.clipboard.writeText(text);setCompleted('copy');setNotice('Copied to clipboard.');if(!readOnly)try{await onSave(message,true)}catch{setNotice('Copied to clipboard, but the update could not be saved.')}}
   else if(kind==='print'){if(!readOnly)await onSave(message,true);await printReportElement('agent-progress-print','portrait');setCompleted('print');setNotice('Print dialog opened.')}
   else{if(!readOnly)await onSave(message,false);setCompleted('save');setNotice('Agent-facing update saved.')}
  }catch(e){setNotice(e instanceof Error?e.message:'Unable to prepare report.')}
  finally{setBusy(null)}
 }
 return <div className="fixed inset-0 z-[90] overflow-auto bg-black/50 p-3 sm:p-6" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
  <div className="mx-auto max-w-[790px] bg-white shadow-xl">
   <div className="space-y-3 border-b border-[#e7e0d8] bg-[#faf8f5] px-6 py-4 print:hidden">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Agent Progress Report</h2><p className="mt-1 text-xs text-[#82796f]">Separate from internal activity notes. Review before sharing.</p></div><button onClick={onClose} className="border border-[#ddd5cb] bg-white px-3 py-2 text-xs">Close</button></div>
    <label className="block text-xs font-semibold" htmlFor="agent-update">Agent-facing update</label>
    <textarea id="agent-update" readOnly={readOnly} className="w-full border border-[#dcd4ca] bg-white px-3 py-3 text-sm leading-6" rows={4} maxLength={2200} value={message} onChange={e=>{setMessage(e.target.value);setNotice('');setCompleted(null)}}/>
    <div className="flex flex-wrap items-center gap-2">{!readOnly&&<button disabled={!!busy} onClick={()=>void act('save')} className="border border-[#a26028] bg-white px-3 py-2 text-xs text-[#a26028] disabled:opacity-60">{busy==='save'?'Saving…':completed==='save'?'✓ Saved':'Save Update'}</button>}<button disabled={!!busy} onClick={()=>void act('copy')} className="border border-[#a26028] bg-white px-3 py-2 text-xs text-[#a26028] disabled:opacity-60">{completed==='copy'?'✓ Copied':busy==='copy'?'Copying…':'Copy Email'}</button><button disabled={!!busy} onClick={()=>void act('print')} className="bg-[#a26028] px-3 py-2 text-xs text-white disabled:opacity-60">{busy==='print'?'Preparing…':completed==='print'?'Print Again':'Print / PDF'}</button><span role="status" className="text-xs text-[#74685b]">{notice}</span></div>
    <p className="text-[11px] text-[#81776b]">{loan.agentReportGeneratedAt?'Last prepared: '+new Date(loan.agentReportGeneratedAt).toLocaleString():'No previous report generation recorded.'} · Preparation does not indicate delivery.</p>
    {!loan.propertyAddress&&<p className="text-xs text-[#9c5c31]">Add a subject property address in Edit Loan for a complete report.</p>}
    {profile&&!profile.email&&<p className="text-xs text-[#9c5c31]">Add an email address in Professional Settings to include it in the signature.</p>}
    {!profile&&<p className="text-xs text-[#9c5c31]">No professional profile is available for this team. Complete Professional Settings before sharing.</p>}
   </div>
   <section id="agent-progress-print" className="space-y-6 bg-white px-8 py-8 text-[#302c27] sm:px-10">
    <div className="border-b-[3px] border-[#a26028] pb-4">{profile?.logo_url?<img src={profile.logo_url} alt="Company logo" className="h-16 max-w-[220px] object-contain object-left"/>:profile?.company?<p className="text-xl font-semibold">{profile.company}</p>:null}</div>
    <div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#a26028]">Your transaction update</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Loan Progress Report</h1><p className="mt-2 text-xs text-[#81776b]">Prepared {prepared}</p></div>
    <div><p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#81776b]">Subject property</p><h2 className="mt-1 whitespace-pre-line text-xl font-semibold">{loan.propertyAddress||'To be confirmed'}</h2></div>
    <div className="bg-[#f4f0eb] p-5">
     <p className="text-[10px] font-semibold uppercase tracking-[.13em] text-[#81776b]">Current loan status</p><h2 className="mt-1 text-xl font-semibold text-[#74502d]">{loan.status}</h2>
     <svg viewBox="0 0 440 60" role="img" aria-label={'Loan progress: '+loan.status} className="mt-3 w-full"><path d="M40 16 H400" stroke="#d6cec4" strokeWidth="3"/><path d={'M40 16 H'+(40+current*90)} stroke="#a26028" strokeWidth="3"/>{stages.map((stage,i)=><g key={stage}><circle cx={40+i*90} cy="16" r={i===current?8:5.5} fill={i<=current?'#a26028':'#d6cec4'}/>{i<current&&<path d={'M'+(37+i*90)+' 16 l2 2 l4 -4'} stroke="white" strokeWidth="1.5" fill="none"/>}<text x={40+i*90} y="38" textAnchor="middle" fontSize="10" fill={i===current?'#a26028':'#746b61'} fontWeight={i===current?700:400}>{stage}</text></g>)}</svg>
     <div className="grid grid-cols-2 gap-4 border-t border-[#ded6cc] pt-4"><div><p className="text-xs text-[#81776b]">Contingency Removal</p><p className="mt-1 text-base font-semibold">{loan.purpose==='Refi'?'Not applicable':fmt(loan.contingencyRemoval)}</p></div><div><p className="text-xs text-[#81776b]">Scheduled Closing</p><p className="mt-1 text-base font-semibold">{fmt(loan.closing)}</p></div></div>
    </div>
    <div><h3 className="text-lg font-semibold">Your Loan Update</h3><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{message||'No additional update.'}</p></div>
    <div className="border-t border-[#ded6cc] pt-4"><h3 className="text-lg font-semibold">We're here to help.</h3><p className="mt-2 text-sm leading-6 text-[#62594f]">Thank you for the opportunity to work together on this transaction. Our team is available to assist throughout the process and help support a smooth closing.</p></div>
    <div className="agent-signature flex items-center gap-5 bg-[#302c27] p-5 text-white">{profile?.headshot_url&&<img src={profile.headshot_url} alt="Loan officer" className="h-24 w-20 object-cover"/>}<div className="min-w-0"><p className="text-lg font-semibold">{profile?.full_name||'Your lending team'}</p><p className="text-sm text-[#d9c4af]">{profile?.company}</p><div className="mt-2 space-y-1 break-words text-xs">{[phone,profile?.email,profile?.website].filter(Boolean).map((v,i)=><p key={i}>{v}</p>)}</div></div></div>
    <p className="agent-disclosure whitespace-pre-wrap text-[10px] leading-4 text-[#81776b]">{disclosure}{disclosure&&' · '}{profile?.disclosure}{profile?.disclosure&&'\n'}Anticipated dates and loan status are subject to change.</p>
   </section>
  </div>

 </div>
}
