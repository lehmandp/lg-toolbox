'use client'

import Link from 'next/link'
import {usePathname,useRouter} from 'next/navigation'
import {useEffect,useRef,useState} from 'react'
import type {User} from '@supabase/supabase-js'
import Logo from '@/components/logo'
import {createClient} from '@/lib/supabase/client'

type HeaderProps={isAdmin?:boolean;staff?:boolean;minimal?:boolean}
type ProfilePreview={full_name?:string;headshot_url?:string}

export default function Header({isAdmin=false,staff=false,minimal=false}:HeaderProps){
 const pathname=usePathname()
 const router=useRouter()
 const [user,setUser]=useState<User|null>(null)
 const [ready,setReady]=useState(false)
 const [profile,setProfile]=useState<ProfilePreview|null>(null)
 const [menuOpen,setMenuOpen]=useState(false)
 const menuRef=useRef<HTMLDivElement>(null)

 useEffect(()=>{
  let active=true
  const supabase=createClient()
  void supabase.auth.getUser().then(({data})=>{if(active){setUser(data.user);setReady(true)}})
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   if(active){setUser(session?.user??null);setReady(true)}
  })
  return ()=>{active=false;subscription.unsubscribe()}
 },[])

 useEffect(()=>{
  if(!user){setProfile(null);return}
  let active=true
  const load=()=>{
   void fetch('/api/profile',{cache:'no-store'}).then(r=>r.ok?r.json():null)
    .then(data=>{if(active)setProfile(data?.profile??null)})
    .catch(()=>{if(active)setProfile(null)})
  }
  load()
  window.addEventListener('toolbox-profile-updated',load)
  return ()=>{active=false;window.removeEventListener('toolbox-profile-updated',load)}
 },[user?.id,pathname])

 useEffect(()=>{
  setMenuOpen(false)
 },[pathname])

 useEffect(()=>{
  if(!menuOpen)return
  function closeOutside(event:PointerEvent){
   if(menuRef.current&&!menuRef.current.contains(event.target as Node))setMenuOpen(false)
  }
  function escape(event:KeyboardEvent){if(event.key==='Escape')setMenuOpen(false)}
  document.addEventListener('pointerdown',closeOutside)
  document.addEventListener('keydown',escape)
  return ()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',escape)}
 },[menuOpen])

 async function handleSignOut(){
  setMenuOpen(false)
  await createClient().auth.signOut()
  setProfile(null)
  router.push('/')
  router.refresh()
 }

 const fullName=profile?.full_name?.trim()||
  (typeof user?.user_metadata?.full_name==='string'?user.user_metadata.full_name.trim():'')||
  user?.email?.split('@')[0]||'My Account'
 const photo=profile?.headshot_url
 const safePhoto=typeof photo==='string'&&/^https:\/\//.test(photo)?photo:''
 const navItems=[
  ...(user?staff?[{label:'My Toolbox',href:'/workspace'},{label:'Marketplace',href:'/marketplace'},{label:'Settings',href:'/settings'}]:
   [{label:'My Toolbox',href:'/workspace'},{label:'Marketplace',href:'/marketplace'},{label:'Toolbox AI',href:'/toolbox-ai'},{label:'Settings',href:'/settings'}]:[]),
  ...(isAdmin?[{label:'Admin',href:'/admin'}]:[])
 ]
 const itemClass='flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-[13px] text-[#514c46] transition-colors hover:bg-[#f4eee8] hover:text-[#a26028]'
 const menuLink=(href:string,label:string,icon:React.ReactNode)=><Link href={href} onClick={()=>setMenuOpen(false)} className={itemClass}>{icon}<span>{label}</span></Link>
 const ico=(name:'settings'|'users'|'shield'|'logout')=>{
  const paths={
   settings:<><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l-1.9 1.9a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-.99 1.57H9.03a1.7 1.7 0 0 0-.99-1.57 1.7 1.7 0 0 0-1.88.34l-1.9-1.9A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.57-.99V9.99A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l1.9-1.9a1.7 1.7 0 0 0 1.88.34A1.7 1.7 0 0 0 9.03 4h5.94a1.7 1.7 0 0 0 .99 1.57 1.7 1.7 0 0 0 1.88-.34l1.9 1.9A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.57.99v4.02A1.7 1.7 0 0 0 19.4 15Z"/></>,
   users:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></>,
   shield:<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M9 12l2 2 4-4"/></>,
   logout:<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></>
  }
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
 }

 return <header className="relative z-[70] border-b border-border bg-white">
  <div className="mx-auto flex min-h-[72px] max-w-[1400px] items-center justify-between gap-5 px-5 py-3 md:px-8">
   <Link href={user?'/workspace':'/'} aria-label="LG Loan Toolbox home" className="shrink-0"><Logo/></Link>
   <div className="flex items-center gap-5">
    {!minimal&&ready&&user&&<nav aria-label="Site navigation" className="hidden items-center gap-5 lg:flex">
     {navItems.map(item=><Link key={item.href} href={item.href} aria-current={pathname===item.href?'page':undefined}
      className={'border-b-2 px-0 py-1 text-[13px] font-medium transition-colors '+(pathname===item.href?'border-primary text-primary':'border-transparent text-muted-foreground hover:text-primary')}>{item.label}</Link>)}
    </nav>}
    {ready&&user&&<div className="relative" ref={menuRef}>
     <button type="button" aria-label="Open account menu" aria-expanded={menuOpen} aria-haspopup="menu"
      onClick={()=>setMenuOpen(v=>!v)} className="flex items-center gap-2 rounded p-1.5 text-left hover:bg-[#f7f3ef] focus-visible:outline-2 focus-visible:outline-[#a26028]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#e5ded7] bg-[#eeeae5]">
       {safePhoto?<img src={safePhoto} alt="" className="h-full w-full object-cover" onError={e=>{e.currentTarget.style.display='none';e.currentTarget.parentElement?.querySelector('svg')?.classList.remove('hidden')}}/>:null}
       <svg aria-hidden="true" className={safePhoto?'hidden':'block'} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#81766c" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
      </span>
      <span className="hidden max-w-[180px] min-w-0 leading-tight sm:block">
       <span className="block truncate text-xs font-semibold text-[#38312b]">{fullName}</span>
       <span className="block text-[10px] text-muted-foreground">{staff?'Support Staff':'Loan Officer'}</span>
      </span>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#797168" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
     </button>
     {menuOpen&&<div role="menu" aria-label="Account" className="absolute right-0 top-[calc(100%+10px)] z-50 w-[265px] rounded border border-[#e5ded7] bg-white p-2 shadow-[0_16px_45px_rgba(36,25,15,.13)]">
      <div className="border-b border-[#eee8e1] px-3 pb-3 pt-2">
       <p className="truncate text-sm font-semibold">{fullName}</p><p className="mt-1 truncate text-[11px] text-muted-foreground">{user.email}</p>
      </div>
      <div className="py-2" role="none">
       {!minimal&&menuLink('/workspace',staff?'My Workspace':'My Toolbox',ico('users'))}
       {menuLink('/settings',staff?'Account Settings':'Professional Settings',ico('settings'))}
       {staff?menuLink('/teams','My Teams',ico('users')):menuLink('/settings#team-management','Team Management',ico('users'))}
      </div>
      {isAdmin&&<div className="border-t border-[#eee8e1] py-2">{menuLink('/admin','Admin Dashboard',ico('shield'))}</div>}
      <div className="border-t border-[#eee8e1] pt-2">
       <button type="button" onClick={()=>void handleSignOut()} className={itemClass}>{ico('logout')}<span>Sign Out</span></button>
      </div>
     </div>}
    </div>}
    {ready&&!user&&<div className="flex items-center gap-4"><Link href="/login" className="text-sm hover:text-primary">Sign in</Link><Link href="/signup" className="btn-primary">Get started</Link></div>}
   </div>
  </div>
 </header>
}
