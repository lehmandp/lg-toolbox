'use client'

import {useEffect,useMemo,useState} from 'react'

type Task={id:number;title:string;done:boolean}
type Project={id:number;title:string;category:'Business'|'Personal';impact:number;speed:number;done:boolean}
const tasksKey='lg-workspace-preview-tasks'
const projectsKey='lg-workspace-preview-projects'

/** Full-size Tasks & Projects workspace; preserves the existing browser-stored records. */
export default function TasksModule(){
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [accountId,setAccountId]=useState('')
 const [legacy,setLegacy]=useState<{tasks:Task[];projects:Project[]}|null>(null)
 const [section,setSection]=useState<'tasks'|'projects'>('tasks')
 const [tasks,setTasks]=useState<Task[]>([])
 const [projects,setProjects]=useState<Project[]>([])
 const [taskDraft,setTaskDraft]=useState('')
 const [taskFilter,setTaskFilter]=useState<'open'|'all'|'done'>('open')
 const [category,setCategory]=useState<'Business'|'Personal'>('Business')
 const [projectDraft,setProjectDraft]=useState('')
 const [projectCategory,setProjectCategory]=useState<'Business'|'Personal'>('Business')
 const [impact,setImpact]=useState(8)
 const [speed,setSpeed]=useState(7)
 const [editingId,setEditingId]=useState<number|null>(null)
 const [notice,setNotice]=useState('')
 async function reload(showLoading=false){
  if(showLoading)setLoading(true)
  try {
   const response=await fetch('/api/tasks',{cache:'no-store'})
   const data=await response.json()
   if(!response.ok)throw new Error(data.error||'Could not connect to Tasks.')
   setAccountId(data.userId)
   setTasks(data.tasks??[]);setProjects(data.projects??[])
   try {
    const key='lg-tasks-imported:'+data.userId
    if(!window.localStorage.getItem(key)){
     const oldTasks=JSON.parse(window.localStorage.getItem(tasksKey)||'[]')
     const oldProjects=JSON.parse(window.localStorage.getItem(projectsKey)||'[]')
     const validTasks=Array.isArray(oldTasks)?oldTasks.filter((t:Task)=>t&&Number.isSafeInteger(t.id)&&t.id>0&&typeof t.title==='string'&&!!t.title.trim()&&t.title.length<=240&&typeof t.done==='boolean').slice(0,100):[]
     const validProjects=Array.isArray(oldProjects)?oldProjects.filter((p:Project)=>p&&Number.isSafeInteger(p.id)&&p.id>0&&typeof p.title==='string'&&!!p.title.trim()&&p.title.length<=180&&['Business','Personal'].includes(p.category)&&Number.isInteger(p.impact)&&p.impact>=1&&p.impact<=10&&Number.isInteger(p.speed)&&p.speed>=1&&p.speed<=10&&typeof p.done==='boolean').slice(0,100):[]
     setLegacy(validTasks.length||validProjects.length?{tasks:validTasks,projects:validProjects}:null)
    }else setLegacy(null)
   }catch{setLegacy(null)}
   setNotice('')
  }catch(e){setNotice(e instanceof Error?e.message:'Cloud tasks are unavailable.')}
  finally{setLoading(false)}
 }
 useEffect(()=>{void reload(true)},[])
 async function mutate(payload:Record<string,unknown>){
  if(busy||loading)return false
  setBusy(true);setNotice('')
  try {
   const response=await fetch('/api/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
   const result=await response.json().catch(()=>({}))
   if(!response.ok)throw new Error(result.error||'Unable to save changes.')
   await reload()
   return true
  }catch(e){setNotice(e instanceof Error?e.message:'Could not save.');return false}
  finally{setBusy(false)}
 }
 async function importLegacy(){
  if(!legacy||!accountId)return
  const copy=legacy
  if(await mutate({action:'import',tasks:copy.tasks,projects:copy.projects})){
   try{window.localStorage.setItem('lg-tasks-imported:'+accountId,'1')}catch{}
   setLegacy(null)
   setNotice('Browser tasks and projects imported. Original browser copies were kept as a backup.')
  }
 }
 const openTasks=tasks.filter(t=>!t.done)
 const openProjects=projects.filter(p=>!p.done)
 const shownTasks=tasks.filter(t=>taskFilter==='all'||(taskFilter==='open'?!t.done:t.done))
 const shownProjects=useMemo(()=>projects.filter(p=>p.category===category).sort((a,b)=>Number(a.done)-Number(b.done)||(b.impact+b.speed)-(a.impact+a.speed)),[projects,category])
 const input='w-full rounded border border-[#ded7cf] bg-white px-3 py-3 text-sm outline-none focus:border-[#a26028]'
 const makeTask=async()=>{
  const title=taskDraft.trim()
  if(!title)return
  if(tasks.length>=100){setNotice('Complete and clear older tasks before adding more than 100.');return}
  if(await mutate({action:'saveTask',task:{id:Date.now()*1000+Math.floor(Math.random()*1000),title,done:false}}))setTaskDraft('')
 }
 const resetProject=()=>{setEditingId(null);setProjectDraft('');setProjectCategory(category);setImpact(8);setSpeed(7)}
 const saveProject=async()=>{
  const title=projectDraft.trim()
  if(!title)return
  if(editingId===null&&projects.filter(p=>p.category===projectCategory&&!p.done).length>=25){setNotice('Complete a project before adding more than 25 active projects in a category.');return}
  const project={id:editingId??(Date.now()*1000+Math.floor(Math.random()*1000)),title,category:projectCategory,impact,speed,done:editingId!==null?!!projects.find(p=>p.id===editingId)?.done:false}
  if(await mutate({action:'saveProject',project}))resetProject()
 }
 return <main className="mx-auto w-full max-w-[1320px] px-5 py-9 text-[#292621] lg:px-10">
  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e1d9d0] pb-7">
   <div><p className="text-[11px] font-semibold uppercase tracking-[.17em] text-[#a26028]">Native Module</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Tasks & Projects</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#7c7268]">A dedicated space to track today's work and prioritize the projects that move your business forward.</p></div>
   <div className="flex gap-3 text-xs"><div className="rounded border border-[#e4ddd5] bg-white px-4 py-3"><strong className="text-lg">{openTasks.length}</strong><span className="ml-2 text-[#82776a]">open tasks</span></div><div className="rounded border border-[#e4ddd5] bg-white px-4 py-3"><strong className="text-lg">{openProjects.length}</strong><span className="ml-2 text-[#82776a]">active projects</span></div></div>
  </div>
  <div className="mt-7 flex gap-7 border-b border-[#e3ddd6]">
   <button aria-pressed={section==='tasks'} onClick={()=>setSection('tasks')} className={'border-b-2 pb-3 text-sm font-semibold '+(section==='tasks'?'border-[#a26028] text-[#a26028]':'border-transparent text-[#81766b]')}>Tasks</button>
   <button aria-pressed={section==='projects'} onClick={()=>setSection('projects')} className={'border-b-2 pb-3 text-sm font-semibold '+(section==='projects'?'border-[#a26028] text-[#a26028]':'border-transparent text-[#81766b]')}>Projects</button>
  </div>
  {loading&&<p role="status" className="mt-4 text-xs text-[#7b7168]">Loading your cloud workspace…</p>}
  {legacy&&<div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded border border-[#d9c9b4] bg-[#f8f2ea] p-4"><div><p className="text-sm font-semibold">Older browser records found</p><p className="mt-1 text-xs text-[#786c5d]">{legacy.tasks.length} tasks and {legacy.projects.length} projects saved on this device. Import them once into your account. Original browser copies will remain as a backup.</p></div><button disabled={loading||busy} onClick={()=>void importLegacy()} className="bg-[#a26028] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40">Import to Cloud</button></div>}
  {notice&&<p role="status" className="mt-4 text-xs text-[#925a2c]">{notice}</p>}
  {section==='tasks'&&<div className="mt-7 grid gap-7 lg:grid-cols-[minmax(0,1fr)_310px]">
   <section className="min-w-0 rounded border border-[#e3dbd2] bg-white p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">My Tasks</h2><p className="mt-1 text-xs text-[#877d72]">Keep the list clear and actionable.</p></div><div className="flex gap-2">{(['open','all','done'] as const).map(f=><button key={f} onClick={()=>setTaskFilter(f)} className={'rounded px-3 py-2 text-xs capitalize '+(taskFilter===f?'bg-[#f0e8de] font-semibold text-[#9a5827]':'text-[#81766b] hover:bg-[#faf7f4]')}>{f==='open'?'To do':f==='done'?'Completed':'All'}</button>)}</div></div>
    <form onSubmit={e=>{e.preventDefault();void makeTask()}} className="mt-7 flex gap-3"><input aria-label="New task" maxLength={240} className={input} value={taskDraft} placeholder="What needs to get done?" onChange={e=>setTaskDraft(e.target.value)}/><button type="submit" disabled={loading||busy||!taskDraft.trim()} className="shrink-0 bg-[#a26028] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40">Add Task</button></form>
    <div className="mt-6 divide-y divide-[#eee8e2] border-t border-[#eee8e2]">
     {shownTasks.map(task=><div key={task.id} className="flex items-center gap-4 py-4"><input aria-label={'Complete '+task.title} type="checkbox" className="h-4 w-4 accent-[#a26028]" checked={task.done} onChange={e=>void mutate({action:'saveTask',task:{...task,done:e.target.checked}})}/><span className={'flex-1 text-sm '+(task.done?'text-[#aaa] line-through':'')}>{task.title}</span><button aria-label={'Delete '+task.title} onClick={()=>void mutate({action:'deleteTask',id:task.id})} className="text-xs text-[#8d8177] hover:text-red-700">Remove</button></div>)}
     {!shownTasks.length&&<div className="py-14 text-center text-sm text-[#91867b]">{taskFilter==='open'?'All caught up. Add your next task above.':'No tasks in this view.'}</div>}
    </div>
   </section>
   <aside className="h-fit space-y-5">
    <div className="rounded border border-[#e4ddd5] bg-white p-6"><p className="text-[11px] font-semibold uppercase tracking-[.15em] text-[#9b6135]">Task overview</p><p className="mt-5 text-3xl font-semibold">{openTasks.length}<span className="ml-2 text-sm font-normal text-[#8a8177]">remaining</span></p><p className="mt-2 text-xs text-[#7c7369]">{tasks.filter(t=>t.done).length} completed task(s)</p><button onClick={()=>void mutate({action:'clearTasks'})} disabled={loading||busy||!tasks.some(t=>t.done)} className="mt-5 text-xs font-semibold text-[#a26028] disabled:opacity-40">Clear completed tasks</button></div>
    <div className="rounded border border-[#e4ddd5] bg-[#f4eee8] p-6"><h3 className="text-sm font-semibold">Planning tip</h3><p className="mt-2 text-xs leading-6 text-[#796e63]">Start with Toolbox AI to plan your day, then use this module to keep your commitments organized.</p></div>
   </aside>
  </div>}
  {section==='projects'&&<div className="mt-7 grid gap-7 lg:grid-cols-[minmax(0,1fr)_360px]">
   <section className="min-w-0 rounded border border-[#e3dbd2] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Project Priorities</h2><p className="mt-1 text-xs text-[#877d72]">Rank projects by impact and speed of implementation.</p></div><div className="flex gap-2">{(['Business','Personal'] as const).map(c=><button key={c} onClick={()=>{setCategory(c);if(editingId===null)setProjectCategory(c)}} className={'rounded px-4 py-2 text-xs '+(category===c?'bg-[#f0e8de] font-semibold text-[#9a5827]':'text-[#81766b]')}>{c}</button>)}</div></div>
    <div className="mt-6 divide-y divide-[#eee8e2] border-t border-[#eee8e2]">{shownProjects.map(p=><div key={p.id} className="flex items-center gap-4 py-5"><input type="checkbox" aria-label={'Complete '+p.title} className="h-4 w-4 accent-[#a26028]" checked={p.done} onChange={e=>void mutate({action:'saveProject',project:{...p,done:e.target.checked}})}/><div className="min-w-0 flex-1"><p className={'text-sm font-medium '+(p.done?'text-[#aaa] line-through':'')}>{p.title}</p><p className="mt-2 text-xs text-[#80766c]">Impact {p.impact} + Speed {p.speed} = <strong className="text-[#a26028]">{p.impact+p.speed}/20</strong></p></div><button className="text-xs text-[#a26028]" onClick={()=>{setEditingId(p.id);setProjectDraft(p.title);setProjectCategory(p.category);setImpact(p.impact);setSpeed(p.speed)}}>Edit</button><button aria-label={'Delete '+p.title} className="text-xs text-[#80766c]" onClick={()=>void mutate({action:'deleteProject',id:p.id})}>Remove</button></div>)}
    {!shownProjects.length&&<p className="py-14 text-center text-sm text-[#93877b]">No {category.toLowerCase()} projects yet. Add one to get started.</p>}</div>
    <button onClick={()=>void mutate({action:'clearProjects'})} disabled={loading||busy||!projects.some(p=>p.done)} className="mt-5 text-xs font-semibold text-[#a26028] disabled:opacity-40">Clear completed projects</button>
   </section>
   <aside className="h-fit rounded border border-[#e3dbd2] bg-white p-6"><h3 className="text-lg font-semibold">{editingId!==null?'Edit Project':'New Project'}</h3><p className="mt-2 text-xs leading-5 text-[#81766b]">Choose a clear outcome, then prioritize it against the other projects.</p>
    <form onSubmit={e=>{e.preventDefault();void saveProject()}} className="mt-6 space-y-5">
     <label className="block text-xs font-semibold">Project name<input maxLength={180} className={'mt-2 '+input} placeholder="Project name" value={projectDraft} onChange={e=>setProjectDraft(e.target.value)}/></label>
     <label className="block text-xs font-semibold">Category<select className={'mt-2 '+input} value={projectCategory} onChange={e=>setProjectCategory(e.target.value as 'Business'|'Personal')}><option>Business</option><option>Personal</option></select></label>
     <div><div className="flex justify-between text-xs"><label htmlFor="project-impact">Impact</label><strong>{impact}/10</strong></div><input id="project-impact" type="range" min={1} max={10} value={impact} onChange={e=>setImpact(Number(e.target.value))} className="mt-3 w-full accent-[#a26028]"/></div>
     <div><div className="flex justify-between text-xs"><label htmlFor="project-speed">Implementation speed</label><strong>{speed}/10</strong></div><input id="project-speed" type="range" min={1} max={10} value={speed} onChange={e=>setSpeed(Number(e.target.value))} className="mt-3 w-full accent-[#a26028]"/></div>
     <div className="flex items-center justify-between border-t border-[#eee8e2] pt-4 text-xs"><span>Priority score</span><strong className="text-[#a26028]">{impact+speed}/20</strong></div>
     <div className="flex gap-2"><button disabled={loading||busy||!projectDraft.trim()} type="submit" className="flex-1 bg-[#a26028] px-4 py-3 text-xs font-semibold text-white disabled:opacity-40">{editingId!==null?'Save Project':'Add Project'}</button>{editingId!==null&&<button type="button" className="border border-[#e0d8cf] px-4 text-xs" onClick={resetProject}>Cancel</button>}</div>
    </form>
   </aside>
  </div>}
  <p className="mt-7 text-xs text-[#90847a]">Tasks and projects are saved privately to your LG Loan Toolbox account and sync across devices. Toolbox AI can read these items for planning, but cannot edit them.</p>
 </main>
}
