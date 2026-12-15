import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveModuleAccess } from '@/lib/team/module-access'
import { DEFAULT_SETTINGS } from '@/components/originator-engine/storage'

export async function POST(request:Request) {
  const access=await resolveModuleAccess(request,'originator',true)
  if(!access||access.userId!==access.viewerId)return NextResponse.json({error:'Only the owning Loan Officer may reset Originator Engine'},{status:403})
  if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid origin'},{status:403})

  const supabase = await createClient()

  const { error: settingsError } = await supabase
    .from('originator_engine_settings')
    .upsert(
      {
        user_id: access.userId,
        settings: DEFAULT_SETTINGS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )

  if (settingsError) {
    return NextResponse.json({ error: settingsError.message }, { status: 500 })
  }

  const { error: activityError } = await supabase
    .from('originator_engine_activity_entries')
    .delete()
    .eq('user_id', access.userId)

  if (activityError) {
    return NextResponse.json({ error: activityError.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, settings: DEFAULT_SETTINGS })
}
