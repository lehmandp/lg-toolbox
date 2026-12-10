'use client'

import {useCallback,useEffect,useMemo,useState} from 'react'
import type {ToolWithState} from '@/lib/types'
import {isPaidTool} from '@/lib/types'

type Section='modules'|'tools'|'external'|'installed'
const core=[
 {name:'Originator Engine',description:'Plan daily prospecting, measure activities, goals and production.',path:'/originator-engine'},
 {name:'Realtor Partner Engine',description:'Organize Realtor relationships and purposeful outreach.',path:'/realtor-partner-engine'},
 {name:'Pipeline Manager',description:'Track loans, milestones and team workflows.',path:'/loan-pilot'},
 {name:'Post-Close Process',description:'Maintain relationships and follow-up after closing.',path:'/post-close'},
]
const corePath=new Set(core.map(m=>m.path))
const coreNames=new Set(core.map(m=>m.name.toLowerCase()))
const isCore=(tool:ToolWithState)=>coreNames.has(tool.name.trim().toLowerCase())||!!tool.tool_url&&corePath.has(tool.tool_url.split('?')[0].replace(/\/$/,''))
const category=(tool:ToolWithState):Exclude<Section,'installed'>=>tool.tool_type==='external'?'external':tool.category==='Native Module'?'modules':'tools'

