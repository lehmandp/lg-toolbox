import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
const statuses = ['received','preparing','analysis','report_ready','delivered','complete']
const roles = ['Production Assistant','Team Lead','Production Manager (Processor)']
const keys = ['mortgage','expenses','equity','goals','financialTeam','recommendations'] as const
const loanKeys = ['balance','rate','payment','loanType','term','servicer','strikeTarget'] as const
const columns = 'id,homeowner_name,homeowner_email,property_address,review_preference,status,assigned_role,received_at,review_date,answers_text,loan_snapshot,findings,actions,report_text,internal_notes,delivered_at,created_at,updated_at'

async function permitted() {
  const viewer = await getViewer()
  return viewer?.isAdmin ? viewer : null
}
const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status })
function text(value: unknown, max = 10000) {
  return typeof value === 'string' ? value.trim().slice(0,max) : ''
}
function payload(body: Record<string,unknown>, create = false) {
  const clean: Record<string,unknown> = {}
  for (const [key,max] of [['homeowner_name',180],['homeowner_email',250],['property_address',400],['review_preference',200],['answers_text',40000],['report_text',20000],['internal_notes',20000]] as const) {
    if (Object.hasOwn(body,key)) clean[key] = text(body[key],max)
  }
  if (create && (!clean.homeowner_name || !clean.homeowner_email)) return null
  if (clean.homeowner_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(clean.homeowner_email))) return null
  if (Object.hasOwn(body,'status')) {
    if (!statuses.includes(String(body.status))) return null
    clean.status = body.status
  }
  if (Object.hasOwn(body,'assigned_role')) {
    if (!roles.includes(String(body.assigned_role))) return null
    clean.assigned_role = body.assigned_role
  }
  if (Object.hasOwn(body,'review_date')) {
    if (body.review_date !== null && (typeof body.review_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.review_date))) return null
    clean.review_date = body.review_date
  }
  if (Object.hasOwn(body,'loan_snapshot')) {
    if (!body.loan_snapshot || typeof body.loan_snapshot !== 'object' || Array.isArray(body.loan_snapshot)) return null
    const o = body.loan_snapshot as Record<string,unknown>
    clean.loan_snapshot = Object.fromEntries(loanKeys.map(k=>[k,text(o[k],300)]))
  }
  if (Object.hasOwn(body,'findings')) {
    if (!body.findings || typeof body.findings !== 'object' || Array.isArray(body.findings)) return null
    const o = body.findings as Record<string,unknown>
    clean.findings = Object.fromEntries(keys.map(k=>[k,text(o[k],5000)]))
  }
  if (Object.hasOwn(body,'actions')) {
    if (!Array.isArray(body.actions) || body.actions.length > 40) return null
    clean.actions = body.actions.map(a=>{
      if (!a || typeof a !== 'object' || Array.isArray(a)) return null
      const item = a as Record<string,unknown>
      return { id:text(item.id,70),task:text(item.task,500),owner:roles.includes(String(item.owner))?item.owner:'Production Assistant',due:text(item.due,10),done:item.done===true }
    })
    if ((clean.actions as unknown[]).includes(null)) return null
  }
  if (clean.status === 'delivered' || clean.status === 'complete') clean.delivered_at = new Date().toISOString()
  return clean
}
export async function GET() {
  if (!await permitted()) return bad('Forbidden',403)
  const { data,error } = await createAdminClient().from('annual_homeownership_reviews').select(columns).order('received_at',{ascending:false}).limit(200)
  return error ? bad('Unable to load reviews',503) : NextResponse.json({ reviews:data })
}
export async function POST(req: Request) {
  const viewer = await permitted()
  if (!viewer) return bad('Forbidden',403)
  const body = await req.json().catch(()=>null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Invalid request')
  const clean = payload(body,true)
  if (!clean) return bad('A valid homeowner name and email are required')
  const {data,error} = await createAdminClient().from('annual_homeownership_reviews').insert({...clean,created_by:viewer.user.id}).select(columns).single()
  return error ? bad('Could not create review',503) : NextResponse.json({review:data},{status:201})
}
export async function PATCH(req: Request) {
  if (!await permitted()) return bad('Forbidden',403)
  const body = await req.json().catch(()=>null)
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.id)) return bad('Invalid review ID')
  const clean = payload(body)
  if (!clean || !Object.keys(clean).length) return bad('Invalid review changes')
  const {data,error} = await createAdminClient().from('annual_homeownership_reviews').update(clean).eq('id',body.id).select(columns).maybeSingle()
  if (error) return bad('Could not save review',503)
  if (!data) return bad('Review not found',404)
  return NextResponse.json({review:data})
}
