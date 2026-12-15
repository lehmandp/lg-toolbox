'use client'
import {useModuleFetch} from '@/components/team-module-context'
import {useEffect,useState} from 'react'
import OriginatorEngineNav from './nav'
import {DEFAULT_SETTINGS, type EngineSettings} from './storage'

type Hours={start:string;green:string;lunchStart:string;lunchEnd:string;end:string;off?:boolean;mode?:'both'|'red'|'green';includeLunch?:boolean}
type Schedule={standard:Hours;overrides:Record<number,Hours>;sundayPlanning:{enabled:boolean;start:string;end:string}}
type Kind='red'|'green'|'blue'|'lunch'
type Segment=[number,number,Kind,string]
const base:Hours={start:'08:30',green:'12:00',lunchStart:'12:00',lunchEnd:'13:00',end:'18:00',mode:'both',includeLunch:true}
const defaults=():Schedule=>({standard:{...base},overrides:{4:{...base,end:'16:00'},5:{...base,off:true},6:{...base,off:true}},sundayPlanning:{enabled:false,start:'18:00',end:'19:00'}})
const order=[6,0,1,2,3,4,5],names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const fields=[['start','Work begins'],['green','Green Time begins'],['lunchStart','Lunch begins'],['lunchEnd','Lunch ends'],['end','Work ends']] as const
const palette={red:['#f2d8d4','#8a4137','#be6255'],green:['#dcebdd','#396345','#62966b'],blue:['#dce8f3','#385e80','#648eaf'],lunch:['#eee9e2','#74675c','#b8a997']}
const labels={red:'Red Time',green:'Green Time',blue:'Blue Time',lunch:'Lunch'}
const mins=(v:string)=>/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):NaN
const fmt=(m:number)=>m===1440?'Midnight':(Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+' '+(m>=720?'PM':'AM')
function valid(d:Hours){
 if(d.off)return true
 const a=mins(d.start),f=mins(d.end),b=mins(d.green),c=mins(d.lunchStart),e=mins(d.lunchEnd)
 return a<f&&((d.mode??'both')!=='both'||(a<b&&b<f))&&(d.includeLunch===false||(a<=c&&c<e&&e<=f))
}
function segments(d:Hours,i:number,p:Schedule['sundayPlanning']):Segment[]{
 if(d.off){const a=mins(p.start),b=mins(p.end);return i===6&&p.enabled&&a<b?[[0,a,'blue','Blue Time'],[a,b,'red','Week Planning'],[b,1440,'blue','Blue Time']]:[[0,1440,'blue','Blue Time']]}
 if(!valid(d))return []
 const a=mins(d.start),f=mins(d.end),b=mins(d.green),c=mins(d.lunchStart),e=mins(d.lunchEnd)
 const mode=d.mode??'both',lunch=d.includeLunch!==false
 const points=[...new Set([0,a,f,1440,...(mode==='both'?[b]:[]),...(lunch?[c,e]:[])])].sort((x,y)=>x-y)
 const result:Segment[]=[]
 points.slice(0,-1).forEach((x,j)=>{const k:Kind=x<a||x>=f?'blue':lunch&&x>=c&&x<e?'lunch':mode==='red'||(mode==='both'&&x<b)?'red':'green';const last=result[result.length-1];if(last&&last[2]===k)last[1]=points[j+1];else result.push([x,points[j+1],k,labels[k]])})
 return result
}
const card='mb-4 rounded-[15px] border border-[#e3d8cd] bg-white p-5'
const muted='text-xs text-[#746b62]'
const btn='rounded-[9px] bg-[#a26028] px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-90 motion-safe:active:scale-95 disabled:opacity-50'
const secondary='rounded-[8px] border border-[#ded3c6] bg-white px-3 py-2 text-xs font-bold text-[#80532c] transition hover:bg-[#f6eee7] motion-safe:active:scale-95 disabled:opacity-50'
const input='w-full rounded-lg border border-[#ded4ca] bg-white px-2 py-2 text-sm'
export default function TimeBlocks(){
  const moduleFetch=useModuleFetch()
 const [s,setS]=useState<Schedule>(defaults)
 const [settings,setSettings]=useState<EngineSettings>(DEFAULT_SETTINGS)
 const [selected,setSelected]=useState(4)
 const [loading,setLoading]=useState(true)
 const [ready,setReady]=useState(false)
 const [busy,setBusy]=useState(false)
 const [feedback,setFeedback]=useState('')
 const [saved,setSaved]=useState(false)
 const [hasSavedSchedule,setHasSavedSchedule]=useState(false)
 useEffect(()=>{let cancel=false;moduleFetch('/api/originator-engine/settings',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const b=await r.json();if(cancel)return;const next={...DEFAULT_SETTINGS,...b.settings};setSettings(next);if(b.settings?.timeBlocks?.standard&&b.settings?.timeBlocks?.overrides){setS({...defaults(),...b.settings.timeBlocks});setHasSavedSchedule(true)}setReady(true)}).catch(()=>{if(!cancel)setFeedback('Could not load your schedule. Refresh and try again.')}).finally(()=>{if(!cancel)setLoading(false)});return()=>{cancel=true}},[])
 const day=(i:number)=>s.overrides[i]||s.standard
 const custom=s.overrides[selected]
 const themes=[settings.monTheme,settings.tueTheme,settings.wedTheme,settings.thuTheme,settings.friTheme,'','']
 const all=order.map(i=>segments(day(i),i,s.sundayPlanning))
 const working=all.flat().filter(x=>x[2]!=='blue')
 const lo=Math.min(360,...working.map(x=>Math.floor(x[0]/60)*60)),hi=Math.max(1320,...working.map(x=>Math.ceil(x[1]/60)*60))
 const ticks=Array.from({length:Math.floor((hi-lo)/120)+1},(_,i)=>lo+i*120)
 const totals={red:0,green:0,lunch:0};for(const [a,b,k] of all.flat())if(k!=='blue')totals[k]+=b-a
 function change(next:Schedule){setS(next);setFeedback('Unsaved changes');setSaved(false)}
 function override(v:Hours|undefined){const next={...s.overrides};if(v)next[selected]=v;else delete next[selected];change({...s,overrides:next})}
 async function save(){
 if(!ready||busy)return
 if(!valid(s.standard)||order.some(i=>!valid(day(i)))||(s.sundayPlanning.enabled&&day(6).off&&!(mins(s.sundayPlanning.start)<mins(s.sundayPlanning.end)))){setFeedback('Check your hours: work must start before it ends, the Red/Green transition must fit inside work hours when both are selected, and lunch must fit inside work hours when enabled.');return}
 setBusy(true);setSaved(false)
 try{const r=await moduleFetch('/api/originator-engine/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({section:'timeBlocks',settings:{timeBlocks:s}})});if(!r.ok)throw Error();const check=await moduleFetch('/api/originator-engine/settings',{cache:'no-store'});if(!check.ok||!(await check.json()).settings?.timeBlocks?.standard)throw Error();setHasSavedSchedule(true);setSaved(true);setFeedback('✓ Schedule saved.');setTimeout(()=>setSaved(false),1800)}catch{setFeedback('Schedule could not be saved. Your changes are still here.')}finally{setBusy(false)}
 }
 const saveLabel=busy?'Saving…':saved?'✓ Saved':'Save Schedule'
 return <main className="mx-auto max-w-[1100px] p-[22px] text-[#38312b]"><OriginatorEngineNav/>
 <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><div className="text-[10px] font-extrabold uppercase tracking-widest text-[#80532c]">Business Planning</div><h1 className="text-[30px] font-bold tracking-tight">Time Blocks</h1><p className={muted}>Design your ideal workweek. Give every part of your day a purpose.</p></div><button className={btn} disabled={!ready||busy} onClick={save}>{saveLabel}</button></div>
 {ready&&!hasSavedSchedule&&<p role="status" className="mb-4 border border-[#ded3c6] bg-white p-4 text-sm">These are example time blocks, not a saved schedule. Review the hours and select Save Schedule to make them available to Toolbox AI.</p>}
 <section className={card}><div className="mb-4 flex flex-wrap justify-between gap-3"><div><h2 className="text-xl font-bold">Your Weekly Structure</h2><p className={muted}>A recurring framework, not an appointment calendar.</p></div><button className={secondary} disabled={busy||loading} onClick={()=>{if(window.confirm('Restore the example schedule? Your saved schedule will not change until you save.'))change(defaults())}}>Restore Defaults</button></div>
 <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">{(['red','green','lunch','blue'] as Kind[]).map(k=><span key={k} className="flex items-center gap-2"><i className="h-[9px] w-[9px] rounded-sm" style={{background:palette[k][2]}}/>{({red:'Red · Operations',green:'Green · Growth',lunch:'Lunch',blue:'Blue · Personal'})[k]}</span>)}</div>
 <div className="overflow-x-auto"><div className="mt-4 grid min-w-[720px] gap-1" style={{gridTemplateColumns:'77px repeat(7,minmax(78px,1fr))'}}><div/>{order.map(i=><div key={i} className="pb-2 text-center text-xs font-extrabold">{names[i].slice(0,3)}<small className="block min-h-[15px] text-[10px] font-normal text-[#746b62]">{themes[i]}</small></div>)}<div className="relative h-[292px]">{ticks.map(m=><span key={m} className="absolute right-2 -translate-y-1/2 text-[10px] text-[#8a8178]" style={{top:(m-lo)/(hi-lo)*100+'%'}}>{fmt(m)}</span>)}</div>
 {all.map((list,i)=><div key={order[i]} className="relative h-[292px] overflow-hidden rounded-lg border border-[#eee7de] bg-[#faf9f7]">{!list.length&&<span className="p-2 text-xs text-red-700">Check hours</span>}{list.map(([a,b,k,label],j)=>{const x=Math.max(a,lo),y=Math.min(b,hi),h=(y-x)/(hi-lo)*100;if(y<=x)return null;return <div key={j} title={label+': '+fmt(a)+' – '+fmt(b)} className="absolute left-[3px] right-[3px] flex flex-col items-center justify-center overflow-hidden rounded-[5px] text-center text-[10px] font-bold leading-tight" style={{top:(x-lo)/(hi-lo)*100+'%',height:'calc('+h+'% - 2px)',background:palette[k][0],color:palette[k][1]}}>{h>5?label:''}{h>13&&<small className="mt-0.5 text-[9px] font-medium">{fmt(x).replace(':00','')} – {fmt(y).replace(':00','')}</small>}</div>})}</div>)}</div></div>
 <div className="mt-4 flex flex-wrap gap-5">{(['red','green','lunch'] as const).map(k=><div key={k} className={muted}><strong className="mr-1 text-lg text-[#38312b]">{(totals[k]/60).toLocaleString(undefined,{maximumFractionDigits:2})}h</strong>{k==='red'?'Operations':k==='green'?'Growth':'Lunch'} / week</div>)}</div></section>
 <section className={card}><h2 className="text-xl font-bold">Standard Workday</h2><p className={muted}>These hours apply to every working day unless you customize a specific day below.</p><fieldset disabled={busy||loading} className="mt-4"><HoursFields value={s.standard} onChange={v=>change({...s,standard:v})}/>
 <div className="mt-4 rounded-xl border border-[#e9ded1] bg-[#faf6f1] p-4"><strong>Customize individual days</strong><p className={muted}>Short Fridays, different lunch hours, or days off.</p><div className="mt-3 flex flex-wrap gap-2">{order.map(i=><button key={i} type="button" onClick={()=>setSelected(i)} className={secondary+' '+(selected===i?'!border-[#a26028] !bg-[#f6eee7]':'')}>{names[i].slice(0,3)}{s.overrides[i]?' ·':''}</button>)}</div>
 <div className="mt-4 border-t border-[#eee5dc] pt-4"><div className="mb-3 flex flex-wrap justify-between gap-2"><strong>{names[selected]}</strong><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!custom} onChange={e=>override(e.target.checked?{...s.standard}:undefined)}/>Customize this day</label></div>{custom?<><label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={!!custom.off} onChange={e=>override({...s.standard,...custom,off:e.target.checked})}/>Day off — Blue Time</label>{!custom.off&&<HoursFields value={custom} onChange={override}/>}</>:<p className={muted}>Uses the standard workday.</p>}</div>
 <div className="mt-4 border-t border-[#eee5dc] pt-4"><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={s.sundayPlanning.enabled} disabled={!day(6).off} onChange={e=>change({...s,sundayPlanning:{...s.sundayPlanning,enabled:e.target.checked}})}/>Sunday evening · Week planning</label><p className={muted}>Optional Red Time inside an otherwise Blue Sunday. Available when Sunday is set as a day off.</p>{s.sundayPlanning.enabled&&day(6).off&&<div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">{(['start','end'] as const).map(k=><label key={k} className="text-xs font-semibold">{k==='start'?'Planning begins':'Planning ends'}<input type="time" className={input} value={s.sundayPlanning[k]} onChange={e=>change({...s,sundayPlanning:{...s.sundayPlanning,[k]:e.target.value}})}/></label>)}</div>}</div></div></fieldset></section>
 <section className={card}><h2 className="text-xl font-bold">Planning with Toolbox AI</h2><p className={muted}>Your saved structure guides Toolbox AI when you ask it to plan your day.</p><p className="mt-3 text-xs leading-5 text-[#746b62]">Red Time is for existing business, Green Time for prospecting and sales, and Blue Time for personal commitments. Theme Days provide the focus; actual tasks and appointments belong in your daily plan. Ask Toolbox AI to plan today or tomorrow using your saved structure. Confirm any appointments outside Toolbox before relying on the proposed schedule.</p></section>
 <div className="flex flex-wrap items-center justify-between gap-3"><span role="status" className={muted}>{loading?'Loading your schedule…':feedback||(hasSavedSchedule?'Your schedule is saved to your Toolbox account.':'Example schedule — not yet saved.')}</span><button disabled={!ready||busy} className={btn} onClick={save}>{saveLabel}</button></div></main>
}
function HoursFields({value,onChange}:{value:Hours;onChange:(v:Hours)=>void}){
 const mode=value.mode??'both',lunch=value.includeLunch!==false
 return <div className="space-y-3"><div className="flex flex-wrap items-center gap-4"><label className="flex items-center gap-2 text-xs font-semibold">Work categories<select className={input} value={mode} onChange={e=>onChange({...value,mode:e.target.value as Hours['mode']})}><option value="both">Red + Green</option><option value="red">Red only</option><option value="green">Green only</option></select></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lunch} onChange={e=>onChange({...value,includeLunch:e.target.checked})}/>Include lunch break</label></div><div className="grid grid-cols-2 gap-3 md:grid-cols-5">{fields.filter(([k])=>(k!=='green'||mode==='both')&&(!['lunchStart','lunchEnd'].includes(k)||lunch)).map(([k,label])=><label key={k} className="text-xs font-semibold text-[#62574d]">{label}<input type="time" className={input+' mt-1'} value={value[k]} onChange={e=>onChange({...value,[k]:e.target.value})}/></label>)}</div>{!valid(value)&&<p className="text-xs text-red-700">Adjust the selected hours before saving.</p>}</div>
}
