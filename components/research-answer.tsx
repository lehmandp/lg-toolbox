'use client'
import {useState} from 'react'
type Source={n:number;title:string;url:string}
export function parseResearch(text:string){
 const marker='\n\n[Research sources]\n',end='\n[/Research sources]'
 const i=text.lastIndexOf(marker)
 if(i<0||!text.endsWith(end))return null
 try{
 const sources:Source[]=text.slice(i+marker.length,-end.length).split('\n').map(line=>JSON.parse(line))
 if(!sources.length||!sources.every(s=>Number.isInteger(s.n)&&typeof s.title==='string'&&typeof s.url==='string'&&new URL(s.url).protocol==='https:'))return null
 return {answer:text.slice(0,i),sources}
 }catch{return null}
}
export default function ResearchAnswer({content,onApply}:{content:string;onApply?:(prompt:string)=>void}){
 const [saving,setSaving]=useState(false),[notice,setNotice]=useState('');const r=parseResearch(content);if(!r)return <>{content}</>
 const parts=r.answer.split(/(\[\d+\])/g)
 return <><div>{parts.map((p,i)=>{const m=p.match(/^\[(\d+)\]$/),s=m?r.sources.find(x=>x.n===Number(m[1])):null;return s?<a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline" title={s.title}>{p}</a>:<span key={i}>{p}</span>})}</div><div className="mt-4 border-t border-border pt-3"><p className="mb-2 text-xs font-semibold uppercase tracking-wide">Research sources</p>{r.sources.map(s=><a key={s.n} href={s.url} target="_blank" rel="noopener noreferrer" className="mb-2 block break-words text-xs text-primary underline">[{s.n}] {s.title} · {new URL(s.url).hostname} ↗</a>)}<p className="text-xs text-muted-foreground">Review original sources and applicability before relying on research for a loan decision.</p><button type="button" className="mt-3 text-xs font-semibold text-primary underline" disabled={saving} onClick={async()=>{const title=window.prompt("Title for saved research", "Research — "+r.answer.split("\n").slice(0,1).join("").slice(0,90));if(!title?.trim())return;setSaving(true);setNotice("");try{const saved=await fetch("/api/ai/knowledge",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"document",category:"Resources",title:title.trim().slice(0,120),content:"Saved research — historical reference, not current underwriting authority.\n\n"+r.answer+"\n\nOriginal sources:\n"+r.sources.map(s=>"["+s.n+"] "+s.title+" — "+s.url).join("\n")})});const d=await saved.json();if(!saved.ok)throw Error(d.error||"Unable to save");setNotice("Saved to Business Knowledge Library.")}catch(e){setNotice(e instanceof Error?e.message:"Unable to save")}finally{setSaving(false)}}}>Save research to Knowledge Library</button>{onApply&&<div className="mt-3 flex flex-wrap gap-3"><button type="button" className="text-xs text-primary underline" onClick={()=>onApply('Use this research to suggest one relevant Realtor Go-To Conversation for my business. Preserve source dates and URLs; distinguish facts from recommendations. Do not repeat the web search.')}>Apply to Realtor conversations</button><button type="button" className="text-xs text-primary underline" onClick={()=>onApply('Use this research to suggest a practical marketing strategy for my business. Preserve source dates and URLs; distinguish facts from recommendations. Do not repeat the web search.')}>Apply to marketing strategy</button></div>}{notice&&<p role="status" className="mt-2 text-xs">{notice}</p>}</div></>
}
