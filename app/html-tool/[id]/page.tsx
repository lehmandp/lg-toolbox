import {getViewer} from '@/lib/auth'
import {redirect} from 'next/navigation'
import HtmlToolViewer from '@/components/html-tool-viewer'
export const dynamic='force-dynamic'
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {id}=await params
 const v=await getViewer();if(!v)redirect('/login?next='+encodeURIComponent('/html-tool/'+id))
 return <HtmlToolViewer id={id}/>
}
