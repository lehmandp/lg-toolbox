// Dependency-free authorization regression test; run with Node 22.13+.
// Tests the real permission functions with mocked authenticated team lookups.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const {stripTypeScriptTypes}=require('node:module')
function load(path,exports,globals){
 const source=fs.readFileSync(path,'utf8').replace(/^import[^\n]*\n/gm,'').replace(/\bexport (?=(async |function |const |type ))/g,'')
 return vm.runInNewContext(stripTypeScriptTypes(source)+'\n;({'+exports.join(',')+'})',{URL,...globals})
}
const mappings={'/loan-pilot':'pipeline','/originator-engine':'originator','/realtor-partner-engine':'realtor-partner','/post-close-process':'post-close'}
const catalog=load('lib/team/catalog.ts',['staffMayInstall'],{marketplaceSection:t=>t.category==='Native Module'?'modules':'tools'})
const id='00000000-0000-0000-0000-000000000001',other='00000000-0000-0000-0000-000000000002'
const team=(moduleKeys=[],role='assistant')=>({isLoanOfficer:false,teams:[{id,role,moduleKeys}]})
const tool=tool_url=>({tool_url,tool_type:'native',category:'Native Module'})
let identity=team(),viewer={user:{id:'staff'},isAdmin:false}
const access=load('lib/team/module-access.ts',['resolveModuleAccess'],{
 getViewer:async()=>viewer,getTeamIdentity:async()=>identity,
 createAdminClient:()=>({from:()=>({select:()=>({eq:(_,workspace)=>({maybeSingle:async()=>({data:{owner_user_id:workspace===id?'owner':'other-owner'},error:null})})})})})
})
const request=workspaceId=>({url:'https://example.test/api/module'+(workspaceId===undefined?'':'?workspaceId='+workspaceId)})
;(async()=>{
 for(const [path,key] of Object.entries(mappings)){
  identity=team([key])
  for(const [candidate] of Object.entries(mappings))assert.equal(catalog.staffMayInstall(identity,tool(candidate)),path===candidate)
  assert.equal((await access.resolveModuleAccess(request(id),key)).userId,'owner')
  assert.equal((await access.resolveModuleAccess(request(id),key,true)).userId,'owner')
  assert.equal(await access.resolveModuleAccess(request(other),key),null)
  assert.equal(await access.resolveModuleAccess(request(),key),null)
  assert.equal(await access.resolveModuleAccess(request('invalid'),key),null)
  identity=team([key],'viewer')
  assert.equal((await access.resolveModuleAccess(request(id),key)).role,'viewer')
  assert.equal(await access.resolveModuleAccess(request(id),key,true),null)
  identity=team([])
  assert.equal(catalog.staffMayInstall(identity,tool(path)),false)
  assert.equal(await access.resolveModuleAccess(request(id),key),null)
 }
 identity=team(Object.values(mappings))
 for(const path of Object.keys(mappings))assert.equal(catalog.staffMayInstall(identity,tool(path)),true)
 assert.equal(catalog.staffMayInstall(identity,tool('/toolbox-ai')),false)
 identity={isLoanOfficer:true,teams:[]}
 viewer={user:{id:'lo'},isAdmin:false}
 assert.equal((await access.resolveModuleAccess(request(),'originator',true)).userId,'lo')
 assert.equal(await access.resolveModuleAccess(request(other),'originator'),null)
 viewer=null
 assert.equal(await access.resolveModuleAccess(request(id),'originator'),null)
 console.log('PASS: all four checkbox mappings, granted and revoked access, explicit workspace required, forged IDs denied, viewer writes denied, LO self-access, unauthenticated access denied, staff AI excluded.')
})().catch(e=>{console.error(e);process.exitCode=1})
