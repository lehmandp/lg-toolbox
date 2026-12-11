import { NextResponse } from 'next/server'
import { getUser } from '@/lib/auth'

/** Preview identity display only. Live audit logs must stamp verified actor and time on server. */
export async function GET() {
  const user = await getUser()
  if (!user) return NextResponse.json({error:'Sign in required'}, {status:401})
  const email = user.email ?? ''
  return NextResponse.json({name:email || 'Signed-in user'})
}
