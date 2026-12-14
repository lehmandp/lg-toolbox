'use client'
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
export default function ResearchAnswer({content}:{content:string}){
 const r=parseResearch(content);if(!r)return <>{content}</>
 const parts=r.answer.split(/(\[\d+\])/g)
 return <><div>{parts.map((p,i)=>{const m=p.match(/^\[(\d+)\]$/),s=m?r.sources.find(x=>x.n===Number(m[1])):null;return s?<a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline" title={s.title}>{p}</a>:<span key={i}>{p}</span>})}</div><div className="mt-4 border-t border-border pt-3"><p className="mb-2 text-xs font-semibold uppercase tracking-wide">Research sources</p>{r.sources.map(s=><a key={s.n} href={s.url} target="_blank" rel="noopener noreferrer" className="mb-2 block break-words text-xs text-primary underline">[{s.n}] {s.title} · {new URL(s.url).hostname} ↗</a>)}<p className="text-xs text-muted-foreground">Review original sources and applicability before relying on research for a loan decision.</p></div></>
}
