import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {getTeamIdentity} from '@/lib/team/identity'
import {ensureDefaultModules} from '@/lib/default-modules'

/**
 * Exchanges the emailed one-time code for a session cookie, then forwards
 * the user on. Linked from signup confirmation and password recovery mails.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/library'

  // Only allow relative redirects — an absolute `next` would be an open redirect.
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/library'

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`)
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(error.message)}`
    )
  }

  // The exchanged identity is verified by Auth; never use a client role claim.
  if(data.user?.email_confirmed_at){
    try{
      const team=await getTeamIdentity(data.user,false,true)
      if(team.isLoanOfficer)await ensureDefaultModules(data.user.id)
    }catch{
      // Workspace entry retries provisioning; do not discard a valid session.
      return NextResponse.redirect(`${origin}/workspace`)
    }
  }
  return NextResponse.redirect(`${origin}${safeNext}`)
}
