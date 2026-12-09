'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

type Tab = { id: string; name: string; href: string }
type ChatMessage = { role: 'user' | 'assistant'; content: string }
type SimpleTask = { id: number; title: string; done: boolean }
const fixedModules = [
  { name: 'Originator Engine', href: '/originator-engine' },
  { name: 'Realtor Partner Engine', href: '/realtor-partner-engine' },
  { name: 'Pipeline Manager', href: '/loan-pilot' },
  { name: 'Post-Close Process', href: '/post-close' },
]

export default function ToolboxWorkspacePreview() {
  const [active, setActive] = useState('home')
  const [tabs, setTabs] = useState<Tab[]>([{ id: 'home', name: 'Home', href: '/workspace' }])
  const [taskView, setTaskView] = useState<'today' | 'projects'>('today')
  const [tasks, setTasks] = useState<SimpleTask[]>([])
  const [nextTask, setNextTask] = useState('')
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [chatId, setChatId] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [includeData, setIncludeData] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/ai/settings').then(r => r.json()).then(s => setConnected(s.connected === true)).catch(() => setConnected(false))
    try {
      const saved = window.localStorage.getItem('lg-workspace-preview-tasks')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setTasks(parsed.filter(t => typeof t.title === 'string' && typeof t.id === 'number' && typeof t.done === 'boolean').slice(0, 100))
      }
    } catch { /* Prototype storage is optional. */ }
  }, [])
  useEffect(() => { try { window.localStorage.setItem('lg-workspace-preview-tasks', JSON.stringify(tasks)) } catch { /* Optional. */ } }, [tasks])
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [messages, busy])

  const open = (name: string, href: string) => {
    setTabs(old => old.some(t => t.id === href) ? old : [...old, { id: href, name, href }])
    setActive(href)
  }
  const close = (id: string) => {
    setTabs(old => old.filter(t => t.id !== id))
    if (active === id) setActive('home')
  }
  const addTask = () => {
    const title = nextTask.trim()
    if (!title) return
    setTasks(old => [...old, { id: Date.now(), title, done: false }])
    setNextTask('')
  }
  async function send(text?: string) {
    const content = (text ?? prompt).trim()
    if (!content || busy) return
    if (!connected) { setError('Connect your existing Toolbox AI key in Settings first.'); return }
    setBusy(true); setError('')
    try {
      let id = chatId
      if (!id) {
        const res = await fetch('/api/ai/conversations', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ mode: 'Auto' }) })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Could not create conversation')
        id = data.chat.id
        setChatId(id)
      }
      const next: ChatMessage[] = [...messages, { role: 'user', content }]
      setMessages(next); setPrompt('')
      const result = await fetch('/api/ai/chat', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ mode: 'Auto', messages: next.slice(-16), conversationId: id, useModuleData: includeData, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }) })
      const data = await result.json()
      if (!result.ok) throw new Error(data.error || 'Toolbox AI request failed')
      setMessages([...next, { role: 'assistant', content: data.reply }])
    } catch(e) { setError(e instanceof Error ? e.message : 'Something went wrong') }
    finally { setBusy(false) }
  }
  const activeTab = tabs.find(t => t.id === active)
  return <div className="flex min-h-[calc(100vh-73px)] bg-[#faf9f7] text-foreground">
    <aside className="hidden w-[232px] shrink-0 flex-col border-r border-[#e2ded8] bg-[#f2eee9] px-4 py-7 md:flex">
      <div className="px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">Workspace</div>
      <button onClick={() => setActive('home')} className={'mt-3 w-full px-3 py-2.5 text-left text-[13px] '+(active==='home'?'bg-white font-semibold text-primary':'text-[#4f4b47] hover:bg-white/70')}>Home</button>
      <div className="mt-9 px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">Native modules</div>
      <div className="mt-3 space-y-1">{fixedModules.map(m => <button key={m.href} onClick={() => open(m.name,m.href)} className={'w-full px-3 py-2.5 text-left text-[12px] '+(active===m.href?'bg-white font-semibold text-primary':'text-[#4f4b47] hover:bg-white/70')}>{m.name}</button>)}</div>
      <div className="mt-9 px-3 text-[10px] font-medium uppercase tracking-[.16em] text-[#8d8177]">Quick access</div>
      <Link href="/library" className="mt-3 px-3 py-2 text-[12px] text-[#4f4b47] hover:text-primary">My saved tools ↗</Link>
      <Link href="/marketplace" className="px-3 py-2 text-[12px] text-[#4f4b47] hover:text-primary">Marketplace ↗</Link>
      <div className="mt-auto border-t border-[#ddd6ce] pt-4"><Link href="/settings" className="px-3 text-[12px] text-[#4f4b47]">Settings</Link></div>
    </aside>
    <div className="min-w-0 flex-1">
      <nav aria-label="Workspace tabs" className="flex min-h-12 items-center gap-1 overflow-x-auto border-b border-[#e2ded8] bg-white px-3 md:px-6">
        {tabs.map(t => <div key={t.id} className={'flex shrink-0 items-center border-b-2 '+(active===t.id?'border-primary text-foreground':'border-transparent text-[#777]')}><button className="px-3 py-3 text-xs" onClick={()=>setActive(t.id)}>{t.name}</button>{t.id!=='home'&&<button aria-label={'Close '+t.name} onClick={()=>close(t.id)} className="pr-2 text-sm text-[#999] hover:text-primary">×</button>}</div>)}
      </nav>
      <div className="flex flex-wrap gap-2 border-b border-[#e9e5df] bg-white p-2 md:hidden">
        {fixedModules.map(m=><button key={m.href} onClick={()=>open(m.name,m.href)} className="border border-[#e1dad3] px-2 py-1 text-[10px]">{m.name}</button>)}
      </div>
      {active==='home' ? <main className="mx-auto grid max-w-[1180px] gap-10 px-5 py-9 lg:grid-cols-[minmax(0,1fr)_286px] lg:px-9 lg:py-14">
        <section className="flex min-h-[540px] flex-col">
          <div className="text-[11px] font-medium uppercase tracking-[.16em] text-primary">Toolbox AI</div>
          <h1 className="mt-5 text-[34px] font-medium tracking-[-1.2px] md:text-[43px]">What are we working on today?</h1>
          <p className="mt-3 max-w-[570px] text-[13px] leading-6 text-muted-foreground">Your Chief of Staff for planning, prospecting, production, and everything in between.</p>
          {messages.length===0?<div className="mt-11 flex flex-wrap gap-2"><button onClick={()=>void send('Help me build a balanced, realistic gameplan for today based on my theme day, pipeline priorities, prospecting goals, and the work I need to accomplish. Distinguish actual connected data from anything you cannot yet see.')} className="border border-[#d8cec3] bg-white px-4 py-3 text-xs text-[#65452e] hover:border-primary">Plan my day ↗</button><button onClick={()=>setPrompt('Help me prepare for today’s Realtor conversations.')} className="border border-[#e6e0da] bg-white px-4 py-3 text-xs hover:border-primary">Realtor conversations</button><button onClick={()=>setPrompt('Help me review the most important production priorities today.')} className="border border-[#e6e0da] bg-white px-4 py-3 text-xs hover:border-primary">Production priorities</button></div>:<div className="mt-8 max-h-[57vh] flex-1 space-y-6 overflow-y-auto pr-3">{messages.map((m,i)=><div key={i} className={'whitespace-pre-wrap text-[13px] leading-7 '+(m.role==='user'?'ml-auto max-w-[85%] bg-[#eee9e4] p-4':'max-w-[95%]')}>{m.content}</div>)}{busy&&<p className="text-xs text-muted-foreground">Thinking…</p>}<div ref={bottom}/></div>}
          {error&&<p role="alert" className="mt-4 text-xs text-red-700">{error}</p>}
          <form onSubmit={e=>{e.preventDefault();void send()}} className="mt-auto pt-9">
            <div className="border border-[#d5cfc7] bg-white p-3 shadow-[0_4px_24px_rgba(30,30,30,.035)]">
              <textarea aria-label="Message Toolbox AI" rows={3} placeholder="Ask Toolbox AI anything…" className="w-full resize-none border-0 bg-transparent px-2 py-2 text-[13px] outline-none" value={prompt} onChange={e=>setPrompt(e.target.value)}/>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#efebe7] pt-3"><label className="flex items-center gap-2 text-[11px] text-[#6b6660]"><input type="checkbox" checked={includeData} onChange={e=>setIncludeData(e.target.checked)}/> Use connected module data</label><button type="submit" disabled={busy||!prompt.trim()} className="bg-primary px-5 py-2 text-xs text-white disabled:opacity-50">Send ↑</button></div>
            </div>
            {!connected&&<p className="mt-3 text-xs text-primary"><Link className="underline" href="/toolbox-ai/connect">Connect Toolbox AI</Link> to begin.</p>}
          </form>
        </section>
        <aside className="border-t border-[#e4ded7] pt-7 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-1">
          <div className="flex items-center justify-between"><h2 className="text-base font-semibold">My tasks</h2><button onClick={()=>setTasks(old=>old.filter(t=>!t.done))} className="text-[11px] text-primary">Clear done</button></div>
          <div className="mt-6 flex border-b border-[#dfd9d2]"><button onClick={()=>setTaskView('today')} className={'mr-5 pb-3 text-xs '+(taskView==='today'?'border-b-2 border-primary font-semibold':'text-muted-foreground')}>Today</button><button onClick={()=>setTaskView('projects')} className={'pb-3 text-xs '+(taskView==='projects'?'border-b-2 border-primary font-semibold':'text-muted-foreground')}>Projects</button></div>
          {taskView==='today'? <><div className="mt-4 space-y-1">{tasks.length===0&&<p className="py-6 text-xs leading-6 text-muted-foreground">Your list is clear. Add something you want to accomplish today.</p>}{tasks.map(t=><label key={t.id} className="flex items-start gap-3 border-b border-[#ece8e3] py-3 text-xs"><input type="checkbox" checked={t.done} onChange={e=>setTasks(old=>old.map(x=>x.id===t.id?{...x,done:e.target.checked}:x))} className="mt-0.5 accent-[#a26028]"/><span className={t.done?'flex-1 text-[#aaa] line-through':'flex-1'}>{t.title}</span><button onClick={e=>{e.preventDefault();setTasks(old=>old.filter(x=>x.id!==t.id))}} className="text-[#999]">×</button></label>)}</div><form onSubmit={e=>{e.preventDefault();addTask()}} className="mt-4 flex border-b border-[#d6cfc6]"><input value={nextTask} onChange={e=>setNextTask(e.target.value)} placeholder="Add a to-do…" className="min-w-0 flex-1 bg-transparent py-3 text-xs outline-none"/><button className="text-xl text-primary" type="submit">+</button></form><p className="mt-4 text-[10px] leading-5 text-[#999]">Preview tasks are stored in this browser only. AI cannot edit them yet.</p></>:<div className="mt-5"><p className="text-xs leading-6 text-muted-foreground">Project tracking will use your impact (1–10) + implementation speed (1–10) priority score, with separate Business and Personal projects.</p><p className="mt-4 text-[11px] text-primary">Project editing and AI task actions are planned for the next phase.</p></div>}
        </aside>
      </main> : <main className="mx-auto max-w-3xl px-7 py-20"><div className="text-[11px] uppercase tracking-[.15em] text-primary">Native module</div><h1 className="mt-4">{activeTab?.name}</h1><p className="mt-5 text-sm leading-7 text-muted-foreground">This is a workspace-shell preview. The existing module remains unchanged. Full in-place module rendering will follow once the navigation design is approved.</p><Link href={activeTab?.href ?? '/library'} className="btn-primary mt-8">Open existing module ↗</Link></main>}
    </div>
  </div>
}
