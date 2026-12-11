'use client'
import {useEffect,useRef,useState} from 'react'
import {isolatedDocument,usesProfessionalBranding} from '@/lib/html-tool-document'
const brandingFields=['full_name','company','phone','email','website','nmls','company_nmls','license_state','license_number','business_address','tagline','disclosure','branding_default'] as const
async function embeddedImage(value:unknown,signal:AbortSignal):Promise<string>{
 if(typeof value!=='string'||!value)return ''
 if(/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value)&&value.length<4000000)return value
 try{
  const u=new URL(value,window.location.origin)
  if(u.protocol!=='https:'&&!(u.protocol==='http:'&&u.origin===window.location.origin))return ''
  const response=await fetch(u.href,{credentials:'omit',referrerPolicy:'no-referrer',signal})
  if(!response.ok)return ''
  const blob=await response.blob()
  if(blob.size>3000000||!/^image\/(png|jpeg|webp|gif)$/i.test(blob.type))return ''
  return await new Promise<string>(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(typeof reader.result==='string'?reader.result:'');reader.onerror=()=>resolve('');reader.readAsDataURL(blob)})
 }catch{return ''}
}
export function IsolatedHtmlFrame({html,title}:{html:string;title:string}){
 const holder=useRef<HTMLDivElement>(null)
 const frame=useRef<HTMLIFrameElement>(null)
 const [height,setHeight]=useState(700)
 useEffect(()=>{
  function receive(event:MessageEvent){
   if(event.source!==frame.current?.contentWindow||event.origin!=='null')return
   const d=event.data
   if(d?.type!=='lg-html-tool-height'||typeof d.height!=='number'||!Number.isFinite(d.height)||d.height<=0)return
   setHeight(Math.max(120,Math.min(50000,Math.ceil(d.height)+2)))
  }
  window.addEventListener('message',receive)
  return()=>window.removeEventListener('message',receive)
 },[])
 const [expanded,setExpanded]=useState(false)
 const [branding,setBranding]=useState<Record<string,string>|null>(null)
 const [brandNotice,setBrandNotice]=useState('')
 const branded=usesProfessionalBranding(html)
 useEffect(()=>{
  if(!branded)return
  const controller=new AbortController()
  setBranding(null);setBrandNotice('')
  const timer=window.setTimeout(()=>controller.abort(),12000)
  async function load(){
   try{
    const response=await fetch('/api/profile',{cache:'no-store',signal:controller.signal})
    if(!response.ok)throw Error('Profile unavailable')
    const d=await response.json(),p=d.profile||{}
    const safe:Record<string,string>={}
    for(const key of brandingFields){if(typeof p[key]==='string')safe[key]=p[key].slice(0,2000)}
    const mode=safe.branding_default||'logo'
    const [logo,headshot]=await Promise.all([mode==='logo'||mode==='both'?embeddedImage(p.logo_url,controller.signal):Promise.resolve(''),mode==='headshot'||mode==='both'?embeddedImage(p.headshot_url,controller.signal):Promise.resolve('')])
    if(logo)safe.logo_data=logo
    if(headshot)safe.headshot_data=headshot
    if(!controller.signal.aborted&&((p.logo_url&&(mode==='logo'||mode==='both')&&!logo)||(p.headshot_url&&(mode==='headshot'||mode==='both')&&!headshot)))setBrandNotice('Some branding images could not load. Check Professional Settings before printing.')
    if(!controller.signal.aborted)setBranding(safe)
   }catch{if(!controller.signal.aborted){setBranding({});setBrandNotice('Professional Settings unavailable. Printout will not include your branding.')}}
  }
  void load()
  return()=>{window.clearTimeout(timer);controller.abort()}
 },[branded])
 useEffect(()=>{if(!branded||branding!==null)return;const timer=window.setTimeout(()=>{setBranding({});setBrandNotice('Branding timed out. Check Professional Settings before printing.')},13000);return()=>window.clearTimeout(timer)},[branded,branding])
 return <div ref={holder} className={expanded?'fixed inset-0 z-[100] overflow-y-auto bg-white':'min-w-0 bg-white border border-[#e2dcd4]'}><div className="flex items-center justify-between gap-3 border-b bg-[#faf9f7] px-4 py-3"><span className="text-xs font-medium">{title}</span><button type="button" onClick={()=>setExpanded(x=>!x)} className="border border-[#d8cec4] bg-white px-3 py-2 text-xs text-[#a26028]">{expanded?'Exit full screen':'Full screen ↗'}</button></div>{brandNotice&&branded&&<p role="status" className="border-b px-4 py-2 text-xs text-[#a26028]">{brandNotice}</p>}{branded&&branding===null?<p className="p-6 text-xs">Loading Professional Settings…</p>:<iframe ref={frame} title={title} srcDoc={isolatedDocument(html,branded?branding||{}:undefined)} sandbox="allow-scripts allow-modals allow-downloads" referrerPolicy="no-referrer" style={{height:height+'px'}} className="block w-full border-0"/>}</div>
}
export default function HtmlToolViewer({id}:{id:string}){
 const [tool,setTool]=useState<{name:string;html:string}|null>(null),[error,setError]=useState('')
 useEffect(()=>{let alive=true;setTool(null);setError('');fetch('/api/html-tools/'+encodeURIComponent(id),{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Tool unavailable');if(alive)setTool(d)}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false}},[id])
 return error?<p className="p-8 text-sm text-[#a26028]">{error}</p>:tool?<IsolatedHtmlFrame html={tool.html} title={tool.name}/>:<p className="p-8 text-sm">Loading tool…</p>
}
