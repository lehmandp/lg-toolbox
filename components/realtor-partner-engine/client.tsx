'use client'
import {useTeamModule} from '@/components/team-module-context'
import { useRef, useState, useEffect } from 'react'

export default function RealtorPartnerEngine() {
  const team=useTeamModule()
  const frame = useRef<HTMLIFrameElement>(null)
  const [height,setHeight] = useState(900)
  useEffect(()=>{
    let observer: ResizeObserver | undefined
    const element=frame.current
    if(!element)return
    const resize=()=>{
      observer?.disconnect()
      const body=element.contentDocument?.body
      if(!body)return
      const update=()=>setHeight(Math.max(900,body.scrollHeight+24))
      observer=new ResizeObserver(update)
      observer.observe(body)
      update()
    }
    element.addEventListener('load',resize)
    resize()
    return()=>{observer?.disconnect();element.removeEventListener('load',resize)}
  },[])
  return <iframe ref={frame} title="Realtor Prospector" src={team?"/realtor-preview.html?workspaceId="+encodeURIComponent(team.workspaceId):"/realtor-preview.html"} style={{width:'100%',height,border:0,display:'block'}} />
}
