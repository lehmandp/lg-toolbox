'use client'
import {useState} from 'react'

type Key='name'|'property'|'date'|'balance'|'rate'|'payment'|'program'|'strike'|'summary'|'mortgage'|'costs'|'equity'|'plans'|'team'|'actions'|'closing'
type Form=Record<Key,string>
const init:Form={name:'',property:'',date:new Date().toISOString().slice(0,10),balance:'',rate:'',payment:'',program:'',strike:'',summary:'',mortgage:'',costs:'',equity:'',plans:'',team:'',actions:'',closing:'We are here whenever you need mortgage advice, and we will continue monitoring opportunities as your goals evolve. Thank you for your continued trust.'}
const groups:[Key,string,string][]=[
['summary','Homeownership Overview','The client’s situation and priorities'],
['mortgage','Mortgage Health & Opportunities','Mortgage fit, payment strategy, refinancing or payoff opportunities'],
['costs','Taxes, Insurance & Escrow','Insurance, property taxes, escrow changes and homeownership expenses'],
['equity','Home Value & Equity','Value context, equity goals and Realtor CMA requests'],
['plans','Future Real Estate Plans','Moving, buying, investing, renovating or other goals'],
['team','Your Financial Team','Requested professional introductions and recommendations'],
['actions','Your Action Plan','Clear next steps and follow-up commitments']]
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c))
const lines=(s:string)=>esc(s).replace(/\n/g,'<br>')
const css='body{margin:0;background:#e9edf2;font-family:Arial,sans-serif;color:#26394e}*{box-sizing:border-box}.report{background:white;max-width:790px;margin:22px auto;padding:48px 54px;box-shadow:0 5px 25px #0002}.bar{height:5px;background:#a26028;margin:-48px -54px 28px}.head{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;color:#1c466f;letter-spacing:1.5px}.head em{color:#a26028;font-size:9px;font-style:normal}h1{font-size:38px;line-height:1.12;margin:40px 0 28px;color:#193c64;letter-spacing:-1.2px}.meta{display:grid;grid-template-columns:1fr 1.5fr 1fr;gap:15px;border-block:1px solid #d8dee5;padding:17px 0}.meta small{display:block;color:#8793a0;font-size:9px;letter-spacing:1px;margin-bottom:6px}.meta strong{display:block;font-size:12px;line-height:1.5}.intro{margin:26px 0;font-size:12px;line-height:1.85;color:#566779}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.stat{background:#f2f5f8;padding:12px;break-inside:avoid}.stat small{font-size:9px;display:block;color:#768797;margin-bottom:6px}.stat strong{font-size:13px;color:#1c466f}section{margin:30px 0;break-inside:avoid-page}.label{font-size:10px;font-weight:800;color:#a26028;letter-spacing:1.2px;border-bottom:1px solid #d8dee5;padding-bottom:8px;margin-bottom:13px}.content{font-size:12px;line-height:1.9;color:#405266;overflow-wrap:anywhere}.closing{background:#f2f5f8;padding:20px;break-inside:avoid}footer{display:flex;justify-content:space-between;margin-top:32px;padding-top:15px;border-top:2px solid #1c466f;font-size:10px;color:#617389}.fine{font-size:8px;line-height:1.6;color:#8b98a5;margin-top:18px}@page{size:letter;margin:.55in}@media print{body{background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}.report{padding:0;margin:0;box-shadow:none;max-width:none}.bar{margin:0 0 28px}.stats,.meta,footer,.closing{break-inside:avoid}}'
function html(f:Form){
 const labels:[Key,string][]=[['program','Loan program'],['balance','Current balance'],['rate','Interest rate'],['payment','Monthly payment'],['strike','Strike Price savings goal']]
 const stats=labels.filter(([k])=>f[k].trim()).map(([k,l])=>'<div class="stat"><small>'+esc(l)+'</small><strong>'+esc(f[k])+'</strong></div>').join('')
 return '<div class="report"><div class="bar"></div><div class="head"><span>THE LEHMAN GROUP</span><em>ANNUAL HOMEOWNERSHIP REVIEW</em></div><h1>Your Annual<br>Homeownership Review</h1><div class="meta"><div><small>PREPARED FOR</small><strong>'+esc(f.name||'Homeowner')+'</strong></div><div><small>PROPERTY</small><strong>'+esc(f.property||'—')+'</strong></div><div><small>REVIEW DATE</small><strong>'+esc(f.date)+'</strong></div></div><p class="intro">Managing a mortgage means more than refinancing. Our goal is to help ensure your mortgage, homeownership costs, and longer-term plans continue to work for you.</p>'+
 (stats?'<section><div class="label">MORTGAGE AT A GLANCE</div><div class="stats">'+stats+'</div></section>':'')+
 groups.filter(([k])=>f[k].trim()).map(([k,l])=>'<section><div class="label">'+esc(l.toUpperCase())+'</div><div class="content">'+lines(f[k])+'</div></section>').join('')+
 '<section class="closing"><div class="label">WE ARE HERE FOR YOU</div><div class="content">'+lines(f.closing)+'</div></section><footer><span><strong>THE LEHMAN GROUP</strong><br>www.lehmangrp.com</span><span>A better way to manage your mortgage.</span></footer><p class="fine">For informational purposes only. This is not an appraisal, loan approval, tax or legal advice, or a guarantee of savings. Any financing proposal requires a separate review of terms, eligibility, costs and current pricing.</p></div>'
}
const field='mt-1 w-full border border-[#d8dee8] bg-white px-3 py-2.5 text-sm'
export default function AnnualReviewManager(){
 const [f,setF]=useState<Form>(init)
 const [questionnaire,setQuestionnaire]=useState('')
 const [source,setSource]=useState(false)
 const [preview,setPreview]=useState(false)
 function change(k:Key,value:string){setF(p=>({...p,[k]:value}))}
 function print(){
  const w=window.open('','_blank')
  if(!w){alert('Please allow pop-ups, then try Print / Save PDF again.');return}
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Homeownership Review</title><style>'+css+'</style></head><body>'+html(f)+'</body></html>')
  w.document.close();w.focus();w.setTimeout(()=>w.print(),350)
 }
 return <div className="space-y-4">
 <div className="border border-[#d8dee8] bg-white p-5 flex flex-wrap justify-between gap-4">
  <div><p className="text-xs font-bold uppercase tracking-wider text-[#a26028]">Annual Homeownership Review</p><h2 className="text-2xl font-extrabold">Homeowner Report Builder</h2><p className="text-sm text-[#697789] mt-2">A client-facing report template. Nothing is saved or sent automatically.</p></div>
  <div className="flex gap-2 items-start"><button type="button" className="border px-3 py-2 text-sm" onClick={()=>setPreview(v=>!v)}>{preview?'Edit Form':'Preview'}</button><button type="button" className="bg-[#1f4b7a] text-white px-4 py-2 text-sm font-bold" onClick={print}>Print / Save PDF</button></div>
 </div>
 {preview?<div className="overflow-auto border bg-[#e9edf2] p-3"><style>{css.replaceAll('body{','[data-review-preview]{')}</style><div data-review-preview dangerouslySetInnerHTML={{__html:html(f)}}/></div>:<>
 <section className="space-y-4 border border-[#d8dee8] bg-white p-5">
  <h3 className="font-bold">1. Homeowner</h3>
  <div className="grid gap-3 sm:grid-cols-2">{([['name','Homeowner'],['property','Property Address'],['date','Review Date']] as const).map(([k,l])=><label key={k} className="text-xs font-bold">{l}<input className={field} type={k==='date'?'date':'text'} value={f[k]} onChange={e=>change(k,e.target.value)}/></label>)}</div>
  <button type="button" className="text-sm text-[#1f4b7a] underline" onClick={()=>setSource(v=>!v)}>{source?'Hide':'Show'} questionnaire reference (optional)</button>
  {source&&<div><p className="text-xs text-[#697789] mb-2">Paste the Wix email here for reference. It will not be printed or stored.</p><textarea className={field+' min-h-52'} value={questionnaire} onChange={e=>setQuestionnaire(e.target.value)}/></div>}
 </section>
 <section className="border border-[#d8dee8] bg-white p-5 space-y-4">
  <h3 className="font-bold">2. Mortgage Snapshot</h3><p className="text-xs text-[#697789]">Only completed fields appear in the finished report.</p>
  <div className="grid gap-3 sm:grid-cols-3">{([['program','Loan Program'],['balance','Current Balance'],['rate','Interest Rate'],['payment','Monthly Payment'],['strike','Strike Price Savings Goal']] as const).map(([k,l])=><label key={k} className="text-xs font-bold">{l}<input className={field} value={f[k]} onChange={e=>change(k,e.target.value)}/></label>)}</div>
 </section>
 <section className="border border-[#d8dee8] bg-white p-5 space-y-4">
  <h3 className="font-bold">3. Findings & Recommendations</h3><p className="text-xs text-[#697789]">Leave irrelevant sections blank; they will be omitted. Enter only verified information and conclusions.</p>
  {groups.map(([k,l,hint])=><label key={k} className="block text-xs font-bold">{l}<span className="block font-normal text-[#697789] mt-1">{hint}</span><textarea className={field+' min-h-28 font-normal leading-6'} value={f[k]} onChange={e=>change(k,e.target.value)}/></label>)}
  <label className="block text-xs font-bold">Closing Note<textarea className={field+' min-h-24 font-normal leading-6'} value={f.closing} onChange={e=>change('closing',e.target.value)}/></label>
  <div className="border-t border-[#d8dee8] pt-4 flex flex-wrap gap-3 items-center"><button type="button" className="bg-[#1f4b7a] px-4 py-2 text-white font-bold text-sm" onClick={print}>Print / Save PDF</button><button type="button" className="text-xs underline" onClick={()=>{if(confirm('Clear all fields? Unsaved work will be lost.')){setF({...init,date:new Date().toISOString().slice(0,10)});setQuestionnaire('')}}}>Clear Form</button></div>
  <p className="text-xs text-[#697789]">Use your browser's print dialog and choose Save as PDF. No database, local storage, or email delivery is involved.</p>
 </section>
 </>}
 </div>
}
