import 'server-only'
import {createAdminClient} from '@/lib/supabase/server'
import {CORE_MODULES} from '@/lib/marketplace-kind'

/**
 * Seed a LO's standard four modules exactly once. This is never called after
 * onboarding initialization, so uninstalling a module remains the user's choice.
 * The marker is service-role-only and is never deleted by the uninstall API.
 */
export async function ensureDefaultModules(userId:string){
 const admin=createAdminClient()
 const {data:existing,error:readError}=await admin.from('toolbox_core_install_initialized')
  .select('user_id').eq('user_id',userId).maybeSingle()
 if(readError)throw new Error('Could not read module setup state')
 if(existing)return
 const {data:claimed,error:claimError}=await admin.from('toolbox_core_install_initialized')
  .upsert({user_id:userId},{onConflict:'user_id',ignoreDuplicates:true})
  .select('user_id')
 if(claimError)throw new Error('Could not initialize module installation')
 if(!claimed?.length)return
 try{
  const paths=CORE_MODULES.map(m=>m.path)
  const {data:tools,error:toolError}=await admin.from('tools').select('id,tool_url')
   .eq('published',true).eq('tool_type','native').in('tool_url',paths)
  if(toolError)throw new Error('Could not find starter modules')
  if((tools??[]).length<CORE_MODULES.length)throw new Error('Starter module catalog incomplete')
  const {error:installError}=await admin.from('user_tools').upsert(
   (tools??[]).map(t=>({user_id:userId,tool_id:t.id})),
   {onConflict:'user_id,tool_id',ignoreDuplicates:true}
  )
  if(installError)throw new Error('Could not install starter modules')
 }catch(e){
  await admin.from('toolbox_core_install_initialized').delete().eq('user_id',userId)
  throw e
 }
}
