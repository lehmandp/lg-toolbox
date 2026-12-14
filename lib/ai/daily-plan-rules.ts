export type PlanItem={id:string;title:string;source:string;done:boolean}
export type BusinessSnapshot={
 calendar:{date:string;weekday:string;weekStarting:string;timeZone:string};asOf:string;
 originator:null|{configured:boolean;theme:string;morning:string;afternoon:string;hours:null|{start:string;end:string;off?:boolean};sundayPlanning?:{enabled:boolean;start:string;end:string}|null;goals:{metric:string;label:string;actual:number;goal:number}[];limited:boolean};
 realtor:null|{dueProspects:number;dueAccounts:number;meetings:number;followups:number};
 pipeline:null|{active:number;deadlines:{kind:string;date:string;loanId:string}[];pendingCloseouts:number;limited:boolean;scope:string};
 annualReview:null|{unread:number};tasks:null|{id:number;title:string}[];projects:null|{id:number;title:string;category:string;impact:number;speed:number}[];
}
export function suggestedPlan(s:BusinessSnapshot):PlanItem[]{
 const result:PlanItem[]=[]
 const add=(id:string,title:string,source:string)=>{result.push({id,title,source,done:false})}
 const p=s.pipeline,r=s.realtor,o=s.originator
 const today=s.calendar.date
 const off=o?.hours?.off===true
 if(p?.deadlines.some(d=>d.date<=today))add('urgent-pipeline','Review overdue or due-today pipeline deadlines','Pipeline Manager')
 if(r?.meetings)add('meetings','Review and attend '+r.meetings+' scheduled Realtor meeting(s)','Realtor Prospector')
 if(off){if(o?.sundayPlanning?.enabled&&s.calendar.weekday==='Sunday')add('week-planning','Plan the upcoming week','Originator Engine');return result}
 if(o?.configured&&o.theme)add('theme','Review today’s theme: '+o.theme.slice(0,240),'Originator Engine')
 if(p?.active&&s.calendar.weekday==='Tuesday')add('pipeline-updates','Prepare pipeline meeting and '+p.active+' active-loan updates','Pipeline Manager')
 if(r?.dueProspects)add('prospects','Work through '+r.dueProspects+' due prospect call(s)','Realtor Prospector')
 if(r?.dueAccounts)add('accounts','Work through '+r.dueAccounts+' due account call(s)','Realtor Prospector')
 if(r?.followups)add('conversion','Review '+r.followups+' post-meeting follow-up checklist(s)','Realtor Prospector')
 if(p?.deadlines.some(d=>d.date>today))add('upcoming-pipeline','Review pipeline deadlines in the next seven days','Pipeline Manager')
 if(p?.pendingCloseouts)add('closeouts','Review '+p.pendingCloseouts+' pending funded-loan closeout(s)','Post Close Manager')
 if(s.annualReview?.unread)add('annual','Review '+s.annualReview.unread+' unread Annual Homeownership Review(s)','Post Close Manager')
 const calls=o?.configured&&!o.limited?o.goals.find(g=>g.metric==='calls'):null
 if(calls&&calls.actual<calls.goal)add('activity','Review weekly call gap ('+(calls.goal-calls.actual)+' remaining); count Realtor outreach only once','Originator Engine')
 for(const t of (s.tasks??[]).slice(0,3))add('task-'+t.id,t.title,'Tasks & Projects')
 const project=s.projects?.find(p=>p.category==='Business')
 if(project)add('project-'+project.id,'Advance: '+project.title,'Tasks & Projects')
 add('review','Review actual activity and unfinished priorities before ending the day','Originator Engine')
 return result.slice(0,40)
}
