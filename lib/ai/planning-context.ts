// Date and time-block interpretation shared by the business snapshot.
export function dateAt(date:string,offset:number){
 const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)
}
export function planningDate(question:string,today:string){
 const q=question.toLowerCase()
 const explicit=q.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1]
 if(explicit){const d=new Date(explicit+'T12:00:00Z');if(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===explicit&&explicit>=today&&explicit<=dateAt(today,30))return explicit}
 if(/\bday after tomorrow\b/.test(q))return dateAt(today,2)
 if(/\btomorrow\b/.test(q))return dateAt(today,1)
 if(/\btoday\b/.test(q))return today
 const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday']
 const match=q.match(/\b(?:(next|this|on)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)
 if(match){const current=new Date(today+'T12:00:00Z').getUTCDay();let offset=(weekdays.indexOf(match[2])-current+7)%7;if(match[1]==='next'&&offset===0)offset=7;return dateAt(today,offset)}
 return today
}
export function scheduleForDay(settings:any,date:string){
 const day=(new Date(date+'T12:00:00Z').getUTCDay()+6)%7
 const prefix=['mon','tue','wed','thu','fri'][day]
 const schedule=settings?.timeBlocks
 const hours=schedule?.overrides?.[day]??schedule?.standard??null
 const theme=prefix&&typeof settings?.[prefix+'Theme']==='string'?settings[prefix+'Theme']:''
 const morning=prefix&&typeof settings?.[prefix+'Am']==='string'?settings[prefix+'Am']:''
 const afternoon=prefix&&typeof settings?.[prefix+'Pm']==='string'?settings[prefix+'Pm']:''
 const result={date,weekday:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][day],theme,morning,afternoon,hours,sundayPlanning:day===6?schedule?.sundayPlanning??null:null,blocks:null as null|{start:string;end:string;kind:string;minutes:number}[],workMinutes:null as number|null}
 if(!hours)return result
 const min=(v:unknown)=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):NaN
 const fmt=(v:number)=>v===1440?'24:00':String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0')
 const blocks:{start:string;end:string;kind:string;minutes:number}[]=[]
 const add=(a:number,b:number,kind:string)=>{if(b>a)blocks.push({start:fmt(a),end:fmt(b),kind,minutes:b-a})}
 if(hours.off){const p=result.sundayPlanning,a=min(p?.start),b=min(p?.end);if(p?.enabled&&a<b){add(0,a,'Blue / personal');add(a,b,'Red / weekly planning');add(b,1440,'Blue / personal');result.workMinutes=b-a}else{add(0,1440,'Blue / day off');result.workMinutes=0}result.blocks=blocks;return result}
 const a=min(hours.start),b=min(hours.end),g=min(hours.green),l=min(hours.lunchStart),r=min(hours.lunchEnd),mode=hours.mode??'both',lunch=hours.includeLunch!==false
 if(!(a<b)||!['both','red','green'].includes(mode)||(mode==='both'&&!(a<g&&g<b))||(lunch&&!(a<=l&&l<r&&r<=b)))return result
 const points=[...new Set([0,a,b,1440,...(mode==='both'?[g]:[]),...(lunch?[l,r]:[])])].sort((x,y)=>x-y)
 for(let i=0;i<points.length-1;i++){const x=points[i];add(x,points[i+1],x<a||x>=b?'Blue / personal':lunch&&x>=l&&x<r?'Lunch':mode==='red'||mode==='both'&&x<g?'Red / existing business and operations':'Green / prospecting and growth')}
 result.blocks=blocks;result.workMinutes=b-a-(lunch?r-l:0);return result
}
