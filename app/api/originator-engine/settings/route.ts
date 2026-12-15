import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { resolveModuleAccess } from '@/lib/team/module-access'

export async function GET(request:Request) {
  const access = await resolveModuleAccess(request,'originator')
  if (!access) return NextResponse.json({error:'Originator access required'},{status:403})

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('originator_engine_settings')
    .select('settings')
    .eq('user_id', access.userId)
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ settings: data?.settings ?? null })
}

// Schedule changes are independent of other Originator settings.
export async function PUT(request: Request) {
  const access = await resolveModuleAccess(request,'originator',true)
  if (!access) return NextResponse.json({error:'Originator editing access required'},{status:403})
  if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid origin.'},{status:403})
  const body=await request.json().catch(()=>null)
  const settings=body?.settings
  if(!settings||typeof settings!=='object'||Array.isArray(settings))return NextResponse.json({error:'settings is required.'},{status:400})
  const scheduleOnly=body.section==='timeBlocks'
  if(scheduleOnly&&(!settings.timeBlocks||typeof settings.timeBlocks!=='object'||!settings.timeBlocks.standard||!settings.timeBlocks.overrides||!settings.timeBlocks.sundayPlanning))return NextResponse.json({error:'Invalid schedule.'},{status:400})
  const supabase=createAdminClient()
  for(let attempt=0;attempt<3;attempt++){
    const {data:current,error:readError}=await supabase.from('originator_engine_settings').select('settings,updated_at').eq('user_id',access.userId).maybeSingle()
    if(readError)return NextResponse.json({error:'Could not read current settings.'},{status:500})
    const next={...(current?.settings??{}),...(scheduleOnly?{timeBlocks:settings.timeBlocks}:settings)}
    if(!scheduleOnly){
      if(current?.settings?.timeBlocks!==undefined)next.timeBlocks=current.settings.timeBlocks
      else delete next.timeBlocks
    }
    const updated_at=new Date(Math.max(Date.now(),current?.updated_at?Date.parse(current.updated_at)+1:0)).toISOString()
    if(!current){
      const {error}=await supabase.from('originator_engine_settings').insert({user_id:access.userId,settings:next,updated_at})
      if(!error)return NextResponse.json({ok:true})
      if(error.code==='23505')continue
      return NextResponse.json({error:'Could not save settings.'},{status:500})
    }
    const {data,error}=await supabase.from('originator_engine_settings').update({settings:next,updated_at}).eq('user_id',access.userId).eq('updated_at',current.updated_at).select('user_id').maybeSingle()
    if(error)return NextResponse.json({error:'Could not save settings.'},{status:500})
    if(data)return NextResponse.json({ok:true})
  }
  return NextResponse.json({error:'Settings changed in another tab. Please retry.'},{status:409})
}
