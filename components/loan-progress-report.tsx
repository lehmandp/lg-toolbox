'use client'
import {useState} from 'react'

export type ProgressLoan={borrower:string;loanType:string;purpose:string;status:string;closing:string;contingencyRemoval:string;appraisalReceived:boolean;titleReceived:boolean;hazardInsuranceComplete:boolean;termiteReportReceived:boolean}
type Props={loan:ProgressLoan;onClose:()=>void}
const fmt=(v:string)=>v?new Date(v+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'To be confirmed'
export default function LoanProgressReport({loan,onClose}:Props){
 const [message,setMessage]=useState('We are making progress toward closing and will continue to keep everyone informed. Please let us know if you need anything from our team.')
 const [copied,setCopied]=useState(false)
 const items:[string,boolean][]=[['Appraisal received',loan.appraisalReceived],['Title received',loan.titleReceived],['Hazard insurance complete',loan.hazardInsuranceComplete],['Termite report received',loan.termiteReportReceived]]
 const text=['LOAN PROGRESS UPDATE',loan.borrower,loan.loanType+' '+loan.purpose,'Current status: '+loan.status,'Estimated closing: '+fmt(loan.closing),'Contingency removal: '+fmt(loan.contingencyRemoval),'',...items.map(([label,done])=>label+': '+(done?'Complete':'Pending')),'','Update:',message,'','Please contact our team with any questions.'].join('\n')
 async function copy(){try{await navigator.clipboard.writeText(text);setCopied(true)}catch{setCopied(false)}}
 return <div className="fixed inset-0 z-[90] overflow-auto bg-black/50 p-3 sm:p-6" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
  <div className="mx-auto max-w-[790px] bg-white shadow-xl">
   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e0d8] px-6 py-4 print:hidden">
    <div><h2 className="text-base font-semibold">Agent Progress Report</h2><p className="mt-1 text-xs text-[#82796f]">Agent-facing only. Internal activity notes are never included.</p></div>
    <div className="flex items-center gap-2"><button onClick={()=>void copy()} className="border border-[#a26028] px-3 py-2 text-xs text-[#a26028]">{copied?'Copied':'Copy Email'}</button><button onClick={()=>window.print()} className="bg-[#a26028] px-3 py-2 text-xs text-white">Print / PDF</button><button onClick={onClose} className="border border-[#ddd5cb] px-3 py-2 text-xs">Close</button></div>
   </div>
   <section id="agent-progress-print" className="space-y-5 px-7 py-7 text-[#302c27] sm:px-9">
    <div className="border-b-2 border-[#a26028] pb-4"><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#a26028]">THE LEHMAN GROUP</p><h1 className="mt-1 text-2xl font-semibold">Loan Progress Update</h1><p className="mt-2 text-sm">{loan.borrower} · {loan.loanType} {loan.purpose}</p></div>
    <div className="grid grid-cols-2 gap-4 text-xs"><div><span className="text-[#81776b]">Current Status</span><p className="mt-1 font-semibold">{loan.status}</p></div><div><span className="text-[#81776b]">Estimated Closing</span><p className="mt-1 font-semibold">{fmt(loan.closing)}</p></div><div><span className="text-[#81776b]">Contingency Removal</span><p className="mt-1 font-semibold">{fmt(loan.contingencyRemoval)}</p></div><div><span className="text-[#81776b]">Program</span><p className="mt-1 font-semibold">{loan.loanType} {loan.purpose}</p></div></div>
    <div><h3 className="border-b border-[#e8e1d9] pb-2 text-sm font-semibold">File Progress</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{items.map(([label,done])=><div key={label} className="text-xs"><span className={done?'text-[#267349]':'text-[#8d7f70]'}>{done?'✓':'○'}</span> {label}</div>)}</div></div>
    <div><label className="mb-2 block text-sm font-semibold" htmlFor="agent-update">Update to Agents</label><textarea id="agent-update" className="w-full border border-[#dcd4ca] px-3 py-3 text-sm leading-6 print:hidden" rows={5} maxLength={2200} value={message} onChange={e=>{setMessage(e.target.value);setCopied(false)}}/><p className="hidden whitespace-pre-wrap text-sm leading-6 print:block">{message||'No additional update.'}</p><p className="mt-2 text-[11px] text-[#9c5c31] print:hidden">Review before sharing. No internal notes are copied into this report.</p></div>
    <p className="border-t border-[#e6ded4] pt-4 text-xs text-[#82796f]">Please contact our team with any questions. The estimated dates above remain subject to change.</p>
   </section>
  </div>
  <style jsx global>{`@media print { @page { size: letter portrait; margin: 0.55in; } body * {visibility:hidden!important} #agent-progress-print,#agent-progress-print * {visibility:visible!important} #agent-progress-print {position:absolute!important;left:0!important;top:0!important;width:100%!important;box-shadow:none!important;padding:0!important} }`}</style>
 </div>
}
