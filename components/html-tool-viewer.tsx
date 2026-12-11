'use client'
import {useEffect,useRef,useState} from 'react'
import {isolatedDocument} from '@/lib/html-tool-document'
export function IsolatedHtmlFrame({html,title}:{html:string;title:string}){
 const holder=useRef<HTMLDivElement>(null)
 const [expanded,setExpanded]=useState(false)
 return <div ref={holder} className={expanded?'fixed inset-0 z-[100] flex flex-col bg-white':'flex min-h-[75vh] flex-col bg-white border border-[#e2dcd4]'}><div className="flex items-center justify-between gap-3 border-b bg-[#faf9f7] px-4 py-3"><span className="text-xs font-medium">{title}</span><button type="button" onClick={()=>setExpanded(x=>!x)} className="border border-[#d8cec4] bg-white px-3 py-2 text-xs text-[#a26028]">{expanded?'Exit full screen':'Full screen ↗'}</button></div><iframe title={title} srcDoc={isolatedDocument(html)} sandbox="allow-scripts allow-modals allow-downloads" referrerPolicy="no-referrer" className="min-h-[75vh] w-full flex-1 border-0"/></div>
}
export default function HtmlToolViewer({id}:{id:string}){
 const [tool,setTool]=useState<{name:string;html:string}|null>(null),[error,setError]=useState('')
 useEffect(()=>{let alive=true;setTool(null);setError('');fetch('/api/html-tools/'+encodeURIComponent(id),{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Tool unavailable');if(alive)setTool(d)}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false}},[id])
 return error?<p className="p-8 text-sm text-[#a26028]">{error}</p>:tool?<IsolatedHtmlFrame html={tool.html} title={tool.name}/>:<p className="p-8 text-sm">Loading tool…</p>
}
