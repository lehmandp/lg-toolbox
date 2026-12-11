import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getViewer, getUser } from '@/lib/auth'

import { getTeamIdentity } from '@/lib/team/identity'
import { staffMayInstall } from '@/lib/team/catalog'

/** GET /api/library — the caller's tools. */
export async function GET() {
  const viewer=await getViewer()
  const user=viewer?.user
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 })

  const supabase = await createClient()
  const { data: rows, error } = await supabase
    .from('user_tools')
    .select('tool_id, added_at')
    .eq('user_id', user.id)
    .order('added_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const ids = (rows ?? []).map((row) => row.tool_id)
  if (ids.length === 0) return NextResponse.json({ tools: [] })

  const { data: tools, error: toolError } = await createAdminClient()
    .from('tools')
    .select('*')
    .in('id', ids)

  if (toolError) return NextResponse.json({ error: toolError.message }, { status: 500 })

  const team=await getTeamIdentity(user,viewer!.isAdmin)
  const byId = new Map((tools ?? []).filter(t=>staffMayInstall(team,t)).map((tool) => [tool.id, tool]))
  return NextResponse.json({ tools: ids.map((id) => byId.get(id)).filter(Boolean) })
}

/** POST /api/library — add any published tool, free or paid. Body: { toolId } */
export async function POST(request: Request) {
  const viewer=await getViewer()
  const user=viewer?.user
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 })

  const { toolId } = await request.json().catch(() => ({}))
  if (!toolId) return NextResponse.json({ error: 'toolId is required.' }, { status: 400 })

  const supabase = await createClient()
  const { data: tool, error: toolError } = await createAdminClient()
    .from('tools')
    .select('id, published, tool_type, category, tool_url')
    .eq('id', toolId)
    .maybeSingle()

  if (toolError) return NextResponse.json({ error: toolError.message }, { status: 500 })
  if (!tool || !tool.published) {
    return NextResponse.json({ error: 'That tool is not available.' }, { status: 404 })
  }

  const team=await getTeamIdentity(user,viewer!.isAdmin)
  if(!staffMayInstall(team,tool))return NextResponse.json({error:'App not authorized for your team'},{status:403})
  const { error } = await supabase
    .from('user_tools')
    .upsert({ user_id: user.id, tool_id: tool.id }, { onConflict: 'user_id,tool_id' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

/** DELETE /api/library — remove a tool. Body: { toolId } */
export async function DELETE(request: Request) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 })

  const { toolId } = await request.json().catch(() => ({}))
  if (!toolId) return NextResponse.json({ error: 'toolId is required.' }, { status: 400 })

  const supabase = await createClient()
  const { error } = await supabase
    .from('user_tools')
    .delete()
    .eq('user_id', user.id)
    .eq('tool_id', toolId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
