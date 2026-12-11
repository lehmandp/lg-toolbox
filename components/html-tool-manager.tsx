'use client'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import {IsolatedHtmlFrame} from '@/components/html-tool-viewer'
import type {Tool} from '@/lib/types'
type Draft={name:string;description:string;category:string;availability:'all'|'admin';html:string}
type History={id:string;created_at:string}
const blank:Draft={name:'',description:'',category:'Calculator',availability:'admin',html:''}
const cats=['Calculator','Business Planning','Qualification','Database / CRM','Marketing','Income','Planning','Other']
const btn='border border-[#d8cec4] bg-white px-3 py-2 text-xs font-medium hover:border-[#a26028] disabled:opacity-40'
export default function HtmlToolManager({tools,onClose,initialId}:{tools:Tool[];onClose:()=>void;initialId?:string}){
 const router=useRouter()
 const [id,setId]=useState(initialId||''),[draft,setDraft]=useState<Draft>(blank),[live,setLive]=useState<string|null>(null),[history,setHistory]=useState<History[]>([]),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[dirty,setDirty]=useState(false),[loaded,setLoaded]=useState(!initialId)
 const available=tools.filter(t=>t.tool_url?.startsWith('/html-tool/'))
 async function load(next:string){
  setBusy(true);setError('');setPreview('');setNotice('');setLoaded(false)
  try{
   if(!next){setId('');setDraft(blank);setLive(null);setHistory([]);setDirty(false);setLoaded(true);return}
   const r=await fetch('/api/admin/html-tools?id='+encodeURIComponent(next),{cache:'no-store'}),d=await r.json()
   if(!r.ok)throw Error(d.error||'Unable to load')
   setId(next);setDraft(d.tool.draft);setLive(d.tool.live_version);setHistory(d.history||[]);setDirty(false);setLoaded(true)
  }catch(e){setError(e instanceof Error?e.message:'Unable to load tool')}finally{setBusy(false)}
 }
 useEffect(()=>{if(initialId)void load(initialId)},[initialId])
 function change<K extends keyof Draft>(k:K,v:Draft[K]){setDraft(d=>({...d,[k]:v}));setDirty(true);setPreview('')}
 function close(){if(busy)return;if(!dirty||confirm('Discard unsaved changes?'))onClose()}
 async function save(action:'save'|'publish'|'unpublish'|'restore',version?:string){
  if(busy||!loaded)return
  if((action==='save'||action==='publish')&&(!draft.name.trim()||!draft.html.trim())){setError('Name and HTML are required.');return}
  if(action==='publish'&&!confirm(draft.availability==='all'?'Publish this version to all signed-in Toolbox users?':'Publish this version for admin testing only?'))return
  if(action==='unpublish'&&!confirm('Unpublish this tool? Existing installations will be retained.'))return
  if(action==='restore'&&!confirm('Load this historical version as your draft? The current published version will remain live until you publish again.'))return
  setBusy(true);setError('');setNotice('')
  try{const r=await fetch('/api/admin/html-tools',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id:id||null,draft,version})}),d=await r.json();if(!r.ok)throw Error(d.error||'Could not save');await load(d.id);setNotice(action==='publish'?'Version published.':action==='unpublish'?'Tool unpublished. Installations retained.':action==='restore'?'Historical version loaded as draft. Preview and publish when ready.':'Draft saved. Live version unchanged.');router.refresh()}catch(e){setError(e instanceof Error?e.message:'Could not save')}finally{setBusy(false)}
 }
 async function upload(file:File|undefined){if(!file)return;if(file.size>3000000){setError('HTML file exceeds 3 MB.');return}if(!/\.html?$/i.test(file.name)){setError('Choose an HTML file.');return}try{const content=await file.text();setDraft(d=>({...d,html:content,name:d.name||file.name.replace(/\.html?$/i,'').replace(/[-_]/g,' ')}));setDirty(true);setPreview('');setError('')}catch{setError('Unable to read file')}}
 return <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="HTML Tool Manager"><div className="mx-auto max-w-6xl bg-[#faf9f7] p-5 sm:p-7"><div className="flex items-start justify-between gap-4 border-b border-[#e2dcd4] pb-5"><div><div className="text-[10px] uppercase tracking-widest text-[#a26028]">Admin · Tools</div><h2 className="mt-2 text-2xl font-semibold">HTML Tool Manager</h2><p className="mt-2 text-sm text-muted-foreground">Upload, preview and publish standalone HTML without a code deployment.</p></div><button className={btn} onClick={close}>Close ×</button></div>
 <div className="mt-5 flex flex-wrap items-center gap-3"><select aria-label="Select HTML tool" value={id} disabled={busy} onChange={e=>{if(!dirty||confirm('Discard unsaved changes?'))void load(e.target.value)}} className="min-w-[200px] border bg-white p-2 text-sm"><option value="">New HTML tool</option>{available.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}{id&&!available.some(t=>t.id===id)&&<option value={id}>{draft.name||'Current tool'}</option>}</select><span className="text-xs text-[#74685b]">{live?'Published version exists':id?'Draft / unpublished':'New draft'}{dirty?' · Unsaved changes':''}</span></div>
 {error&&<p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="mt-4 text-sm text-[#74685b]">{notice}</p>}
 {!loaded?<p className="mt-5 text-sm">{busy?'Loading…':'Choose a tool to retry.'}</p>:<><div className="mt-5 grid gap-4 md:grid-cols-2"><label className="text-xs font-semibold">Tool name<input disabled={busy} value={draft.name} onChange={e=>change('name',e.target.value)} maxLength={150} className="mt-2 w-full border bg-white p-3 text-sm"/></label><label className="text-xs font-semibold">Category<select disabled={busy} value={draft.category} onChange={e=>change('category',e.target.value)} className="mt-2 w-full border bg-white p-3 text-sm">{cats.map(c=><option key={c}>{c}</option>)}</select></label><label className="text-xs font-semibold md:col-span-2">Description<textarea disabled={busy} value={draft.description} onChange={e=>change('description',e.target.value)} maxLength={2000} rows={2} className="mt-2 w-full border bg-white p-3 text-sm"/></label><label className="text-xs font-semibold">Availability<select disabled={busy} value={draft.availability} onChange={e=>change('availability',e.target.value as Draft['availability'])} className="mt-2 w-full border bg-white p-3 text-sm"><option value="admin">Admin only — testing</option><option value="all">All signed-in Toolbox users</option></select></label><label className="text-xs font-semibold">Upload HTML file<input type="file" accept=".html,.htm,text/html" disabled={busy} onChange={e=>{void upload(e.target.files?.[0]);e.target.value=''}} className="mt-2 block w-full border bg-white p-2 text-sm"/></label></div>
 <label className="mt-5 block text-xs font-semibold">HTML source — upload or paste<textarea disabled={busy} spellCheck={false} value={draft.html} onChange={e=>change('html',e.target.value)} rows={12} placeholder="<!doctype html>…" className="mt-2 w-full resize-y border bg-white p-3 font-mono text-xs leading-5"/></label><p className="mt-2 text-xs text-[#74685b]">Self-contained HTML, CSS and JavaScript up to 3 MB. Embed assets in the file. External requests, popups, forms and Toolbox account access are blocked for safety.</p>
 <div className="mt-5 flex flex-wrap gap-2"><button className={btn} disabled={busy||!draft.html.trim()} onClick={()=>setPreview(draft.html)}>Preview Tool</button><button className={btn} disabled={busy} onClick={()=>void save('save')}>Save Draft</button><button className="bg-[#a26028] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40" disabled={busy} onClick={()=>void save('publish')}>{busy?'Working…':'Publish Tool'}</button>{live&&<button className={btn} disabled={busy} onClick={()=>void save('unpublish')}>Unpublish</button>}{id&&live&&<a className={btn} href={'/html-tool/'+id} target="_blank" rel="noreferrer">Open published ↗</a>}</div>
 {preview&&<div className="mt-5"><IsolatedHtmlFrame html={preview} title="Draft preview"/></div>}
 {history.length>0&&<section className="mt-6 border-t pt-5"><h3 className="text-sm font-semibold">Version history</h3><p className="mt-1 text-xs text-[#74685b]">Restore a previous version into the editor, then preview and publish. No versions are deleted.</p><div className="mt-3 divide-y border bg-white">{history.map((v,i)=><div key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"><span>Version {history.length-i} · {new Date(v.created_at).toLocaleString()}{v.id===live?' · Live':''}</span><button disabled={busy} className={btn} onClick={()=>void save('restore',v.id)}>Restore to draft</button></div>)}</div></section>}</>}
 </div></div>
}
