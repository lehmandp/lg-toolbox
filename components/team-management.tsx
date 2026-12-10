'use client'
import { useCallback, useEffect, useState } from 'react'
type Workspace={id:string;name:string;owner_user_id:string}
type Membership={id:string;workspace_id:string;user_id:string;role:string;module_keys:string[];display_name?:string}
type Invitation={id:string;workspace_id:string;invitee_email?:string;invitee_name?:string;role:string;module_keys:string[];status?:string}
type TeamState={isLoanOfficer:boolean;owned:Workspace[];myMemberships:Membership[];memberWorkspaces:Workspace[];teamMembers:Membership[];invitations:Invitation[];incoming:Invitation[]}
const available=[['pipeline','Pipeline Manager'],['post-close','Post-Close Process'],['realtor-partner','Realtor Partner Engine'],['originator','Originator Engine']] as const
function TeamMemberEditor({member,workspaceId,busy,act}:{member:Membership;workspaceId:string;busy:boolean;act:(action:string,fields?:Record<string,unknown>)=>Promise<void>}){
 const [editing,setEditing]=useState(false)
 const [role,setRole]=useState(member.role)
 const [modules,setModules]=useState<string[]>(member.module_keys)
 return <div className="py-4">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><p className="text-sm font-semibold">{member.display_name||'Team Member'}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{member.role} · {member.module_keys.join(', ')||'No assigned apps'}</p></div>
   <div className="flex gap-4"><button className="text-xs text-[#a26028] underline" disabled={busy} onClick={()=>setEditing(v=>!v)}>{editing?'Cancel':'Edit access'}</button><button className="text-xs text-[#9a4f34]" disabled={busy} onClick={()=>{if(window.confirm('Remove this member from this team?'))void act('remove_member',{workspaceId,membershipId:member.id})}}>Remove</button></div>
  </div>
  {editing&&<div className="mt-4 space-y-4 rounded border border-[#e8ded2] bg-[#faf7f3] p-4">
   <label className="block text-xs font-semibold">Staff role<select value={role} onChange={e=>setRole(e.target.value)} className="mt-2 block w-full border border-[#ddd5cc] bg-white px-3 py-2 text-sm"><option value="assistant">LO Assistant</option><option value="processor">Processor</option><option value="viewer">Read-only</option></select></label>
   <div><p className="mb-2 text-xs font-semibold">Authorized modules</p><div className="grid gap-2 sm:grid-cols-2">{available.map(([key,label])=><label key={key} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={modules.includes(key)} onChange={e=>setModules(p=>e.target.checked?[...p,key]:p.filter(k=>k!==key))}/>{label}</label>)}</div></div>
   <button disabled={busy} onClick={async()=>{await act('change_access',{workspaceId,membershipId:member.id,role,modules});setEditing(false)}} className="bg-[#a26028] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">Save permissions</button>
  </div>}
 </div>
}

