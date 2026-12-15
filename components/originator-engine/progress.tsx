'use client'
import {useModuleFetch} from '@/components/team-module-context'

import { useEffect, useMemo, useState } from 'react'
import OriginatorEngineNav from './nav'
import { DEFAULT_SETTINGS, type ActivityEntry, type EngineSettings, type WeeklyCloseout } from './storage'
import { aggregate, endOfWeek, inRange, money, startOfWeek } from './week'

const weeklyGoals=[
  ['Face-to-Face','face','weeklyFace'],['Break Bread','bread','weeklyBread'],['Great Calls','calls','weeklyCalls'],
  ['Events','events','weeklyEvents'],['Content','content','weeklyContent'],['Thank-You Cards','cards','weeklyCards'],
] as const

function pct(actual:number,goal:number){return goal>0?Math.min(100,Math.round(actual/goal*100)):0}
function isReportingDate(value:string,year:number){
  if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)||Number(value.slice(0,4))!==year)return false
  const d=new Date(value+'T00:00:00Z')
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value
}
function startMonth(d:Date){return new Date(d.getFullYear(),d.getMonth(),1)}
function endMonth(d:Date){return new Date(d.getFullYear(),d.getMonth()+1,0,23,59,59,999)}

export default function OriginatorEngineProgress(){
  const moduleFetch=useModuleFetch()
  const [settings,setSettings]=useState<EngineSettings>(DEFAULT_SETTINGS)
  const [activity,setActivity]=useState<ActivityEntry[]>([])
  const [opening,setOpening]=useState({...DEFAULT_SETTINGS.startingProduction})
  const [editingOpening,setEditingOpening]=useState(false)
  const [savingOpening,setSavingOpening]=useState(false)
  const [openingFeedback,setOpeningFeedback]=useState('')

  useEffect(()=>{
    let cancelled=false
    Promise.all([
      moduleFetch('/api/originator-engine/settings',{cache:'no-store'}),
      moduleFetch('/api/originator-engine/activity',{cache:'no-store'}),
    ]).then(async([s,a])=>{
      if(cancelled)return
      if(s.ok){const body=await s.json();const next={...DEFAULT_SETTINGS,...(body.settings??{}),dailyNotes:{...DEFAULT_SETTINGS.dailyNotes,...(body.settings?.dailyNotes??{})},weeklyCloseouts:{...DEFAULT_SETTINGS.weeklyCloseouts,...(body.settings?.weeklyCloseouts??{})},startingProduction:{...DEFAULT_SETTINGS.startingProduction,...(body.settings?.startingProduction??{})}};setSettings(next);setOpening(next.startingProduction)}
      if(a.ok){const body=await a.json();setActivity(body.activity??[])}
    }).catch(()=>{})
    return()=>{cancelled=true}
  },[])

  const now=useMemo(()=>new Date(),[])
  const revenuePerLoan=settings.compType==='flat'?Number(settings.compFlat):Number(settings.avgLoan)*(Number(settings.compBps)/10000)
  const transactionGoal=revenuePerLoan>0?Number(settings.annualIncome)/revenuePerLoan:0
  const volumeGoal=transactionGoal*Number(settings.avgLoan)
  const openingDate=settings.startingProduction?.asOf??''
  const validOpening=isReportingDate(openingDate,now.getFullYear())
  const starting=validOpening?settings.startingProduction:DEFAULT_SETTINGS.startingProduction
  const closeouts=Object.values(settings.weeklyCloseouts??{}) as WeeklyCloseout[]
  // Opening figures include all production through the supplied as-of date.
  // Exclude an entire weekly closeout if it starts on or before that date,
  // to prevent double-counting a partially overlapping week.
  const yearCloseouts=closeouts.filter(c=>new Date(c.weekEnd+'T12:00:00').getFullYear()===now.getFullYear()&&(!validOpening||c.weekStart>openingDate))
  const recorded=yearCloseouts.reduce((a,c)=>({transactions:a.transactions+Number(c.transactions||0),volume:a.volume+Number(c.volume||0),income:a.income+Number(c.income||0)}),{transactions:0,volume:0,income:0})
  const ytd={transactions:recorded.transactions+Number(starting.transactions||0),volume:recorded.volume+Number(starting.volume||0),income:recorded.income+Number(starting.income||0)}

  async function saveOpening(){
    setOpeningFeedback('')
    const x={...opening,transactions:Number(opening.transactions),volume:Number(opening.volume),income:Number(opening.income)}
    if(!isReportingDate(x.asOf,now.getFullYear())){
      setOpeningFeedback('Choose an as-of date between January 1 and December 31, '+now.getFullYear()+'.');return
    }
    if([x.transactions,x.volume,x.income].some(n=>!Number.isFinite(n)||n<0)||!Number.isInteger(x.transactions)){
      setOpeningFeedback('Enter nonnegative figures and a whole number of transactions.');return
    }
    setSavingOpening(true)
    try{
      const updated={...settings,startingProduction:x}
      const res=await moduleFetch('/api/originator-engine/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({settings:updated})})
      if(!res.ok)throw Error('Unable to save opening production.')
      setSettings(updated);setEditingOpening(false);setOpeningFeedback('Starting figures saved.')
    }catch(e){setOpeningFeedback(e instanceof Error?e.message:'Unable to save starting figures.')}
    finally{setSavingOpening(false)}
  }
  async function clearOpening(){
    setSavingOpening(true);setOpeningFeedback('')
    try{
      const updated={...settings,startingProduction:{...DEFAULT_SETTINGS.startingProduction}}
      const res=await moduleFetch('/api/originator-engine/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({settings:updated})})
      if(!res.ok)throw Error('Unable to clear starting figures.')
      setSettings(updated);setOpening({...DEFAULT_SETTINGS.startingProduction});setEditingOpening(false);setOpeningFeedback('Starting figures cleared.')
    }catch(e){setOpeningFeedback(e instanceof Error?e.message:'Unable to clear starting figures.')}
    finally{setSavingOpening(false)}
  }

  const monthRows=activity.filter(r=>inRange(r,startMonth(now),endMonth(now)))
  const monthTotals=aggregate(monthRows)
  const monthlyWeeks=Math.max(1,Math.ceil(now.getDate()/7))

  const recentMonths=useMemo(()=>Array.from({length:6},(_,i)=>{
    const d=new Date(now.getFullYear(),now.getMonth()-5+i,1)
    const label=d.toLocaleDateString('en-US',{month:'short'})
    const items=yearCloseouts.filter(c=>{const x=new Date(c.weekEnd+'T12:00:00');return x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth()})
    return {label,transactions:items.reduce((n,c)=>n+Number(c.transactions||0),0),volume:items.reduce((n,c)=>n+Number(c.volume||0),0),income:items.reduce((n,c)=>n+Number(c.income||0),0)}
  }),[yearCloseouts,now])

  const maxVolume=Math.max(1,...recentMonths.map(m=>m.volume))
  const maxIncome=Math.max(1,...recentMonths.map(m=>m.income))

  const finalizedWeeks=[...yearCloseouts].sort((a,b)=>a.weekStart.localeCompare(b.weekStart)).slice(-8).map(c=>{
    const start=new Date(c.weekStart+'T12:00:00'),end=endOfWeek(start)
    const rows=activity.filter(r=>inRange(r,start,end))
    const totals=aggregate(rows)
    const complete=weeklyGoals.every(([,key,goal])=>Number(settings[goal])<=0||totals[key]>=Number(settings[goal]))
    return {c,totals,complete}
  })

  return <main className="mx-auto max-w-[1180px] p-[22px] text-[#38312b]">
    <OriginatorEngineNav />
    <div className="mb-[18px]">
      <div className="text-xs font-extrabold uppercase tracking-[.14em] text-[#746b62]">Progress</div>
      <h1 className="mt-1 text-[30px]">Is the activity producing the business?</h1>
      <p className="mt-1 text-sm text-[#746b62]">Your dashboard combines Goals, activity, weekly production, and optional starting figures.</p>
    </div>

    <section className="mb-4 rounded-2xl border border-[#e3d8cd] bg-white p-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><Kicker>Business History</Kicker><h2 className="mt-1 text-xl font-bold">Starting Production</h2><p className="mt-1 max-w-[700px] text-xs leading-5 text-[#746b62]">Joining partway through the year? Enter your cumulative funded results through an as-of date. These figures are added to subsequent finalized weeks, not to your prospecting activity.</p></div>
        <button onClick={()=>{setEditingOpening(v=>!v);setOpeningFeedback('')}} className="rounded-[8px] border border-[#a26028] bg-white px-4 py-2 text-xs font-semibold text-[#a26028]">{editingOpening?'Cancel':'Edit Starting Figures'}</button>
      </div>
      {!editingOpening&&<p className="mt-3 text-xs text-[#746b62]">{validOpening?'Opening figures through '+new Date(openingDate+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})+': '+starting.transactions+' transactions · '+money(starting.volume)+' volume · '+money(starting.income)+' income':'No starting production entered. Your totals currently use finalized weekly production only.'}</p>}
      {editingOpening&&<div className="mt-5 border-t border-[#eae2da] pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label><span className="mb-1 block text-xs font-semibold text-[#51483f]">Include production through</span><input type="date" min={String(now.getFullYear())+'-01-01'} max={String(now.getFullYear())+'-12-31'} value={opening.asOf} onChange={e=>setOpening(v=>({...v,asOf:e.target.value}))} className="w-full rounded-[8px] border border-[#ded4ca] bg-white px-3 py-2 text-sm"/></label>
          {(['transactions','volume','income'] as const).map(key=><label key={key}><span className="mb-1 block text-xs font-semibold text-[#51483f]">{key==='transactions'?'Transactions Closed':key==='volume'?'Funded Volume':'Income Received'}</span><input type="number" min="0" step={key==='transactions'?'1':'0.01'} value={opening[key]} onChange={e=>setOpening(v=>({...v,[key]:Number(e.target.value)}))} className="w-full rounded-[8px] border border-[#ded4ca] bg-white px-3 py-2 text-sm"/></label>)}
        </div>
        <p className="mt-3 text-xs leading-5 text-[#746b62]">Choose the end of a completed week when possible. Weekly closeouts beginning on or before this date are excluded to avoid double-counting; later weeks continue adding to your totals.</p>
        <div className="mt-4 flex flex-wrap gap-3"><button disabled={savingOpening} onClick={()=>void saveOpening()} className="rounded-[8px] bg-[#a26028] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60">{savingOpening?'Saving…':'Save Starting Production'}</button>{validOpening&&<button disabled={savingOpening} onClick={()=>void clearOpening()} className="rounded-[8px] border border-[#d8cec3] bg-white px-4 py-2.5 text-xs text-[#746b62]">Clear Starting Figures</button>}</div>
      </div>}
      {openingFeedback&&<p role="status" className="mt-3 text-xs text-[#80532c]">{openingFeedback}</p>}
    </section>

    <div className="grid gap-4 lg:grid-cols-3">
      <GoalCard label="Transactions YTD" actual={ytd.transactions.toFixed(0)} goal={transactionGoal.toFixed(0)} percent={pct(ytd.transactions,transactionGoal)} />
      <GoalCard label="Funded Volume YTD" actual={money(ytd.volume)} goal={money(volumeGoal)} percent={pct(ytd.volume,volumeGoal)} />
      <GoalCard label="Income YTD" actual={money(ytd.income)} goal={money(Number(settings.annualIncome))} percent={pct(ytd.income,Number(settings.annualIncome))} />
    </div>

    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border border-[#e3d8cd] bg-white p-[18px]">
        <div className="flex items-start justify-between gap-4"><div><Kicker>Production Trend</Kicker><div className="text-xl font-extrabold">Monthly Production</div><p className="mt-1 text-xs text-[#746b62]">Volume and income from recorded weekly closeouts after any starting-production cutoff.</p></div><div className="text-[10px] text-[#746b62]">COPPER Volume · BROWN Income</div></div>
        <div className="mt-6 flex h-[220px] items-end gap-4 border-b border-[#e3d8cd] px-2">
          {recentMonths.map(m=><div key={m.label} className="flex h-full flex-1 items-end justify-center gap-1"><div className="w-[18px] rounded-t bg-[#a26028]" style={{height:(m.volume>0?Math.max(3,m.volume/maxVolume*100):0)+'%'}} title={money(m.volume)}/><div className="w-[18px] rounded-t bg-[#80532c]" style={{height:(m.income>0?Math.max(3,m.income/maxIncome*100):0)+'%'}} title={money(m.income)}/></div>)}
        </div>
        <div className="mt-2 grid grid-cols-6 gap-4 text-center text-[10px] font-bold text-[#746b62]">{recentMonths.map(m=><span key={m.label}>{m.label}</span>)}</div>
      </section>

      <section className="rounded-2xl border border-[#e3d8cd] bg-white p-[18px]">
        <Kicker>Current Month</Kicker><div className="text-xl font-extrabold">Prospecting Progress</div><p className="mt-1 text-xs text-[#746b62]">Monthly pace based on your weekly activity standards.</p>
        <div className="mt-5 space-y-4">{weeklyGoals.map(([label,key,goal])=>{const target=Number(settings[goal])*monthlyWeeks;const p=pct(monthTotals[key],target);return <div key={key}><div className="mb-1 flex justify-between gap-3 text-xs"><strong>{label}</strong><strong>{monthTotals[key]} / {target}</strong></div><div className="h-2.5 overflow-hidden rounded-full bg-[#eee6dd]"><div className="h-full rounded-full bg-[#a26028]" style={{width:p+'%'}}/></div></div>})}</div>
      </section>
    </div>

    <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
      <section className="rounded-2xl border border-[#e3d8cd] bg-white p-[18px]">
        <Kicker>Business Development</Kicker><div className="text-xl font-extrabold">This Month</div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Mini label="New Realtors" value={monthTotals.newRealtors} goal={Number(settings.monthlyRealtors)}/>
          <Mini label="Offices / Teams" value={monthTotals.newOffices} goal={Number(settings.monthlyOffices)}/>
          <Mini label="VIPs" value={monthTotals.newVips} goal={Number(settings.monthlyVips)}/>
          <Mini label="Gifts" value={monthTotals.gifts} goal={Number(settings.monthlyGifts)}/>
        </div>
      </section>
      <section className="rounded-2xl border border-[#e3d8cd] bg-white p-[18px]">
        <Kicker>Results</Kicker><div className="text-xl font-extrabold">Leads & Deals</div>
        <div className="mt-4 grid grid-cols-2 gap-3"><Big label="Leads This Month" value={monthTotals.leads}/><Big label="Deals This Month" value={monthTotals.deals}/></div>
      </section>
    </div>

    <section className="mt-4 rounded-2xl border border-[#e3d8cd] bg-white p-[18px]">
      <Kicker>Greatness Weeks</Kicker><div className="text-xl font-extrabold">Consistency</div><p className="mt-1 text-xs text-[#746b62]">Finalized weeks that met every active weekly activity target.</p>
      {finalizedWeeks.length===0?<p className="mt-4 text-sm text-[#746b62]">Finalize your first week to start building the history.</p>:<div className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8">{finalizedWeeks.map(({c,complete})=><div key={c.weekStart} className={'rounded-[10px] border p-3 text-center '+(complete?'border-[#dbc4ab] bg-[#f6eee7]':'border-[#e3d8cd] bg-white')}><div className={'text-sm font-black '+(complete?'text-[#a26028]':'text-[#38312b]')}>{complete?'✓':'—'}</div><div className="mt-1 text-[9px] text-[#746b62]">{new Date(c.weekStart+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}</div></div>)}</div>}
    </section>
  </main>
}

function GoalCard({label,actual,goal,percent}:{label:string,actual:string,goal:string,percent:number}){return <section className="relative overflow-hidden rounded-2xl border border-[#e3d8cd] bg-white p-[18px]"><div className="absolute inset-y-0 left-0 w-1 bg-[#a26028]"/><Kicker>{label}</Kicker><div className="mt-2 flex items-end justify-between gap-4"><div><div className="text-[29px] font-black">{actual}</div><div className="mt-1 text-[11px] text-[#746b62]">Goal: {goal}</div></div><div className="text-xl font-black text-[#a26028]">{percent}%</div></div><div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#eee6dd]"><div className="h-full rounded-full bg-[#a26028]" style={{width:percent+'%'}}/></div></section>}
function Mini({label,value,goal}:{label:string,value:number,goal:number}){return <div className="rounded-xl bg-[#faf9f7] p-3"><div className="text-[10px] font-extrabold uppercase tracking-[.06em] text-[#746b62]">{label}</div><div className="mt-1 text-xl font-extrabold">{value} / {goal}</div></div>}
function Big({label,value}:{label:string,value:number}){return <div className="rounded-xl bg-[#faf9f7] p-4"><div className="text-[10px] font-extrabold uppercase tracking-[.06em] text-[#746b62]">{label}</div><div className="mt-1 text-3xl font-black">{value}</div></div>}
function Kicker({children}:{children:React.ReactNode}){return <div className="text-[10px] font-extrabold uppercase tracking-[.08em] text-[#746b62]">{children}</div>}
