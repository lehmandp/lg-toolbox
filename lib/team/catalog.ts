import type {Tool} from '@/lib/types'
import type {TeamIdentity} from '@/lib/team/identity'
import {marketplaceSection} from '@/lib/marketplace-kind'

export const sharedModulePaths:Record<string,string>={
 '/loan-pilot':'pipeline','/originator-engine':'originator',
 '/realtor-partner-engine':'realtor-partner','/post-close-process':'post-close'
}
/** Team membership grants module access; installation is a personal preference. */
export function staffMayInstall(team:TeamIdentity,tool:Pick<Tool,'tool_type'|'category'|'tool_url'>):boolean{
 if(team.isLoanOfficer)return true
 const path=tool.tool_url?.trim().split(/[?#]/)[0].replace(/\/$/,'')
 if(path?.startsWith('/toolbox-ai'))return false
 if(marketplaceSection(tool)!=='modules')return true
 const key=path?sharedModulePaths[path]:undefined
 return !!key&&team.teams.some(t=>t.moduleKeys.includes(key))
}
