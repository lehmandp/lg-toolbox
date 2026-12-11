'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import type { Tool } from '@/lib/types'
import InlineNativeModule, { isInlineNativeModule } from '@/components/workspace-native-modules'
import TasksModule from '@/components/tasks-module'
import AIWorkspace from '@/components/ai-workspace'
import {marketplaceSection} from '@/lib/marketplace-kind'
import MarketplaceWorkspace from '@/components/marketplace-workspace'

type Tab = { id: string; name: string; href: string; kind: 'home' | 'module' | 'tool' | 'directory' }
export default function ToolboxWorkspacePreview({ catalog, aiAllowed=true, welcomeName='' }: { catalog: Tool[]; aiAllowed?:boolean; welcomeName?:string }) {
  const [active, setActive] = useState('home')
  const [tabs, setTabs] = useState<Tab[]>([{ id: 'home', name: aiAllowed?'Toolbox AI':'Home', href: '/workspace', kind: 'home' }])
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
      const savedFavorites = window.localStorage.getItem('lg-workspace-preview-favorites')
      if (savedFavorites !== null) {
        const parsed = JSON.parse(savedFavorites)
        if (Array.isArray(parsed)) setFavoriteIds(parsed.filter(x=>typeof x==='string').slice(0,100))
      }
    } catch { /* Optional. */ }
    setHydrated(true)
  }, [])
  useEffect(() => { if (!hydrated || favoriteIds===null) return; try { window.localStorage.setItem('lg-workspace-preview-favorites', JSON.stringify(favoriteIds)) } catch { /* Optional. */ } }, [favoriteIds, hydrated])

  const open = (name: string, href: string, kind: Tab['kind'] = 'module') => {
    if(!aiAllowed&&href.startsWith('/toolbox-ai'))return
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
    if(!aiAllowed)return
    const content=(text??prompt).trim()
    if(!content){open('AI Chat','/toolbox-ai','module');return}
    setInitialChatRequest({key:Date.now(),prompt:content})
    setPrompt('')
    open('AI Chat','/toolbox-ai','module')
  }
  return <div className="flex min-h-[calc(100vh-73px)] bg-[#faf9f7] text-foreground">
    <aside className="hidden w-[232px] shrink-0 flex-col border-r border-[#e2ded8] bg-[#f2eee9] px-4 py-7 md:flex">
      <div className="px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">Workspace</div>
      {aiAllowed&&<button onClick={() => open('AI Chat','/toolbox-ai','module')} className={'mt-3 w-full px-3 py-2.5 text-left text-[13px] '+(active==='home'?'bg-white font-semibold text-primary':'text-[#4f4b47] hover:bg-white/70')}>Toolbox AI</button>}
      <button onClick={() => open("Tasks", "/tasks", "module")} className={"mt-1 w-full px-3 py-2.5 text-left text-[13px] "+(active==="/tasks"?"bg-white font-semibold text-primary":"text-[#4f4b47] hover:bg-white/70")}>Tasks</button>
      <div className="mt-8 px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">Native apps</div>
      <div className="mt-3 space-y-0.5">{moduleLinks.map(m => <button key={m.href} onClick={() => openNative(m.name,m.href,'module')} className={'w-full px-3 py-2.5 text-left text-[12px] '+(active===m.href?'bg-white font-semibold text-primary':'text-[#4f4b47] hover:bg-white/70')}>{m.name}</button>)}</div>
      <button onClick={() => open('All Native Apps', 'directory:native', 'directory')} className="mt-2 w-full px-3 py-2 text-left text-[11px] text-primary">All Native Apps</button>
      <div className="mt-7 px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">External apps</div>
      <div className="mt-2 space-y-0.5">{pinnedExternalApps.map(t => externalUrl(t) ? <button key={t.id} onClick={() => openExternal(t)} className="block w-full truncate px-3 py-2 text-left text-[12px] text-[#4f4b47] hover:bg-white/70">{t.name}</button> : null)}
      <button onClick={() => open('All External Apps', 'directory:external', 'directory')} className="w-full px-3 py-2 text-left text-[11px] text-primary">All External Apps</button></div>
      <div className="mt-7 px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">Tools</div>
      <div className="mt-2 space-y-0.5">{pinnedNativeTools.map(t => <button key={t.id} onClick={() => openNative(t.name,t.tool_url ?? '', 'tool')} className="block w-full truncate px-3 py-2 text-left text-[12px] text-[#4f4b47] hover:bg-white/70">{t.name}</button>)}
      <button onClick={() => open('All Tools', 'directory:tools', 'directory')} className="w-full px-3 py-2 text-left text-[11px] text-primary">All Tools</button></div>
      <button onClick={()=>open('Marketplace','/marketplace','module')} className={'mt-5 w-full px-3 py-2 text-left text-[12px] '+(active==='/marketplace'?'bg-white font-semibold text-primary':'text-[#4f4b47] hover:bg-white/70')}>Marketplace</button>

    </aside>
    <div className="min-w-0 flex-1">
      <nav aria-label="Workspace tabs" className="flex min-h-12 items-center gap-1 overflow-x-auto border-b border-[#e2ded8] bg-white px-3 md:px-6">
        {tabs.map(t => <div key={t.id} className={'flex shrink-0 items-center border-b-2 '+(active===t.id?'border-primary text-foreground':'border-transparent text-[#777]')}>{t.id!=='home'&&<button aria-label={'Close '+t.name} title={'Close '+t.name} onClick={()=>close(t.id)} className="pl-2 text-sm text-[#999] hover:text-primary">×</button>}<button className="px-3 py-3 text-xs" onClick={()=>setActive(t.id)}>{t.name}</button>{t.id!=='home' && t.kind!=='directory' && <button title={'Open '+t.name+' in new browser tab'} aria-label={'Open '+t.name+' in new browser tab'} onClick={()=>openNewWindow(t.href)} className="pr-2 text-xs text-[#777] hover:text-primary">↗</button>}</div>)}
      </nav>
      <div className="flex flex-wrap gap-2 border-b border-[#e9e5df] bg-white p-2 md:hidden">
        <button onClick={()=>open('Marketplace','/marketplace','module')} className="border border-[#e1dad3] px-2 py-1 text-[10px]">Marketplace</button>
        <button onClick={()=>open('Tasks','/tasks','module')} className="border border-[#e1dad3] px-2 py-1 text-[10px]">Tasks</button>
        {moduleLinks.map(m=><button key={m.href} onClick={()=>openNative(m.name,m.href,'module')} className="border border-[#e1dad3] px-2 py-1 text-[10px]">{m.name}</button>)}
      </div>
      <div style={{display:active==='home'?'block':'none'}}>
        {aiAllowed?<main className="mx-auto flex max-w-[1000px] flex-col px-6 py-16 lg:px-12 lg:py-24">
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
        </main>: <main className="mx-auto flex max-w-[1000px] flex-col px-6 py-16 lg:px-12 lg:py-24"><div className="text-[11px] font-medium uppercase tracking-[.16em] text-primary">LG Loan Toolbox</div><h1 className="mt-5 text-[34px] font-medium tracking-tight md:text-[43px]">Welcome{welcomeName?", "+welcomeName:""}.</h1><p className="mt-3 max-w-[570px] text-[13px] leading-6 text-muted-foreground">Your apps, tasks and tools are ready when you are.</p></main>}
      </div>
      {tabs.filter(t => t.id !== 'home').map(tab => <div key={tab.id} style={{display:active===tab.id?'block':'none'}} className="min-w-0">
        {tab.href === '/marketplace' ? <MarketplaceWorkspace onLibraryChange={tools=>{const activeIds=new Set(tools.filter(t=>t.inLibrary).map(t=>t.tool_url));setInstalledTools(tools.filter(t=>t.inLibrary));setTabs(old=>old.filter(t=>t.id==='home'||t.href==='/marketplace'||t.href==='/tasks'||t.href==='/toolbox-ai'||!installedTools.some(inst=>inst.tool_url===t.href)||activeIds.has(t.href)));if(installedTools.some(t=>t.tool_url===active&&!activeIds.has(active)))setActive('/marketplace')}} onOpenNative={openNative} /> : tab.href === '/toolbox-ai' ? <AIWorkspace embedded initialRequest={initialChatRequest}/> : tab.href === '/tasks' ? <TasksModule /> : tab.kind === 'directory' ? <main className="mx-auto max-w-4xl px-6 py-10">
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
        </main> : isInlineNativeModule(tab.href) ? <InlineNativeModule path={tab.href} /> : (tab.href === '/loan-pilot' || tab.href === '/post-close') ? <main className="mx-auto max-w-3xl px-7 py-20"><h1>{tab.name}</h1><p className="mt-4 text-sm text-muted-foreground">This native module is not yet connected to the Toolbox. The workspace is ready for it when the module is available.</p></main> : tab.href.startsWith('/') || /^https?:\/\//.test(tab.href) ? <main className="flex min-h-[75vh] flex-col"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2ded8] bg-[#faf9f7] px-5 py-3"><span className="text-xs text-muted-foreground">{tab.kind==='tool'?'Native tool':'Native app'}</span><button onClick={()=>openNewWindow(tab.href)} className="text-xs text-primary">Open in new browser tab ↗</button></div><iframe title={tab.name} src={tab.href} referrerPolicy="strict-origin-when-cross-origin" className="min-h-[75vh] w-full flex-1 border-0" /></main> : null}
      </div>)}

    </div>
  </div>
}
