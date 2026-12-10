'use client'

import {useEffect,useState} from 'react'
import Link from 'next/link'
import PipelineManager from '@/components/pipeline-manager'
import type {TeamContext} from '@/lib/team/identity'

const supported=[{key:'pipeline',name:'Pipeline Manager',description:'Processing files, loan milestones, activity and reports.'}]
const storageKey='lg-toolbox-selected-team'

/** One login; all workspaces come from server-authorized membership rows. */
export default function StaffWorkspace({teams}:{teams:TeamContext[]}){
 const [selectedId,setSelectedId]=useState(teams[0]?.id??'')
 const [ready,setReady]=useState(false)
 useEffect(()=>{
  try {const saved=window.localStorage.getItem(storageKey);if(saved&&teams.some(t=>t.id===saved))setSelectedId(saved)}catch{}
  setReady(true)
 },[teams])
 const select=(id:string)=>{
  if(!teams.some(t=>t.id===id))return
  setSelectedId(id)
  try{window.localStorage.setItem(storageKey,id)}catch{}
 }
 const current=teams.find(t=>t.id===selectedId)??teams[0]
 if(!teams.length)return <main className="mx-auto max-w-3xl px-6 py-16">
  <div className="text-xs uppercase tracking-[.16em] text-[#a26028]">Support Staff</div>
  <h1 className="mt-3 text-3xl font-semibold">Your Toolbox is ready</h1>
  <p className="mt-4 text-sm leading-7 text-[#726960]">Your account is active, but you have no assigned teams yet. Ask your Loan Officer to add your email in Settings → Team Management. Your assigned applications will appear here automatically after the invitation is accepted.</p>
  <Link className="mt-6 inline-block text-sm text-[#a26028] underline" href="/settings">Account settings</Link>
 </main>
 const enabled=supported.filter(m=>current.moduleKeys.includes(m.key))
 return <main className="mx-auto w-full max-w-[1320px] px-5 py-8 lg:px-9">
  <div className="mb-7 flex flex-wrap items-end justify-between gap-5 border-b border-[#e4ded7] pb-6">
   <div><p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#a26028]">LG Loan Toolbox · Support Staff</p><h1 className="mt-2 text-3xl font-semibold">My Workspace</h1><p className="mt-2 text-sm text-[#746b62]">Your assigned applications and teams, all under one login.</p></div>
   <label className="block min-w-[270px] text-xs font-semibold text-[#615447]">Working for
    <select aria-label="Select loan officer team" value={current.id} onChange={e=>select(e.target.value)} className="mt-2 block w-full rounded border border-[#d8cec4] bg-white px-3 py-3 text-sm text-[#292622]">
     {teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
   </label>
  </div>
  <div className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded border border-[#e5ded5] bg-white px-5 py-4">
   <div><p className="font-semibold">{current.name}</p><p className="mt-1 text-xs capitalize text-[#786c62]">{current.role==='assistant'?'LO Assistant':current.role} · {enabled.length} available {enabled.length===1?'application':'applications'}</p></div>
   <p className="text-xs text-[#786c62]">{teams.length>1?'Select a team above to change workspaces.':'Your LO controls your module access.'}</p>
  </div>
  {!enabled.length?<div className="rounded border border-[#e4ded7] bg-white p-7 text-sm text-[#70675f]">No active applications have been assigned to this team yet.</div>:
  <div className="space-y-5">{enabled.map(m=><section key={current.id+':'+m.key} className="overflow-hidden rounded border border-[#e5ded5] bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5ded5] px-5 py-4">
     <div><h2 className="text-lg font-semibold">{m.name}</h2><p className="mt-1 text-xs text-[#736a60]">{m.description}</p></div><span className="text-xs font-medium text-[#a26028]">Assigned by Loan Officer</span>
    </div>
    {ready&&m.key==='pipeline'&&<PipelineManager key={current.id} initialWorkspaceId={current.id}/>}
  </section>)}</div>}
  {current.moduleKeys.some(k=>k!=='pipeline')&&<p className="mt-6 text-xs text-[#8a5c38]">Other assigned modules will appear here as their shared-team data permissions are enabled. Pipeline Manager is available now.</p>}
 </main>
}
