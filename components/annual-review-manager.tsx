'use client'
import { useEffect, useState } from 'react'

type Review = {
  id: string
  homeowner_name: string
  homeowner_email: string
  property_address: string
  review_preference: string
  status: string
  assigned_role: string
  received_at: string
  review_date: string | null
  answers_text: string
  loan_snapshot: Record<string, string>
  findings: Record<string, string>
  actions: { id:string; task:string; owner:string; due:string; done:boolean }[]
  report_text: string
  internal_notes: string
  delivered_at: string | null
}
const headings = [
  ['mortgage','Mortgage Assessment'],
  ['expenses','Property Taxes, Insurance & Homeownership Costs'],
  ['equity','Home Value & Equity'],
  ['goals','Future Real Estate Goals'],
  ['financialTeam','Financial Team & Referrals'],
  ['recommendations','Recommended Next Steps'],
] as const
const loanFields = [
  ['balance','Current mortgage balance'],
  ['rate','Interest rate'],
  ['payment','Monthly payment'],
  ['loanType','Loan program'],
  ['term','Remaining term'],
  ['servicer','Loan servicer'],
  ['strikeTarget','Strike Price savings target'],
] as const
const input = 'block w-full min-w-0 border border-[#d8dee8] bg-white px-3 py-2.5 text-sm text-[#1f2937]'
const button = 'border border-[#d8dee8] bg-white px-3 py-2 text-sm font-semibold hover:bg-[#eef4fa]'
function blank(): Partial<Review> {
  return { homeowner_name:'', homeowner_email:'', property_address:'', review_preference:'',
    status:'received', assigned_role:'Team Lead', answers_text:'', loan_snapshot:{},
    findings:{}, actions:[], report_text:'', internal_notes:'', review_date:new Date().toISOString().slice(0,10) }
}
function makeReport(r: Partial<Review>): string {
  const findings = r.findings || {}
  const loans = r.loan_snapshot || {}
  const mortgageLines = loanFields.filter(([key])=>loans[key]?.trim()).map(([key,label])=>label+': '+loans[key])
  const text = (key:string) => findings[key]?.trim() || 'No additional findings recorded.'
  return [
    'ANNUAL HOMEOWNERSHIP REVIEW',
    'THE LEHMAN GROUP',
    '',
    'Prepared for: '+(r.homeowner_name||'[Homeowner]'),
    'Property: '+(r.property_address||'[Property address]'),
    'Review date: '+(r.review_date||new Date().toISOString().slice(0,10)),
    '',
    'OUR APPROACH',
    'Our commitment to you extends beyond closing. This annual review looks at your mortgage, the costs of homeownership, and your changing goals so we can help you plan ahead.',
    '',
    'YOUR CURRENT MORTGAGE',
    ...(mortgageLines.length?mortgageLines:['Current mortgage details were not provided.']),
    '',
    ...headings.flatMap(([key,label]) => [label.toUpperCase(),text(key),'']),
    'ONGOING MORTGAGE MANAGEMENT',
    'We will continue to monitor potential mortgage opportunities and remain available whenever your homeownership needs change.',
    '',
    'This review is educational and based on information available at the time. It is not an appraisal, loan approval, tax or legal advice, or a guarantee of savings. Any proposed loan transaction requires separate analysis and verification.'
  ].join('\n')
}
export default function AnnualReviewManager() {
  const [reviews,setReviews] = useState<Review[]>([])
  const [draft,setDraft] = useState<Partial<Review>>(blank)
  const [id,setId] = useState('')
  const [working,setWorking] = useState(false)
  const [error,setError] = useState('')
  const [message,setMessage] = useState('')
  const [showHistory,setShowHistory] = useState(false)
  const update = (key: keyof Review,value: unknown) => setDraft(prev=>({...prev,[key]:value}))
  const nested = (key:'loan_snapshot'|'findings',field:string,value:string) =>
    setDraft(prev=>({...prev,[key]:{...(prev[key]||{}),[field]:value}}))
  async function refresh() {
    try {
      const res = await fetch('/api/annual-reviews',{cache:'no-store'})
      const result = await res.json()
      if(!res.ok) throw new Error(result.error||'Could not load reviews')
      setReviews(result.reviews||[])
    } catch(e) { setError(e instanceof Error?e.message:'Could not load reviews') }
  }
  useEffect(()=>{void refresh()},[])
  function newReport() {
    setId('');setDraft(blank());setError('');setMessage('');setShowHistory(false)
  }
  function open(r:Review) {
    setId(r.id)
    setDraft({...r,loan_snapshot:{...(r.loan_snapshot||{})},findings:{...(r.findings||{})}})
    setError('');setMessage('');setShowHistory(false)
  }
  async function save() {
    setWorking(true);setError('');setMessage('')
    try {
      const method = id?'PATCH':'POST'
      const res = await fetch('/api/annual-reviews',{
        method,headers:{'Content-Type':'application/json'},
        body:JSON.stringify(id?{...draft,id}:{...draft})
      })
      const result = await res.json()
      if(!res.ok)throw new Error(result.error||'Unable to save report')
      setId(result.review.id)
      setDraft(result.review)
      setMessage('Report saved successfully.')
      await refresh()
    } catch(e) { setError(e instanceof Error?e.message:'Unable to save report') }
    finally { setWorking(false) }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft.report_text||'')
      setMessage('Report copied. You can paste it into your email or document.')
    } catch {setError('The browser blocked copying. Select and copy the report manually.')}
  }
  function download() {
    const blob = new Blob([draft.report_text||''],{type:'text/plain;charset=utf-8'})
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href=url
    link.download='Annual-Review-'+(draft.homeowner_name||'Homeowner').replace(/[^a-z0-9]+/gi,'-')+'.txt'
    link.click()
    URL.revokeObjectURL(url)
  }
  return <div className="space-y-4">
    <section className="rounded-xl border border-[#d8dee8] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">Annual Homeownership Review</div>
          <h3 className="mt-1 text-2xl font-extrabold">Homeowner Report Builder</h3>
          <p className="mt-2 max-w-3xl text-sm text-[#6b7280]">Paste the questionnaire email, enter your findings, and prepare a personalized report. No connection to Wix is needed.</p>
        </div>
        <div className="flex gap-2"><button className={button} type="button" onClick={()=>setShowHistory(v=>!v)}>Saved Reviews ({reviews.length})</button><button className="bg-[#1f4b7a] px-4 py-2 text-sm font-semibold text-white" type="button" onClick={newReport}>+ New Review</button></div>
      </div>
      {showHistory && <div className="mt-5 border-t pt-3">
        {reviews.length===0?<p className="text-sm text-[#6b7280]">No reviews saved yet.</p>:<div className="max-h-72 divide-y overflow-auto">{reviews.map(r=><button type="button" key={r.id} onClick={()=>open(r)} className="flex w-full flex-wrap items-center justify-between gap-2 px-2 py-3 text-left hover:bg-[#f5f7fa]"><span><strong className="block text-sm">{r.homeowner_name}</strong><span className="text-xs text-[#6b7280]">{r.property_address||r.homeowner_email}</span></span><span className="text-xs text-[#6b7280]">{r.status.replaceAll('_',' ')} · {new Date(r.received_at).toLocaleDateString()}</span></button>)}</div>}
      </div>}
    </section>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="space-y-4 rounded-xl border border-[#d8dee8] bg-white p-5">
        <h3 className="font-extrabold">1. Homeowner & Questionnaire</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold">Homeowner name<input className={input+' mt-1'} value={draft.homeowner_name||''} onChange={e=>update('homeowner_name',e.target.value)} /></label>
          <label className="block text-xs font-semibold">Homeowner email<input type="email" className={input+' mt-1'} value={draft.homeowner_email||''} onChange={e=>update('homeowner_email',e.target.value)} /></label>
          <label className="block text-xs font-semibold sm:col-span-2">Property address<input className={input+' mt-1'} value={draft.property_address||''} onChange={e=>update('property_address',e.target.value)} /></label>
          <label className="block text-xs font-semibold">Review date<input className={input+' mt-1'} type="date" value={draft.review_date||''} onChange={e=>update('review_date',e.target.value||null)} /></label>
          <label className="block text-xs font-semibold">Delivery preference<input className={input+' mt-1'} value={draft.review_preference||''} onChange={e=>update('review_preference',e.target.value)} placeholder="Written / Call / Other" /></label>
        </div>
        <label className="block text-xs font-semibold">Paste the full questionnaire email here
          <textarea className={input+' mt-1 min-h-64 font-normal leading-6'} value={draft.answers_text||''} onChange={e=>update('answers_text',e.target.value)} placeholder="Paste the questions and answers received from Wix. The original responses stay available while you write your report." />
        </label>
        <p className="text-xs text-[#6b7280]">The questionnaire is source material for your analysis; pasted text is not automatically interpreted or added to the homeowner report.</p>
        <h3 className="border-t pt-4 font-extrabold">2. Current Mortgage Details</h3>
        <div className="grid gap-3 sm:grid-cols-2">{loanFields.map(([key,label])=><label key={key} className="block text-xs font-semibold">{label}<input className={input+' mt-1'} value={draft.loan_snapshot?.[key]||''} onChange={e=>nested('loan_snapshot',key,e.target.value)} /></label>)}</div>
      </section>
      <section className="space-y-4 rounded-xl border border-[#d8dee8] bg-white p-5">
        <h3 className="font-extrabold">3. Your Findings & Recommendations</h3>
        <p className="text-sm text-[#6b7280]">Write in client-friendly language. Only include conclusions supported by verified information.</p>
        {headings.map(([key,label])=><label key={key} className="block text-xs font-semibold">{label}<textarea className={input+' mt-1 min-h-24 font-normal'} value={draft.findings?.[key]||''} onChange={e=>nested('findings',key,e.target.value)} placeholder={'Your findings on '+label.toLowerCase()+'…'} /></label>)}
        <label className="block text-xs font-semibold border-t pt-4">Internal notes (not included in report)<textarea className={input+' mt-1 min-h-20 font-normal'} value={draft.internal_notes||''} onChange={e=>update('internal_notes',e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold">Review status<select className={input+' mt-1'} value={draft.status||'received'} onChange={e=>update('status',e.target.value)}><option value="received">Received</option><option value="preparing">Preparing</option><option value="analysis">Under Analysis</option><option value="report_ready">Report Ready</option><option value="delivered">Delivered</option><option value="complete">Complete</option></select></label>
          <label className="block text-xs font-semibold">Responsible role<select className={input+' mt-1'} value={draft.assigned_role||'Team Lead'} onChange={e=>update('assigned_role',e.target.value)}><option>Team Lead</option><option>Production Assistant</option><option>Production Manager (Processor)</option></select></label>
        </div>
      </section>
    </div>
    <section className="space-y-4 rounded-xl border border-[#d8dee8] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-extrabold">4. Homeowner Report</h3><p className="text-sm text-[#6b7280]">Generate a first draft, edit freely, then save or copy it.</p></div>
      <button type="button" className="bg-[#1f4b7a] px-4 py-2.5 text-sm font-semibold text-white" onClick={()=>{if(draft.report_text?.trim()&&!window.confirm('Replace the existing report draft with a new one from your findings?'))return;update('report_text',makeReport(draft));setMessage('Draft generated. Please verify all figures and recommendations.')}}>Generate Report Draft</button></div>
      <textarea aria-label="Editable homeowner report" className={input+' min-h-96 whitespace-pre-wrap font-mono text-xs leading-6'} value={draft.report_text||''} onChange={e=>update('report_text',e.target.value)} placeholder="Generate a draft from your findings, or write your own report here." />
      {error&&<p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {message&&<p role="status" className="text-sm font-semibold text-emerald-700">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={working} className="bg-[#1f4b7a] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" onClick={save}>{working?'Saving…':id?'Save Changes':'Save Review'}</button>
        <button type="button" disabled={!draft.report_text} onClick={copy} className={button}>Copy Report</button>
        <button type="button" disabled={!draft.report_text} onClick={download} className={button}>Download Text</button>
      </div>
      <p className="text-xs text-[#6b7280]">Internal use. Report content is stored in the secured LG Loan Toolbox database. Client delivery is manual; saving does not send any email.</p>
    </section>
  </div>
}
