'use client'
import {useEffect,useState} from 'react'
import {interviewQuestions,interviewMarkdown,type InterviewAnswers} from '@/lib/ai/interview-questions'
type Profile={answers:InterviewAnswers;profile_markdown:string;approved:boolean;revision:number;updated_at:string|null}
const empty:Profile={answers:{},profile_markdown:'',approved:false,revision:0,updated_at:null}
export default function ChiefOfStaffInterview({startOpen=false}:{startOpen?:boolean}){
 const [saved,setSaved]=useState<Profile>(empty),[answers,setAnswers]=useState<InterviewAnswers>({}),[draft,setDraft]=useState(''),[open,setOpen]=useState(startOpen),[step,setStep]=useState(0),[view,setView]=useState<'interview'|'profile'>('interview'),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[notice,setNotice]=useState('')
 useEffect(()=>{let active=true;fetch('/api/ai/operating-profile',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(active){setSaved(d.profile);setAnswers(d.profile.answers);setDraft(d.profile.profile_markdown);const next=interviewQuestions.findIndex(q=>!(q.id in d.profile.answers));setStep(next<0?0:next);setLoaded(true)}}).catch(e=>{if(active)setNotice(e.message||'Could not load profile')});return()=>{active=false}},[])
 const q=interviewQuestions[step],count=interviewQuestions.filter(q=>answers[q.id]?.trim()).length
 const changed=JSON.stringify(answers)!==JSON.stringify(saved.answers),profileChanged=draft!==saved.profile_markdown
 async function persist(next:InterviewAnswers,markdown:string,approved:boolean){
  const r=await fetch('/api/ai/operating-profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers:next,profile_markdown:markdown,approved,revision:saved.revision})})
  const d=await r.json();if(!r.ok)throw Error(d.error||'Could not save');setSaved(d.profile);setAnswers(d.profile.answers);return d.profile as Profile
 }
 async function advance(skip=false,close=false){
  setBusy(true);setNotice('')
  const next={...answers,[q.id]:skip?'':answers[q.id]??''}
  try{await persist(next,saved.profile_markdown,saved.approved);if(close){setOpen(false);setNotice('Interview progress saved.')}else if(step===19){setView('profile');setNotice('Review or regenerate your operating profile.')}else setStep(step+1)}
  catch(e){setNotice(e instanceof Error?e.message:'Could not save')}finally{setBusy(false)}
 }
 async function generate(useOriginal=false){
  setBusy(true);setNotice('')
  try{await persist(answers,saved.profile_markdown,saved.approved);if(useOriginal){setDraft(interviewMarkdown(answers).slice(0,24000))}else{const r=await fetch('/api/ai/operating-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers})});const d=await r.json();if(!r.ok)throw Error(d.error);setDraft(d.draft)}setView('profile');setNotice('Draft ready. Review it before activating.')}
  catch(e){setNotice(e instanceof Error?e.message:'Generation failed')}finally{setBusy(false)}
 }
 async function saveProfile(approved:boolean){
  setBusy(true);setNotice('')
  try{await persist(answers,draft,approved);setNotice(approved?'Operating profile saved and active.':'Profile saved but not active.')}
  catch(e){setNotice(e instanceof Error?e.message:'Could not save')}finally{setBusy(false)}
 }
 async function remove(){
 if(!window.confirm('Remove your saved interview and operating profile? Existing chats are not deleted.'))return
 setBusy(true);setNotice('')
 try{const r=await fetch('/api/ai/operating-profile',{method:'DELETE'});if(!r.ok)throw Error('Could not remove profile');setSaved(empty);setAnswers({});setDraft('');setStep(0);setView('interview');setNotice('Saved profile and interview removed.')}
 catch(e){setNotice(e instanceof Error?e.message:'Could not remove')}finally{setBusy(false)}
 }
 return <div id="chief-of-staff-interview" className="mt-6 border-t border-border pt-6">
 <div className="eyebrow mb-2">PERSONALIZE TOOLBOX AI</div><h3 className="text-lg font-semibold">Chief of Staff Interview</h3>
 <p className="mt-2 text-sm text-muted-foreground">20 optional questions · about 10 minutes. Tell your AI how you run your business and how you want to work together. Return here anytime to revise your answers.</p>
 <p className="mt-2 text-xs text-muted-foreground">Your answers are private to your account. Approved profile text is sent to OpenAI using your API key during AI requests. Do not include passwords, API keys or identifiable borrower information. Existing professional settings and live app records remain authoritative.</p>
 {loaded&&<div className="mt-4 flex flex-wrap items-center gap-3"><span className="text-xs">{count}/20 answered · {saved.approved?'Profile active':'Profile not active'}</span><button className="btn-primary" disabled={busy} onClick={()=>{setView('interview');setOpen(true)}}>{count?'Continue / edit interview':'Start interview'}</button><button className="btn-secondary" disabled={busy} onClick={()=>{setView('profile');setOpen(true)}}>My operating profile</button></div>}
 {open&&loaded&&<div className="mt-5 border border-border p-4 sm:p-5">
 <div className="mb-4 flex flex-wrap gap-3"><button className={view==='interview'?'btn-primary':'btn-secondary'} disabled={busy} onClick={()=>setView('interview')}>Interview</button><button className={view==='profile'?'btn-primary':'btn-secondary'} disabled={busy} onClick={()=>setView('profile')}>Operating profile</button><button className="ml-auto text-xs underline" disabled={busy} onClick={()=>{if((changed||profileChanged)&&!window.confirm('Close with unsaved changes? Your edits remain on this page until you leave.'))return;setOpen(false)}}>Close</button></div>
 {view==='interview'?<>
 <div className="mb-3 flex justify-between text-xs text-muted-foreground"><span>{q.section}</span><span>Question {step+1} of 20</span></div>
 <div className="h-1 bg-[#eee9e4]"><div className="h-full bg-primary" style={{width:((step+1)/20*100)+'%'}}/></div>
 <label htmlFor="interview-answer" className="mt-5 block text-base font-semibold">{q.prompt}</label>
 <textarea id="interview-answer" className="mt-3 w-full border border-border-input p-3 text-sm" rows={6} maxLength={1500} disabled={busy} value={answers[q.id]??''} onChange={e=>setAnswers(a=>({...a,[q.id]:e.target.value}))} placeholder="Answer in your own words. You can skip this question."/>
 <div className="mt-2 text-right text-xs text-muted-foreground">{(answers[q.id]??'').length}/1500</div>
 <div className="mt-4 flex flex-wrap gap-2"><button className="btn-secondary" disabled={busy||step===0} onClick={()=>setStep(s=>s-1)}>Back</button><button className="btn-secondary" disabled={busy} onClick={()=>void advance(true)}>Skip / clear answer</button><button className="btn-primary" disabled={busy} onClick={()=>void advance()}>{step===19?'Save & review profile':'Save & next'}</button><button className="btn-secondary" disabled={busy} onClick={()=>void advance(false,true)}>Save & exit</button></div>
 <label className="mt-5 block text-xs font-medium">Jump to any question<select className="mt-2 w-full border border-border-input p-2 text-sm" disabled={busy} value={step} onChange={e=>setStep(Number(e.target.value))}>{interviewQuestions.map((question,i)=><option key={question.id} value={i}>{i+1}. {answers[question.id]?.trim()?'✓ ':''}{question.prompt}</option>)}</select></label>
 </>:<>
 <p className="mb-3 text-sm text-muted-foreground">Generate a draft from your interview, edit it directly, then save and activate. Until activation, your last approved profile remains in use. Regenerating replaces the draft, not your original interview answers.</p>
 <div className="flex flex-wrap gap-2"><button className="btn-primary" disabled={busy||!count} onClick={()=>{if(!profileChanged||window.confirm('Replace your current draft?'))void generate()}}>Generate / regenerate with AI</button><button className="btn-secondary" disabled={busy||!count} onClick={()=>{if(!profileChanged||window.confirm('Replace your current draft?'))void generate(true)}}>Use answers as Markdown</button></div>
 <textarea aria-label="Editable Markdown operating profile" className="mt-4 w-full border border-border-input p-3 font-mono text-sm" rows={14} maxLength={24000} disabled={busy} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="# My Operating Profile"/>
 <div className="mt-4 flex flex-wrap gap-2"><button className="btn-primary" disabled={busy||!draft.trim()} onClick={()=>void saveProfile(true)}>Save & activate profile</button><button className="btn-secondary" disabled={busy} onClick={()=>void saveProfile(false)}>Save inactive profile</button><button className="ml-auto text-xs text-red-700 underline" disabled={busy} onClick={()=>void remove()}>Remove interview & profile</button></div>
 </>}
 </div>}
 {notice&&<p role="status" className="mt-3 text-sm text-primary">{notice}</p>}
 {!loaded&&!notice&&<p className="mt-3 text-xs text-muted-foreground">Loading your interview…</p>}
 </div>
}
