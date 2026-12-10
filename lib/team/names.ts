import 'server-only'
import {createAdminClient} from '@/lib/supabase/server'

type WorkspaceNameRow = {id:string;name:string;owner_user_id:string}

/** Always derive the team label from its Loan Officer's saved Professional Settings,
 * never from company branding. Keeps multiple officers at one company distinct. */
export async function withLoanOfficerTeamNames<T extends WorkspaceNameRow>(db:ReturnType<typeof createAdminClient>,workspaces:T[]):Promise<T[]>{
 const ids=[...new Set(workspaces.map(w=>w.owner_user_id))]
 if(!ids.length)return workspaces
 const {data,error}=await db.from('toolbox_profiles').select('user_id,full_name').in('user_id',ids)
 if(error)throw new Error('Loan Officer team names unavailable')
 const names=new Map((data??[]).map(p=>[p.user_id,typeof p.full_name==='string'?p.full_name.trim():'']))
 return workspaces.map(w=>{
  const name=names.get(w.owner_user_id)
  return {...w,name:name?`${name} TEAM`:w.name}
 })
}