export default function TeamManagement({embedded=false}:{embedded?:boolean}={}){
 const [data,setData]=useState<TeamState|null>(null)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState(false)
 const [name,setName]=useState('')
 const [email,setEmail]=useState('')
 const [memberName,setMemberName]=useState('')
 const [role,setRole]=useState('processor')
 const [permissions,setPermissions]=useState<string[]>(['pipeline'])
 const [activeWorkspace,setActiveWorkspace]=useState('')
 const reload=useCallback(async()=>{
  try{
   const response=await fetch('/api/team',{cache:'no-store'})
   const body=await response.json()
   if(!response.ok)throw new Error(body.error??'Team access unavailable.')
   setData(body)
   setActiveWorkspace(current=>current||body.owned?.[0]?.id||body.memberWorkspaces?.[0]?.id||'')
  }catch(e){setError(e instanceof Error?e.message:'Could not load Team Management.')}
 },[])
 useEffect(()=>{void reload()},[reload])
 async function act(action:string,fields:Record<string,unknown>={}){
  setBusy(true);setError('');setNotice('')
  try{
   const response=await fetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})})
   const body=await response.json()
   if(!response.ok)throw new Error(body.error??'Could not save changes.')
   if(body.notice)setNotice(body.notice)
   if(action==='invite'){setEmail('');setMemberName('')}
   await reload()
  }catch(e){setError(e instanceof Error?e.message:'Could not save changes.')}
  finally{setBusy(false)}
 }
 const owned=data?.owned??[]
 const myTeams=data?.memberWorkspaces??[]
 const selected=owned.find(w=>w.id===activeWorkspace)
 const incoming=data?.incoming??[]
 return <section className={embedded?'text-[#252525]':'mx-auto max-w-[1050px] px-6 py-10 text-[#252525]'}>
  <div className="mb-8"><div className="mb-2 text-[11px] uppercase tracking-[.16em] text-[#a26028]">Workspace administration</div><h2 className="text-2xl font-semibold">Team Management</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Invite Assistants and Processors by email. They use one login across every LO team that invites them; you decide their access to your modules.</p></div>
  {error&&<div role="alert" className="mb-5 border border-[#e1b2a4] bg-[#fff5f2] p-4 text-sm text-[#8b3020]">{error}</div>}
  {notice&&<div role="status" className="mb-5 border border-[#ded1c0] bg-[#f8f3ed] p-4 text-sm">{notice}</div>}
  {!data&&<p className="text-sm text-muted-foreground">Team Management will become available when the secure team database is activated. No existing data has been changed.</p>}
  {data&&<div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
   <div className="space-y-7">
    {data.isLoanOfficer&&owned.length===0&&<form onSubmit={e=>{e.preventDefault();void act('create_workspace',{name})}} className="border border-[#e2ded8] bg-white p-6">
      <h2 className="text-lg font-semibold">Create your team workspace</h2><p className="mt-2 text-sm text-muted-foreground">Use your company or team name. A loan officer owns one workspace and can invite multiple members.</p>
      <div className="mt-5 flex gap-3"><input aria-label="Team name" value={name} onChange={e=>setName(e.target.value)} placeholder="Team name" className="min-w-0 flex-1 border border-[#ddd5cc] px-3 py-2 text-sm"/><button type="submit" disabled={busy||name.trim().length<2} className="bg-[#a26028] px-4 py-2 text-sm text-white disabled:opacity-40">Create</button></div>
     </form>}
    {owned.length>0&&<div className="border border-[#e2ded8] bg-white p-6">
      <h2 className="text-lg font-semibold">Manage team access</h2>
      <p className="mt-2 text-xs text-muted-foreground">New staff receive a streamlined workspace when they create an account using the invited email. Invitations are saved here; automated invitation emails are not yet connected.</p>
      <div className="mt-6 space-y-4">
       <label className="block text-xs font-semibold">Workspace<select aria-label="Select owned team" className="mt-2 block w-full border border-[#ddd5cc] bg-white px-3 py-2 text-sm" value={activeWorkspace} onChange={e=>setActiveWorkspace(e.target.value)}>{owned.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
       {selected&&<form onSubmit={e=>{e.preventDefault();void act('invite',{workspaceId:selected.id,name:memberName,email,role,modules:permissions})}} className="space-y-4 border-t border-[#eee9e3] pt-5">
        <label className="block text-xs font-semibold">Team member name<input type="text" required maxLength={120} value={memberName} onChange={e=>setMemberName(e.target.value)} className="mt-2 block w-full border border-[#ddd5cc] px-3 py-2 text-sm" placeholder="Sofia Lehman"/></label>
        <label className="block text-xs font-semibold">Invite by email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 block w-full border border-[#ddd5cc] px-3 py-2 text-sm" placeholder="processor@example.com"/></label>
        <label className="block text-xs font-semibold">Team role<select value={role} onChange={e=>setRole(e.target.value)} className="mt-2 block w-full border border-[#ddd5cc] bg-white px-3 py-2 text-sm"><option value="processor">Processor</option><option value="assistant">Assistant</option><option value="viewer">Read-only</option></select></label>
        <div><p className="mb-3 text-xs font-semibold">Module access</p><div className="grid gap-2 sm:grid-cols-2">{available.map(([key,label])=><label key={key} className="flex items-center gap-2 text-xs"><input type="checkbox" className="accent-[#a26028]" checked={permissions.includes(key)} onChange={e=>setPermissions(p=>e.target.checked?[...p,key]:p.filter(x=>x!==key))}/>{label}</label>)}</div></div>
        <p className="text-[11px] text-muted-foreground">Toolbox AI and Loan Officer administration are never included. Only Pipeline Manager is team-enabled today; additional modules will activate as their workspace permissions are completed.</p>
        <button type="submit" disabled={busy||!email.trim()||memberName.trim().length<2} className="bg-[#a26028] px-5 py-2.5 text-sm text-white disabled:opacity-40">Save invitation</button>
       </form>}
      </div>
     </div>}
    {selected&&<div className="border border-[#e2ded8] bg-white p-6"><h2 className="text-lg font-semibold">Members & pending invitations</h2>
      <div className="mt-5 divide-y divide-[#ebe6df]">
       {(data.teamMembers??[]).filter(m=>m.workspace_id===selected.id).map(m=><TeamMemberEditor key={m.id} member={m} workspaceId={selected.id} busy={busy} act={act}/>)}
       {(data.invitations??[]).filter(i=>i.workspace_id===selected.id).map(i=><div key={i.id} className="flex items-start justify-between gap-3 py-4"><div><p className="text-sm font-semibold">{i.invitee_name||i.invitee_email}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{i.invitee_email}</p><p className="mt-1 text-xs text-muted-foreground">Pending · {i.role} · {i.module_keys.join(', ')}</p></div><button disabled={busy} onClick={()=>void act('revoke_invite',{workspaceId:selected.id,invitationId:i.id})} className="text-xs text-[#9a4f34]">Revoke</button></div>)}
      </div>
      {(data.teamMembers??[]).filter(m=>m.workspace_id===selected.id).length===0&&(data.invitations??[]).filter(i=>i.workspace_id===selected.id).length===0&&<p className="py-5 text-sm text-muted-foreground">No members or invitations yet.</p>}
     </div>}
   </div>
   <aside className="space-y-5">
    <div className="border border-[#e2ded8] bg-white p-5"><h2 className="text-base font-semibold">My Teams</h2><p className="mb-4 mt-2 text-xs text-muted-foreground">One account can participate in multiple workspaces.</p>
     {[...owned,...myTeams].map(w=><button key={w.id} onClick={()=>setActiveWorkspace(w.id)} className={'block w-full border-b border-[#eee9e3] px-2 py-3 text-left text-sm '+(activeWorkspace===w.id?'font-semibold text-[#a26028]':'text-[#4f4b47]')}>{w.name}{owned.some(x=>x.id===w.id)&&<span className="ml-2 text-[10px] text-muted-foreground">Owner</span>}</button>)}
     {!owned.length&&!myTeams.length&&<p className="text-xs text-muted-foreground">No teams assigned.</p>}
    </div>
    {incoming.length>0&&<div className="border border-[#e2ded8] bg-white p-5"><h2 className="text-base font-semibold">Invitations for you</h2><div className="mt-4 space-y-4">{incoming.map(i=><div key={i.id} className="text-sm"><p className="text-xs text-muted-foreground">{i.role} · {i.module_keys.join(', ')}</p><button disabled={busy} onClick={()=>void act('accept',{invitationId:i.id})} className="mt-2 bg-[#a26028] px-3 py-2 text-xs text-white">Accept invitation</button></div>)}</div></div>}
    <div className="border border-[#e2ded8] bg-[#f4eee8] p-5"><h3 className="text-sm font-semibold">Access boundaries</h3><p className="mt-2 text-xs leading-6">A team membership does not provide a full Loan Officer subscription. Each loan belongs to one workspace. Access checks will be enforced at both the application and database layers.</p></div>
   </aside>
  </div>}
 </section>
}
