import 'server-only'
import {createAdminClient} from '@/lib/supabase/server'
export const reportKinds=['realtor_prospects','realtor_service','realtor_all','pipeline_meeting','pipeline_updates'] as const
export type ReportKind=typeof reportKinds[number]
export const reportTool={type:'function',function:{name:'prepare_business_report',description:'Prepare a printable report from current saved business records: due Realtor prospect calls, due Realtor service calls, both Realtor lists, active pipeline meeting sheet, or active-loan update call list. These are current snapshots, not forecasts or historical reports. Pipeline scope is the owner’s own team only.',parameters:{type:'object',properties:{kind:{type:'string',enum:reportKinds}},required:['kind'],additionalProperties:false}}}
export function validReportKind(v:unknown):v is ReportKind{return typeof v==='string'&&(reportKinds as readonly string[]).includes(v)}
const titles:Record<ReportKind,string>={realtor_prospects:'Realtor prospect call sheet',realtor_service:'Realtor service call sheet',realtor_all:'Realtor outreach call sheets',pipeline_meeting:'Pipeline meeting sheet',pipeline_updates:'Pipeline update call list'}
type Section={title:string;columns:string[];rows:string[][];note?:string}
type Report={title:string;date:string;scope:string;sections:Section[];count:number}
const str=(v:unknown)=>typeof v==='string'?v:''
const cell=(v:unknown)=>v===null||v===undefined||v===''?'—':String(v)
const lines='□ Connected\n□ Left message\n□ Logged'
const tracker=(na:unknown,received:unknown,ordered:unknown)=>na?'N/A':received?'Received':ordered?'Requested':'Not started'
export async function readBusinessReport(uid:string,kind:ReportKind,date:string):Promise<Report>{
 const db=createAdminClient(),title=titles[kind]
 if(kind.startsWith('realtor_')){
  const {data,error}=await db.from('toolbox_realtor_prospector').select('store').eq('user_id',uid).maybeSingle()
  if(error||!data||!Array.isArray(data.store?.people))throw Error('Saved Realtor Prospector records unavailable. Open the app and confirm its records are saved.')
  const s=data.store
  const due=s.people.filter((p:any)=>typeof p.next==='string'&&p.next&&p.next<=date&&!['Meeting pending','Meeting scheduled','Post-meeting follow-up','Not pursuing'].includes(p.stage))
  const sections:Section[]=[]
  for(const service of [false,true]){
   if(kind==='realtor_prospects'&&service||kind==='realtor_service'&&!service)continue
   const list=due.filter((p:any)=>(p.stage==='Account')===service)
   sections.push({title:service?'Service calls':'Prospect calls',columns:['Realtor / company / phone','Call outcome','Notes / next action'],note:service?(s.topicDate===date&&str(s.topic)?'Go-To Conversation: '+str(s.topic):'No Go-To Conversation selected for this date.'): 'Objective: earn the meeting',rows:list.map((p:any)=>[[cell(p.name),str(p.company),str(p.phone)||'No phone on file',service?str(s.strategy?.levels?.[(p.level||3)-1]?.name):str(p.source),'Due: '+cell(p.next)].filter(Boolean).join('\n'),service?'□ Connected\n□ Detailed voicemail\n□ Logged':lines+'\n□ Meeting pending\n□ Meeting scheduled',''])})
  }
  return {title,date,scope:'Saved Realtor Prospector records · calls due on or before report date',sections,count:sections.reduce((sum,s)=>sum+s.rows.length,0)}
 }
 const {data:team,error:teamError}=await db.from('toolbox_team_workspaces').select('id,name').eq('owner_user_id',uid).maybeSingle()
 if(teamError||!team)throw Error('Your owned pipeline team is unavailable.')
 const {data,error,count}=await db.from('toolbox_pipeline_loans').select('id,borrower,loan_type,purpose,status,closing,contingency_removal,locked,lock_exp,processor,appraisal_na,appraisal_ordered,appraisal_received,title_na,title_ordered,title_received,insurance_na,hazard_insurance_ordered,hazard_insurance_complete,termite_na,termite_requested,termite_report_received,updated_at',{count:'exact'}).eq('workspace_id',team.id).neq('status','Funded').neq('status','Cancelled').order('closing',{ascending:true,nullsFirst:false}).limit(500)
 if(error)throw Error('Pipeline records unavailable.')
 if((count??0)>500)throw Error('More than 500 active loans; use Pipeline Manager to generate this report.')
 const loans=data??[]
 const meeting=kind==='pipeline_meeting'
 const sections:Section[]=[{title:meeting?'Active pipeline':'Active-loan update calls',columns:meeting?['Borrower / loan','Status / processor','Deadlines','File tracking','Meeting notes']:['Borrower / loan','Status / deadlines','Update checklist','Notes / next action'],rows:loans.map(l=>{
 const who=[cell(l.borrower),cell(l.loan_type)+' · '+cell(l.purpose)].join('\n')
 const status=cell(l.status)+'\nProcessor: '+cell(l.processor)
 const deadlines='Closing: '+cell(l.closing)+'\nContingency: '+cell(l.contingency_removal)+'\nLock: '+(l.locked?cell(l.lock_exp):'Floating')
 const tracking=['Appraisal: '+tracker(l.appraisal_na,l.appraisal_received,l.appraisal_ordered),'Title: '+tracker(l.title_na,l.title_received,l.title_ordered),'Insurance: '+tracker(l.insurance_na,l.hazard_insurance_complete,l.hazard_insurance_ordered),'Termite: '+tracker(l.termite_na,l.termite_report_received,l.termite_requested)].join('\n')
 return meeting?[who,status,deadlines,tracking,'']:[who,status+'\n'+deadlines,'□ Review file\n□ Borrower update\n□ Agent update\n□ Record follow-up','']
 })}]
 return {title,date,scope:'Internal only · owned team: '+str(team.name)+' · active loans, excluding funded',sections,count:loans.length}
}
const E=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c))
export function reportHtml(r:Report){
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+E(r.title)+'</title><style>@page{size:letter landscape;margin:.5in}*{box-sizing:border-box}body{font:11pt Arial,sans-serif;color:#302a25;margin:0;padding:24px}h1{font-size:21pt;margin:0 0 8px}h2{font-size:14pt;margin:20px 0 8px}p{font-size:10pt;margin:6px 0 12px}table{border-collapse:collapse;width:100%;table-layout:fixed}thead{display:table-header-group}th,td{border:1px solid #c7bdb2;text-align:left;padding:9px;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}th{background:#eee9e3;font-size:10pt}tr{break-inside:avoid}td:last-child{min-height:60px}.notes{height:65px;background:repeating-linear-gradient(white 0,white 20px,#ccc 21px,white 22px)}button{padding:9px 14px;cursor:pointer}section{margin-bottom:20px}@media print{body{padding:0}.toolbar{display:none}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><div class="toolbar"><button onclick="window.print()">Print / Save as PDF</button></div><h1>'+E(r.title)+'</h1><p>'+E(r.date)+' · '+r.count+' records · '+E(r.scope)+'</p>'+r.sections.map(s=>'<section><h2>'+E(s.title)+'</h2>'+(s.note?'<p>'+E(s.note)+'</p>':'')+(s.rows.length?'<table><thead><tr>'+s.columns.map(c=>'<th>'+E(c)+'</th>').join('')+'</tr></thead><tbody>'+s.rows.map(row=>'<tr>'+row.map((c,i)=>'<td'+(i===row.length-1?' class="notes"':'')+'>'+E(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>No records match this report.</p>')+'</section>').join('')+'<p>Generated from saved Toolbox records. Review before contacting clients or sharing.</p></body></html>'
}
