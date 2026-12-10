import type {Tool} from '@/lib/types'

/** The four bundled modules are available without a user_tools install row. */
export const CORE_MODULES=[
 {name:'Originator Engine',description:'Prospecting, goals, activity and production.',path:'/originator-engine'},
 {name:'Realtor Partner Engine',description:'Realtor relationships and outreach.',path:'/realtor-partner-engine'},
 {name:'Pipeline Manager',description:'Loan files and team processing.',path:'/loan-pilot'},
 {name:'Post-Close Process',description:'Client relationships after closing.',path:'/post-close-process'}
] as const

export type MarketplaceSection='modules'|'tools'|'external'
const paths=new Set<string>(CORE_MODULES.map(x=>x.path))
const names=new Set<string>(CORE_MODULES.map(x=>x.name.toLowerCase()))
export function isCoreModule(tool:Pick<Tool,'name'|'tool_type'|'tool_url'>):boolean{
 if(tool.tool_type!=='native')return false
 const path=tool.tool_url?.trim().split(/[?#]/)[0].replace(/\/$/,'')
 return (Boolean(path)&&paths.has(path!))||names.has(tool.name.trim().toLowerCase())
}
export function marketplaceSection(tool:Pick<Tool,'tool_type'|'category'>):MarketplaceSection{
 return tool.tool_type==='external'?'external':tool.category==='Native Module'?'modules':'tools'
}
export function sectionName(section:MarketplaceSection){
 return section==='modules'?'Native Module':section==='external'?'External App':'Tool'
}
