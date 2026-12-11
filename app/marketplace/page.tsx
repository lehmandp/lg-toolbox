import {redirect} from 'next/navigation'
import {getViewer} from '@/lib/auth'

export const dynamic='force-dynamic'

export default async function MarketplacePage(){
 const viewer=await getViewer()
 if(!viewer)redirect('/login?next=/marketplace')
 redirect('/workspace?view=marketplace')
}
