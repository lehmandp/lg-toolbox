import { NextResponse } from 'next/server'
import { getUser } from '@/lib/auth'
import { GET as readLegacy } from '../realtor-partner-engine/route'

export const dynamic = 'force-dynamic'
export async function GET() {
  const user = await getUser()
  if (!user) return NextResponse.json({error:'Not signed in.'},{status:401})
  const response = await readLegacy()
  if (!response.ok) return response
  const data = await response.json()
  return NextResponse.json({owner:user.id,store:data.store},{headers:{'Cache-Control':'private, no-store'}})
}