export default function MarketplaceWorkspace({onLibraryChange,onOpenNative}:{onLibraryChange?:(tools:ToolWithState[])=>void;onOpenNative?:(name:string,path:string,kind:'module'|'tool')=>void}){
 const [section,setSection]=useState<Section>('modules')
 const [catalog,setCatalog]=useState<ToolWithState[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [busyId,setBusyId]=useState<string|null>(null)
 const [query,setQuery]=useState('')
 const [price,setPrice]=useState<'all'|'free'|'paid'>('all')
 const load=useCallback(async()=>{
  try{
   const r=await fetch('/api/marketplace',{cache:'no-store'})
   const d=await r.json()
   if(!r.ok)throw new Error(d.error||'Unable to load Marketplace')
   setCatalog(d.tools??[])
   setError('')
  }catch(e){setError(e instanceof Error?e.message:'Unable to load Marketplace')}
  finally{setLoading(false)}
 },[])
 useEffect(()=>{void load()},[load])
 const optional=useMemo(()=>catalog.filter(t=>!isCore(t)),[catalog])
 const categories=useMemo(()=>({
  modules:optional.filter(t=>category(t)==='modules'),
  tools:optional.filter(t=>category(t)==='tools'),
  external:optional.filter(t=>category(t)==='external'),
  installed:optional.filter(t=>t.inLibrary)
 }),[optional])
 const filtered=categories[section].filter(t=>(t.name+' '+(t.description??'')).toLowerCase().includes(query.trim().toLowerCase())).filter(t=>price==='all'||(price==='free'?!isPaidTool(t):isPaidTool(t)))
 async function toggle(tool:ToolWithState){
  if(isCore(tool))return
  setBusyId(tool.id);setError('')
  try {
   const method=tool.inLibrary?'DELETE':'POST'
   const r=await fetch('/api/library',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({toolId:tool.id})})
   const result=await r.json().catch(()=>({}))
   if(!r.ok)throw new Error(result.error||'Could not update your Toolbox')
   const updated=catalog.map(t=>t.id===tool.id?{...t,inLibrary:!tool.inLibrary}:t)
   setCatalog(updated)
   onLibraryChange?.(updated)
  }catch(e){setError(e instanceof Error?e.message:'Could not update your Toolbox')}
  finally{setBusyId(null)}
 }
 const launch=(tool:ToolWithState)=>{
  if(!tool.tool_url)return
  if(tool.tool_type==='external'){
   try{const u=new URL(tool.tool_url);if(!/^https?:$/.test(u.protocol))throw Error();window.open(u.href,'_blank','noopener,noreferrer')}
   catch{setError('External app needs a valid URL.')}
  }else onOpenNative?.(tool.name,tool.tool_url,category(tool)==='modules'?'module':'tool')
 }
 const sections:{key:Section;name:string;description:string}[]=[
  {key:'modules',name:'Native Modules',description:'Extend your workflow with optional Toolbox applications.'},
  {key:'tools',name:'Tools',description:'Add calculators, report builders and helpful utilities.'},
  {key:'external',name:'External Apps',description:'Save shortcuts to independently managed software and services.'},
  {key:'installed',name:'My Installed Items',description:'Manage the optional products you have added to your workspace.'}
 ]
 return <main className="mx-auto w-full max-w-[1320px] px-5 py-9 lg:px-10">
  <div className="border-b border-[#e1d9d0] pb-7">
   <p className="text-[11px] font-semibold uppercase tracking-[.17em] text-[#a26028]">Customize your workspace</p>
   <h1 className="mt-2 text-3xl font-semibold tracking-tight">Explore the Toolbox</h1>
   <p className="mt-3 max-w-[740px] text-sm leading-6 text-[#746b62]">Your core workspace is already included. Add optional modules, useful tools and external app shortcuts whenever you need them.</p>
  </div>
  <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   {sections.map(s=><button key={s.key} aria-pressed={section===s.key} onClick={()=>{setSection(s.key);setQuery('');setPrice('all')}} className={'min-h-[126px] rounded border p-5 text-left transition-colors '+(section===s.key?'border-[#b78456] bg-[#f3ebe1]':'border-[#e6dfd7] bg-white hover:border-[#b78456]')}>
     <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{s.name}</h2><span className="text-xs text-[#a26028]">{categories[s.key].length}</span></div>
     <p className="mt-3 text-xs leading-5 text-[#7a7066]">{s.description}</p>
   </button>)}
  </div>
  {section==='modules'&&<section className="mt-8 rounded border border-[#e5ded5] bg-white px-6 py-6">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div><h2 className="text-base font-semibold">Your four core modules</h2><p className="mt-1 text-xs text-[#84786c]">Included automatically for every Loan Officer. No installation required.</p></div>
    <span className="text-xs font-semibold text-[#a26028]">Included with your Toolbox</span>
   </div>
   <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {core.map(item=><div key={item.name} className="rounded border border-[#eee8e2] bg-[#faf9f7] p-4"><div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold">{item.name}</h3><span aria-label="Included" title="Included with your account" className="text-[#a26028]">✓</span></div><p className="mt-2 text-xs leading-5 text-[#80766a]">{item.description}</p><button onClick={()=>onOpenNative?.(item.name,item.path,'module')} className="mt-4 text-xs font-semibold text-[#a26028]">Open module →</button></div>)}
   </div>
  </section>}
  <section className="mt-8">
   <div className="flex flex-wrap items-end justify-between gap-4">
    <div><h2 className="text-lg font-semibold">{section==='modules'?'Additional Native Modules':sections.find(s=>s.key===section)?.name}</h2>
    <p className="mt-1 text-xs text-[#81786e]">{section==='installed'?'Uninstalling an item removes it from your workspace, not your account or the third-party service.':'Choose the products that fit the way you work.'}</p></div>
    <div className="flex flex-wrap items-center gap-2">
     <input aria-label="Search Marketplace products" className="min-w-0 rounded border border-[#ded6cd] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#a26028]" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products…"/>
     <select aria-label="Price filter" value={price} onChange={e=>setPrice(e.target.value as 'all'|'free'|'paid')} className="rounded border border-[#ded6cd] bg-white px-3 py-2.5 text-xs"><option value="all">All prices</option><option value="free">Free</option><option value="paid">Paid</option></select>
    </div>
   </div>
   {error&&<p role="alert" className="mt-4 text-xs text-red-700">{error} <button onClick={()=>void load()} className="underline">Retry</button></p>}
   {loading?<p className="mt-8 text-sm text-[#82776c]">Loading your products…</p>:filtered.length===0?<div className="mt-6 rounded border border-[#e5ded5] bg-white px-6 py-10 text-center text-sm text-[#877b6f]">{query||price!=='all'?'No products match these filters.':section==='modules'?'No additional native modules are currently published. Your four core modules are already available.':section==='installed'?'You haven’t installed optional items yet. Browse modules, tools or external apps to get started.':'No products published in this category yet.'}</div>:
    <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(tool=><article key={tool.id} className="flex min-h-[205px] flex-col rounded border border-[#e4dcd4] bg-white p-5">
     <div className="flex items-center justify-between gap-3"><span className="text-[10px] font-semibold uppercase tracking-[.13em] text-[#9b6337]">{category(tool)==='modules'?'Native Module':category(tool)==='external'?'External App':'Tool'}</span><span className="text-[10px] text-[#80756a]">{isPaidTool(tool)?'Paid (independent)':'Free'}</span></div>
     <h3 className="mt-3 text-base font-semibold">{tool.name}</h3>
     <p className="mt-2 flex-1 text-xs leading-6 text-[#776d62]">{tool.description??'No product description yet.'}</p>
     <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8e2] pt-4">
      <span className="text-xs text-[#86796f]">{tool.inLibrary?'Installed':'Not installed'}</span>
      <div className="flex items-center gap-3">
       {tool.inLibrary&&tool.tool_url&&<button onClick={()=>launch(tool)} className="text-xs font-semibold text-[#a26028]">Open ↗</button>}
       <button disabled={busyId!==null} onClick={()=>void toggle(tool)} className={'rounded border px-3 py-2 text-xs font-semibold disabled:opacity-50 '+(tool.inLibrary?'border-[#ded4ca] text-[#74665b] hover:border-red-600 hover:text-red-700':'border-[#a26028] text-[#a26028] hover:bg-[#f6eee7]')}>{busyId===tool.id?'Saving…':tool.inLibrary?'Uninstall':'Install'}</button>
      </div>
     </div>
    </article>)}</div>}
  </section>
  <p className="mt-8 text-[11px] leading-5 text-[#8b8176]">External app installation saves a shortcut only. External subscriptions, billing, and access remain with their respective providers. Uninstalling a native item hides its launcher without deleting its data.</p>
 </main>
}
