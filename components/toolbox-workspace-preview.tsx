'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import type { Tool } from '@/lib/types'
import InlineNativeModule, { isInlineNativeModule } from '@/components/workspace-native-modules'
import TasksModule from '@/components/tasks-module'
import AIWorkspace from '@/components/ai-workspace'
import {marketplaceSection} from '@/lib/marketplace-kind'
import HtmlToolViewer from '@/components/html-tool-viewer'
import MarketplaceWorkspace from '@/components/marketplace-workspace'

type NavIcon='panel'|'home'|'ai'|'tasks'|'target'|'people'|'loan'|'house'|'apps'|'external'|'tools'|'market'
function NavGlyph({name}:{name:NavIcon}){
 const paths:Record<NavIcon,React.ReactNode>={
 panel:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>,
 home:<><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/></>,
 ai:<><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/></>,
 tasks:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 10l2 2 4-4M8 16h7"/></>,
 target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
 people:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></>,
 loan:<><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
 house:<><path d="m3 10 9-7 9 7v10H3zM8 14l3 3 5-5"/></>,
 apps:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
 external:<><path d="M13 3h8v8M21 3l-10 10M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></>,
 tools:<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h1m6 0h1M8 16h1m6 0h1"/></>,
 market:<><path d="M4 9 6 3h12l2 6v3H4zM5 12v9h14v-9M9 21v-6h6v6"/></>
 }
 return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name]}</svg>
}
function moduleIcon(path:string):NavIcon{
 if(path.startsWith('/originator-engine'))return 'target'
 if(path.startsWith('/realtor-partner-engine'))return 'people'
 if(path.startsWith('/loan-pilot'))return 'loan'
 if(path.startsWith('/post-close'))return 'house'
 return 'apps'
}
type Tab = { id: string; name: string; href: string; kind: 'home' | 'module' | 'tool' | 'directory' }
export default function ToolboxWorkspacePreview({ catalog, aiAllowed=true, aiConnected=false, welcomeName='', viewerId='', isLoanOfficer=true }: { catalog: Tool[]; aiAllowed?:boolean; aiConnected?:boolean; welcomeName?:string; viewerId?:string; isLoanOfficer?:boolean }) {
  const [active, setActive] = useState('home')
  const [tabs, setTabs] = useState<Tab[]>([{ id: 'home', name: aiConnected?'Toolbox AI':'Home', href: '/workspace', kind: 'home' }])
  const [collapsed,setCollapsed]=useState(false)
  const sidebarKey='lg-toolbox-sidebar:'+viewerId
  const sessionKey='lg-toolbox-workspace-v1:'+viewerId
  const [hydrated, setHydrated] = useState(false)
  const [prompt,setPrompt]=useState('')
  const [initialChatRequest,setInitialChatRequest]=useState<{key:number;prompt:string}|undefined>()
  const [error,setError]=useState('')
  const [favoriteIds, setFavoriteIds] = useState<string[] | null>(null)
  const [installedTools,setInstalledTools]=useState<Tool[]>(catalog)
  const [directorySearch, setDirectorySearch] = useState('')
  const initialToolRef = useRef(false)

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(sidebarKey)==='collapsed')
      if(viewerId){
        const saved=JSON.parse(window.localStorage.getItem(sessionKey)||'null')
        const allowed:Tab[]=[{id:'home',name:aiConnected?'Toolbox AI':'Home',href:'/workspace',kind:'home'},{id:'/tasks',name:'Tasks',href:'/tasks',kind:'module'},{id:'/marketplace',name:'Marketplace',href:'/marketplace',kind:'module'},...(['native','external','tools'] as const).map(k=>({id:'directory:'+k,href:'directory:'+k,name:k==='native'?'All Native Apps':k==='external'?'All External Apps':'All Tools',kind:'directory' as const}))]
        if(aiConnected)allowed.push({id:'/toolbox-ai',href:'/toolbox-ai',name:'AI Chat',kind:'module'})
        for(const tool of catalog.filter(t=>t.tool_type==='native')){
          const href=normalizedPath(tool)??externalUrl(tool)
          if(href&&href!=='/workspace'&&href!=='/toolbox-ai')allowed.push({id:href,href,name:tool.name,kind:marketplaceSection(tool)==='modules'?'module':'tool'})
        }
        if(Array.isArray(saved?.ids)){
          const restored=[allowed[0],...Array.from(new Set<string>(saved.ids.filter((x:unknown)=>typeof x==='string'))).slice(0,30).filter(x=>x!=='home').flatMap(x=>allowed.find(t=>t.id===x)??[])]
          setTabs(restored);setActive(restored.some(t=>t.id===saved.active)?saved.active:'home')
        }
      }
      const savedFavorites = window.localStorage.getItem('lg-workspace-preview-favorites')
      if (savedFavorites !== null) {
        const parsed = JSON.parse(savedFavorites)
        if (Array.isArray(parsed)) setFavoriteIds(parsed.filter(x=>typeof x==='string').slice(0,100))
      }
    } catch { /* Optional. */ }
    setHydrated(true)
  }, [sidebarKey,sessionKey])
  useEffect(()=>{if(!hydrated||!viewerId)return;try{window.localStorage.setItem(sessionKey,JSON.stringify({ids:tabs.map(t=>t.id),active}))}catch{}},[tabs,active,hydrated,sessionKey,viewerId])
  useEffect(()=>{if(!hydrated)return;try{window.localStorage.setItem(sidebarKey,collapsed?'collapsed':'expanded')}catch{}},[collapsed,hydrated,sidebarKey])
  useEffect(() => { if (!hydrated || favoriteIds===null) return; try { window.localStorage.setItem('lg-workspace-preview-favorites', JSON.stringify(favoriteIds)) } catch { /* Optional. */ } }, [favoriteIds, hydrated])

  const open = (name: string, href: string, kind: Tab['kind'] = 'module') => {
    if(!aiConnected&&href.startsWith('/toolbox-ai'))return
    // A single tab per destination. All native content stays mounted when inactive.
    setTabs(old => old.some(t => t.id === href) ? old : [...old, { id: href, name, href, kind }])
    setActive(href)
  }
  const normalizedPath = (tool: Tool) => {
    if (!tool.tool_url) return null
    try {
      const url = new URL(tool.tool_url, typeof window === 'undefined' ? 'https://www.lgloantoolbox.com' : window.location.origin)
      if (typeof window !== 'undefined' && url.origin !== window.location.origin) return null
      if (!/^https?:$/.test(url.protocol)) return null
      return url.pathname + url.search
    } catch { return null }
  }
  const externalUrl = (tool: Tool) => {
    try {
      const url = new URL(tool.tool_url ?? '')
      return /^https?:$/.test(url.protocol) ? url.href : null
    } catch { return null }
  }
  const moduleLinks = installedTools.filter(t=>marketplaceSection(t)==='modules')
    .map(t=>({name:t.name,href:normalizedPath(t)??t.tool_url??''}))
    .filter(m=>Boolean(m.href))
  const installedNativeTools = installedTools.filter(t => marketplaceSection(t)==='tools')
  const installedExternal = installedTools.filter(t => t.tool_type === 'external')
  const pinnedNativeTools = favoriteIds === null ? installedNativeTools.slice(0,5) : installedNativeTools.filter(t=>favoriteIds.includes(t.id)).slice(0,5)
  const pinnedExternalApps = favoriteIds === null ? installedExternal.slice(0,5) : installedExternal.filter(t=>favoriteIds.includes(t.id)).slice(0,5)
  const safeInternalPath = (href: string) => {
    try {
      const u = new URL(href, typeof window === 'undefined' ? 'https://www.lgloantoolbox.com' : window.location.origin)
      return (typeof window === 'undefined' || u.origin === window.location.origin) && /^https?:$/.test(u.protocol) ? u.pathname + u.search : null
    } catch { return null }
  }
  const openNative = (name: string, href: string, kind: 'module' | 'tool') => {
    const internal = safeInternalPath(href)
    if (internal) open(name, internal, kind)
    else {
      try {
        const url = new URL(href)
        if (/^https?:$/.test(url.protocol)) open(name, url.href, kind)
        else setError('This item needs a valid HTTP(S) launch URL in Admin.')
      } catch { setError('This item needs a valid launch URL in Admin.') }
    }
  }
  const openExternal = (tool: Tool) => {
    const url = externalUrl(tool)
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
    else setError('This app needs a valid HTTP(S) launch URL in Admin.')
  }
  const setPinned = (tool: Tool) => {
    setFavoriteIds(previous => {
      const base = previous ?? [...installedNativeTools.slice(0,5), ...installedExternal.slice(0,5)].map(t=>t.id)
      return base.includes(tool.id) ? base.filter(id=>id!==tool.id) : [...base,tool.id]
    })
  }
  const openNewWindow = (url: string) => {
    if (url.startsWith('directory:')) return
    const resolved = safeInternalPath(url)
    if (resolved) window.open(resolved, '_blank', 'noopener,noreferrer')
    else {
      try {
        const parsed = new URL(url)
        if (/^https?:$/.test(parsed.protocol)) window.open(parsed.href, '_blank', 'noopener,noreferrer')
      } catch { /* Never open an invalid URL. */ }
    }
  }
  useEffect(() => {
    if (initialToolRef.current || !hydrated) return
    initialToolRef.current = true
    const search=new URLSearchParams(window.location.search)
    if(search.get('view')==='marketplace')open('Marketplace','/marketplace','module')
    const id = search.get('tool')
    const tool = catalog.find(t=>t.id===id && t.tool_type==='native')
    if (tool?.tool_url) openNative(tool.name,tool.tool_url,tool.category==='Native Module'?'module':'tool')
  // Initial link handling is deliberately one-time; installed catalog is fixed per page request.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated])
  const close = (id: string) => {
    setTabs(old => old.filter(t => t.id !== id))
    if (active === id) setActive('home')
  }
  function beginChat(text?:string){
    if(!aiConnected)return
    const content=(text??prompt).trim()
    if(!content){open('AI Chat','/toolbox-ai','module');return}
    setInitialChatRequest({key:Date.now(),prompt:content})
    setPrompt('')
    open('AI Chat','/toolbox-ai','module')
  }
  function navItem(name:string,icon:NavIcon,action:()=>void,selected=false,directory=false){
    return <button type="button" title={name} aria-label={name} aria-current={selected?'page':undefined} onClick={action} className={'flex w-full min-w-0 items-center rounded-sm py-2.5 hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-primary '+(collapsed?'justify-center px-0':'gap-2.5 px-3 text-left')+' '+(selected?'bg-white font-semibold text-primary':directory?'text-primary':'text-[#4f4b47]')}><NavGlyph name={icon}/>{!collapsed&&<span className={'truncate '+(directory?'text-[11px]':'text-[12px]')}>{name}</span>}</button>
  }
  function navSection(name:string){return collapsed?<div className="my-3 border-t border-[#ded6ce]"/>:<div className="mb-2 mt-7 px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">{name}</div>}
  return <div className="flex h-[calc(100dvh-73px)] min-h-0 overflow-hidden bg-[#faf9f7] text-foreground">
    <aside aria-label="Workspace navigation" className={'hidden shrink-0 flex-col overflow-y-auto border-r border-[#e2ded8] bg-[#f2eee9] py-5 transition-[width] duration-150 motion-reduce:transition-none md:flex '+(collapsed?'w-[56px] px-2':'w-[232px] px-4')}>
      <div className={'flex items-center '+(collapsed?'justify-center':'justify-between px-2')}>
        {!collapsed&&<span className="text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">Workspace</span>}
        <button type="button" aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} title={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#766858] hover:bg-white hover:text-primary"><NavGlyph name="panel"/></button>
      </div>
      <div className="mt-3 space-y-1">
        {aiConnected&&navItem('Toolbox AI','ai',()=>open('AI Chat','/toolbox-ai','module'),active==='home'||active==='/toolbox-ai')}
        {!aiConnected&&navItem('Home','home',()=>setActive('home'),active==='home')}
        {navItem('Tasks','tasks',()=>open('Tasks','/tasks','module'),active==='/tasks')}
      </div>
      {navSection('Native apps')}
      <div className="space-y-0.5">{moduleLinks.map(m=><div key={m.href}>{navItem(m.name,moduleIcon(m.href),()=>openNative(m.name,m.href,'module'),active===m.href)}</div>)}</div>
      {navItem('All Native Apps','apps',()=>open('All Native Apps','directory:native','directory'),active==='directory:native',true)}
      {navSection('External apps')}
      <div className="space-y-0.5">{pinnedExternalApps.map(t=>externalUrl(t)?<div key={t.id}>{navItem(t.name,'external',()=>openExternal(t))}</div>:null)}</div>
      {navItem('All External Apps','external',()=>open('All External Apps','directory:external','directory'),active==='directory:external',true)}
      {navSection('Tools')}
      <div className="space-y-0.5">{pinnedNativeTools.map(t=><div key={t.id}>{navItem(t.name,'tools',()=>openNative(t.name,t.tool_url??'','tool'),active===normalizedPath(t))}</div>)}</div>
      {navItem('All Tools','tools',()=>open('All Tools','directory:tools','directory'),active==='directory:tools',true)}
      <div className="mt-5">{navItem('Marketplace','market',()=>open('Marketplace','/marketplace','module'),active==='/marketplace')}</div>
    </aside>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <nav aria-label="Workspace tabs" className="flex min-h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-[#e2ded8] bg-white px-3 md:px-6">
        {tabs.map(t => <div key={t.id} className={'flex shrink-0 items-center border-b-2 '+(active===t.id?'border-primary text-foreground':'border-transparent text-[#777]')}>{t.id!=='home'&&<button aria-label={'Close '+t.name} title={'Close '+t.name} onClick={()=>close(t.id)} className="pl-2 text-sm text-[#999] hover:text-primary">×</button>}<button className="px-3 py-3 text-xs" onClick={()=>setActive(t.id)}>{t.name}</button>{t.id!=='home' && t.kind!=='directory' && <button title={'Open '+t.name+' in new browser tab'} aria-label={'Open '+t.name+' in new browser tab'} onClick={()=>openNewWindow(t.href)} className="pr-2 text-xs text-[#777] hover:text-primary">↗</button>}</div>)}
      </nav>
      <div className="flex flex-wrap gap-2 border-b border-[#e9e5df] bg-white p-2 md:hidden">
        <button onClick={()=>open('Marketplace','/marketplace','module')} className="border border-[#e1dad3] px-2 py-1 text-[10px]">Marketplace</button>
        <button onClick={()=>open('Tasks','/tasks','module')} className="border border-[#e1dad3] px-2 py-1 text-[10px]">Tasks</button>
        {moduleLinks.map(m=><button key={m.href} onClick={()=>openNative(m.name,m.href,'module')} className="border border-[#e1dad3] px-2 py-1 text-[10px]">{m.name}</button>)}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" style={{display:active==='home'?'block':'none'}}>
        {aiConnected?<main className="mx-auto flex max-w-[1000px] flex-col px-6 py-16 lg:px-12 lg:py-24">
          <div className="text-[11px] font-medium uppercase tracking-[.16em] text-primary">Toolbox AI</div>
          <h1 className="mt-5 text-[34px] font-medium tracking-[-1.2px] md:text-[43px]">What are we working on today?</h1>
          <p className="mt-3 max-w-[570px] text-[13px] leading-6 text-muted-foreground">Your Chief of Staff for planning, prospecting, production, and everything in between.</p>
          <div className="mt-12 flex flex-wrap gap-2">
            <button onClick={()=>beginChat('Help me build a balanced, realistic gameplan for today based on my theme day, pipeline priorities, prospecting goals, and the work I need to accomplish. Distinguish actual connected data from anything you cannot yet see.')} className="border border-[#d8cec3] bg-white px-4 py-3 text-xs text-[#65452e] hover:border-primary">Plan my day ↗</button>
            <button onClick={()=>beginChat('Help me prepare for today’s Realtor conversations.')} className="border border-[#e6e0da] bg-white px-4 py-3 text-xs hover:border-primary">Realtor conversations</button>
            <button onClick={()=>beginChat('Help me review the most important production priorities today.')} className="border border-[#e6e0da] bg-white px-4 py-3 text-xs hover:border-primary">Production priorities</button>
          </div>
          {error&&<p role="alert" className="mt-5 text-xs text-red-700">{error}</p>}
          <form onSubmit={e=>{e.preventDefault();beginChat()}} className="mt-14">
            <div className="border border-[#d5cfc7] bg-white p-3 shadow-[0_4px_24px_rgba(30,30,30,.035)]">
              <textarea aria-label="Start a Toolbox AI conversation" rows={3} placeholder="Ask Toolbox AI anything…" className="w-full resize-none border-0 bg-transparent px-2 py-2 text-[13px] outline-none" value={prompt} onChange={e=>setPrompt(e.target.value)}/>
              <div className="flex items-center justify-end border-t border-[#efebe7] pt-3"><button type="submit" className="bg-primary px-5 py-2 text-xs text-white">{prompt.trim()?'Start Chat →':'Open Chats →'}</button></div>
            </div>
          </form>
          <button onClick={()=>beginChat()} className="mt-5 self-start text-xs text-primary underline">View previous chats</button>
        </main>: <main className="mx-auto flex max-w-[1000px] flex-col px-6 py-16 lg:px-12 lg:py-24"><div className="text-[11px] font-medium uppercase tracking-[.16em] text-primary">LG Loan Toolbox</div><h1 className="mt-5 text-[34px] font-medium tracking-tight md:text-[43px]">Welcome{welcomeName?", "+welcomeName:""}.</h1><p className="mt-3 max-w-[570px] text-[13px] leading-6 text-muted-foreground">Your apps, tasks and tools are ready when you are.</p>{aiAllowed&&<section className="mt-10 max-w-[680px] border border-[#e2ded8] bg-white p-6 sm:p-8"><div className="eyebrow mb-3">MEET TOOLBOX AI</div><h2 className="text-xl font-medium">Your personal AI-powered Chief of Staff.</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Designed specifically for mortgage professionals, Toolbox AI helps you manage, grow and organize your business.</p><ul className="mt-5 space-y-3 text-sm">{['Plan your day and prioritize your activities','Track your goals and business performance','Develop Realtor and consumer-direct marketing strategies','Research lending guidelines with cited sources','Research markets, industry news and business opportunities','Learn your business, preferences and processes','Manage tasks, projects and daily commitments'].map(t=><li key={t} className="flex gap-3"><span className="text-primary">✓</span>{t}</li>)}</ul><p className="mt-6 border-t border-border pt-5 text-sm leading-6">To get started, simply add your OpenAI API credentials in Settings and personalize your AI experience.</p><Link href="/settings" className="btn-primary mt-4 inline-flex">Set Up Toolbox AI</Link><p className="mt-3 text-xs text-muted-foreground">Setup instructions are provided in Settings. API usage charges apply.</p></section>}</main>}
      </div>
      {tabs.filter(t => t.id !== 'home').map(tab => <div key={tab.id} style={{display:active===tab.id?'block':'none'}} className={"min-h-0 min-w-0 flex-1 "+(tab.href==='/toolbox-ai'?'overflow-hidden':'overflow-y-auto')}>
        {tab.href === '/marketplace' ? <MarketplaceWorkspace onLibraryChange={tools=>{const activeIds=new Set(tools.filter(t=>t.inLibrary).map(t=>t.tool_url));setInstalledTools(tools.filter(t=>t.inLibrary));setTabs(old=>old.filter(t=>t.id==='home'||t.href==='/marketplace'||t.href==='/tasks'||t.href==='/toolbox-ai'||!installedTools.some(inst=>inst.tool_url===t.href)||activeIds.has(t.href)));if(installedTools.some(t=>t.tool_url===active&&!activeIds.has(active)))setActive('/marketplace')}} onOpenNative={openNative} /> : tab.href === '/toolbox-ai' ? <AIWorkspace embedded viewerId={viewerId} initialRequest={initialChatRequest}/> : tab.href === '/tasks' ? <TasksModule /> : tab.kind === 'directory' ? <main className="mx-auto max-w-4xl px-6 py-10">
          <h1 className="mb-2">{tab.name}</h1>
          <p className="mb-5 text-sm text-muted-foreground">Your installed items. Browse more in Marketplace. External Apps and Tools can be pinned to the sidebar.</p>
          <input aria-label={'Search '+tab.name} value={active===tab.id?directorySearch:''} onChange={e=>setDirectorySearch(e.target.value)} placeholder="Search saved items…" className="mb-6 w-full border border-[#ddd7d0] bg-white px-3 py-2.5 text-sm outline-none focus:border-primary"/>
          <div className="divide-y divide-[#e3ddd6] border-t border-[#e3ddd6]">
            {(tab.id === 'directory:native' ? installedTools.filter(t=>marketplaceSection(t)==='modules') : tab.id === 'directory:external' ? installedExternal : installedNativeTools).filter(t=>(t.name+' '+(t.description??'')).toLowerCase().includes((active===tab.id?directorySearch:'').trim().toLowerCase())).map(t=><div key={t.id} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0 flex-1"><strong className="text-sm">{t.name}</strong><p className="mt-1 text-xs text-muted-foreground">{t.description}</p></div>{tab.id !== 'directory:native'&&<button onClick={()=>setPinned(t)} title={favoriteIds===null ? 'Customize sidebar favorites' : favoriteIds.includes(t.id)?'Unpin from sidebar':'Pin to sidebar'} className="shrink-0 text-[11px] text-primary">{(favoriteIds??[...installedNativeTools.slice(0,5),...installedExternal.slice(0,5)].map(t=>t.id)).includes(t.id)?'★ Pinned':'☆ Pin'}</button>}
              {tab.id === 'directory:external' ? (externalUrl(t)?<a href={externalUrl(t)!} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs text-primary">Open ↗</a>:<span className="text-xs text-muted-foreground">Unavailable</span>):<div className="flex shrink-0 gap-3"><button onClick={()=>openNative(t.name,t.tool_url ?? '', tab.id==='directory:native'?'module':'tool')} className="text-xs text-primary">Open here</button>{t.tool_url&&<button onClick={()=>openNewWindow(t.tool_url!)} className="text-xs text-primary">New tab ↗</button>}</div>}
            </div>)}
          </div>
          <button onClick={()=>open('Marketplace','/marketplace','module')} className="mt-8 text-sm text-primary underline">Browse Marketplace →</button>
        </main> : tab.href.startsWith('/html-tool/') ? <HtmlToolViewer id={tab.href.split('/')[2]}/> : isInlineNativeModule(tab.href) ? <InlineNativeModule path={tab.href} isLoanOfficer={isLoanOfficer} /> : (tab.href === '/loan-pilot' || tab.href === '/post-close') ? <main className="mx-auto max-w-3xl px-7 py-20"><h1>{tab.name}</h1><p className="mt-4 text-sm text-muted-foreground">This app is unavailable. Return to the workspace or contact support.</p></main> : tab.href.startsWith('/') || /^https?:\/\//.test(tab.href) ? <main className="flex min-h-[75vh] flex-col"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2ded8] bg-[#faf9f7] px-5 py-3"><span className="text-xs text-muted-foreground">{tab.kind==='tool'?'Native tool':'Native app'}</span><button onClick={()=>openNewWindow(tab.href)} className="text-xs text-primary">Open in new browser tab ↗</button></div><iframe title={tab.name} src={tab.href} referrerPolicy="strict-origin-when-cross-origin" className="min-h-[75vh] w-full flex-1 border-0" /></main> : null}
      </div>)}

    </div>
  </div>
}
