'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import {TeamModuleContext,useTeamModule} from '@/components/team-module-context'
import {sharedModulePaths} from '@/lib/team/catalog'
import type {TeamContext} from '@/lib/team/identity'
import { WorkspaceNavigationContext } from '@/components/workspace-module-nav-context'

const Activity = dynamic(() => import('@/components/originator-engine/activity'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Originator Engine…</p> })
const Progress = dynamic(() => import('@/components/originator-engine/progress'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading progress…</p> })
const Goals = dynamic(() => import('@/components/originator-engine/goals'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading goals…</p> })
const TimeBlocks = dynamic(() => import('@/components/originator-engine/time-blocks'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading time blocks…</p> })
const PostClose = dynamic(() => import('@/components/post-close-process'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Post Close Manager…</p> })
const Pipeline = dynamic(() => import('@/components/pipeline-manager'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Pipeline Manager…</p> })
const Realtors = dynamic(() => import('@/components/realtor-partner-engine/client'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Realtor Prospector…</p> })

export function isInlineNativeModule(path: string) {
  return path === '/originator-engine' || path.startsWith('/originator-engine/') || path === '/realtor-partner-engine' || path === '/loan-pilot' || path === '/post-close-process'
}

/** Mounts already-built native modules in the shared workspace, rather than rendering
 * their original route wrappers (which would duplicate the global header). */
function ModuleBody({ path }: { path: string }) {
  const team=useTeamModule()
  const [originatorPath, setOriginatorPath] = useState(path.startsWith('/originator-engine') ? path : '/originator-engine')
  if (path === '/post-close-process') return <div className="min-w-0 bg-[#faf9f7]"><PostClose /></div>
  if (path === '/loan-pilot') return <div className="min-w-0 bg-[#faf9f7]"><Pipeline initialWorkspaceId={team?.workspaceId} /></div>
  if (path === '/realtor-partner-engine') return <div className="min-w-0 bg-[#f5f7fa]"><Realtors /></div>
  const view = originatorPath === '/originator-engine/time-blocks' ? <TimeBlocks /> : originatorPath === '/originator-engine/progress' ? <Progress /> : originatorPath === '/originator-engine/goals' ? <Goals /> : <Activity />
  if (path.startsWith('/originator-engine')) {
    return <WorkspaceNavigationContext.Provider value={{ path: originatorPath, openPath: setOriginatorPath }}>
      <div className="min-w-0 bg-[#f5f7fa]">{view}</div>
    </WorkspaceNavigationContext.Provider>
  }
  return null
}

/** Staff choose a workspace for each installed module. Refresh access without keeping
 * old team data mounted once the membership or permission is removed. */
export default function InlineNativeModule({path,isLoanOfficer=true}:{path:string;isLoanOfficer?:boolean}){
 const [teams,setTeams]=useState<TeamContext[]|null>(null)
 const [selected,setSelected]=useState('')
 const key=sharedModulePaths[path]??(path.startsWith('/originator-engine/')?'originator':'')
 useEffect(()=>{
  if(isLoanOfficer)return
  let alive=true,inFlight=false
  async function refresh(){
   if(inFlight)return
   inFlight=true
   try{
    const r=await fetch('/api/team/module-context',{cache:'no-store'})
    if(!r.ok)throw Error()
    const d=await r.json()
    if(alive)setTeams(Array.isArray(d.teams)?d.teams:[])
   }catch{if(alive)setTeams([])}finally{inFlight=false}
  }
  void refresh()
  const timer=window.setInterval(refresh,20000)
  window.addEventListener('focus',refresh)
  return()=>{alive=false;window.clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[isLoanOfficer])
 if(isLoanOfficer)return <ModuleBody path={path}/>
 if(!teams)return <p className="p-7 text-sm">Checking team permissions…</p>
 const allowed=teams.filter(t=>t.moduleKeys.includes(key))
 const current=allowed.find(t=>t.id===selected)??allowed[0]
 if(!current)return <p role="alert" className="p-7 text-sm">This application is no longer authorized by your Loan Officer. Contact them to request access.</p>
 return <>
  <div className="flex flex-wrap items-center gap-3 border-b bg-white px-5 py-3 text-sm">
   <label htmlFor={'team-'+key} className="font-semibold">Working for</label>
   <select id={'team-'+key} value={current.id} onChange={e=>setSelected(e.target.value)} className="rounded border px-3 py-2">{allowed.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select>
   {current.role==='viewer'&&<span className="text-xs text-muted-foreground">Read-only access</span>}
  </div>
  <TeamModuleContext.Provider value={{workspaceId:current.id,role:current.role}}>
   <ModuleBody key={current.id+':'+current.role} path={path}/>
  </TeamModuleContext.Provider>
 </>
}
