import { hasToolboxAiAccess } from '@/lib/ai/access'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { encryptKey, decryptKey } from '@/lib/ai/crypto'

export async function GET() {
  const db=await createClient()
  const {data:{user}}=await db.auth.getUser()
  if(!user)return NextResponse.json({authenticated:false,connected:false})
  if(!await hasToolboxAiAccess(user.id))return NextResponse.json({authenticated:true,connected:false,aiAllowed:false},{status:403})
  const {data,error}=await db.from('ai_user_settings').select('api_key_encrypted').eq('user_id',user.id).maybeSingle()
  if(error)return NextResponse.json({error:'AI settings unavailable. Apply the AI database migration.'},{status:503})
  if(!data)return NextResponse.json({authenticated:true,connected:false})
  try{decryptKey(data.api_key_encrypted);return NextResponse.json({authenticated:true,connected:true})}
  catch{return NextResponse.json({authenticated:true,connected:false,needsReconnect:true})}
}
export async function POST(request:Request) {
  const db=await createClient()
  const {data:{user}}=await db.auth.getUser()
  if(!user)return NextResponse.json({error:'Unauthorized'},{status:401})
  if(!await hasToolboxAiAccess(user.id))return NextResponse.json({error:'Loan Officer AI access required'},{status:403})
  const body=await request.json().catch(()=>null)
  const apiKey=body?.apiKey
  if(typeof apiKey!=='string'||!apiKey.startsWith('sk-')||apiKey.length>512||apiKey.length<20)return NextResponse.json({error:'Invalid OpenAI API key format'},{status:400})
  let encrypted:string
  try{encrypted=encryptKey(apiKey)}catch{return NextResponse.json({error:'AI encryption not configured'},{status:503})}
  const {error}=await db.from('ai_user_settings').upsert({user_id:user.id,api_key_encrypted:encrypted},{onConflict:'user_id'})
  if(error)return NextResponse.json({error:'Could not save key. Check AI database migration.'},{status:503})
  return NextResponse.json({connected:true})
}
export async function DELETE() {
  const db=await createClient()
  const {data:{user}}=await db.auth.getUser()
  if(!user)return NextResponse.json({error:'Unauthorized'},{status:401})
  if(!await hasToolboxAiAccess(user.id))return NextResponse.json({error:'Loan Officer AI access required'},{status:403})
  const {error}=await db.from('ai_user_settings').delete().eq('user_id',user.id)
  if(error)return NextResponse.json({error:'Could not disconnect'},{status:500})
  return NextResponse.json({connected:false})
}
