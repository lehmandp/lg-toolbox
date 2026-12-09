import { hasToolboxAiAccess } from '@/lib/ai/access'
import {NextResponse} from 'next/server'
import {createClient} from '@/lib/supabase/server'
export async function POST(req:Request){const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:'Unauthorized'},{status:401})
  if(!await hasToolboxAiAccess(user.id))return NextResponse.json({error:'Loan Officer AI access required'},{status:403});const b=await req.json().catch(()=>null);if(typeof b?.name!=='string'||!b.name.trim()||b.name.length>100||!['Auto','Originator Coach','Business Advisor','Marketing','Lending Guidelines'].includes(b.mode))return NextResponse.json({error:'Invalid project'},{status:400});const {data,error}=await db.from('ai_projects').insert({user_id:user.id,name:b.name.trim(),mode:b.mode}).select('id,name,mode').single();return error?NextResponse.json({error:'Unable to create project'},{status:500}):NextResponse.json({project:data})}
