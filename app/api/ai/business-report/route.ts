import {NextResponse} from 'next/server'
import {createClient} from '@/lib/supabase/server'
import {hasToolboxAiAccess} from '@/lib/ai/access'
import {localCalendar} from '@/lib/ai/local-calendar'
import {validReportKind,readBusinessReport,reportHtml} from '@/lib/ai/business-reports'
export async function GET(req:Request){
 const db=await createClient(),{data:{user}}=await db.auth.getUser()
 if(!user||!await hasToolboxAiAccess(user.id))return NextResponse.json({error:'Loan officer AI access required'},{status:403})
 const url=new URL(req.url),kind=url.searchParams.get('kind'),zone=(url.searchParams.get('zone')||'UTC').slice(0,100)
 if(!validReportKind(kind))return NextResponse.json({error:'Unsupported report'},{status:400})
 try{
  const report=await readBusinessReport(user.id,kind,localCalendar(zone).date)
  const html=reportHtml(report)
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; sandbox allow-scripts allow-modals",'Content-Disposition':(url.searchParams.get('download')==='1'?'attachment':'inline')+'; filename="'+kind+'-'+report.date+'.html"'}})
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Report unavailable'},{status:503,headers:{'Cache-Control':'private, no-store'}})}
}
