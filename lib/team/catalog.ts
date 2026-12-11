import type {Tool} from '@/lib/types'
import type {TeamIdentity} from '@/lib/team/identity'
import {marketplaceSection} from '@/lib/marketplace-kind'

/** App access is independent of the personal library. Only advertise shared
 * modules whose team authorization and data paths are actually implemented. */
export function staffMayInstall(team:TeamIdentity,tool:Pick<Tool,'tool_type'|'category'|'tool_url'>):boolean{
 if(team.isLoanOfficer)return true
 const path=tool.tool_url?.trim().split(/[?#]/)[0].replace(/\/$/,'')
 if(path?.startsWith('/toolbox-ai'))return false
 if(marketplaceSection(tool)!=='modules')return true
 return path==='/loan-pilot'&&team.teams.some(t=>t.moduleKeys.includes('pipeline'))
}
