import 'server-only'
import { createAdminClient } from '@/lib/supabase/server'
import { getViewer } from '@/lib/auth'

/** Toolbox AI is available only to explicitly entitled Loan Officers.
 * A membership in another LO's workspace never conveys AI permission. */
export async function hasToolboxAiAccess(userId:string):Promise<boolean>{
 const viewer=await getViewer()
 if(!viewer||viewer.user.id!==userId)return false
 if(viewer.isAdmin)return true
 const db=createAdminClient()
 const {data,error}=await db.from('toolbox_lo_entitlements').select('user_id').eq('user_id',userId).maybeSingle()
 return !error&&!!data
}
