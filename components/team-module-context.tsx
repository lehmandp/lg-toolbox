'use client'
import {createContext,useCallback,useContext} from 'react'
export const TeamModuleContext=createContext<{workspaceId:string;role:string}|null>(null)
export function useTeamModule(){return useContext(TeamModuleContext)}
export function useModuleFetch(){
 const team=useTeamModule()
 return useCallback((url:string,init?:RequestInit)=>{
  if(!team)return fetch(url,init)
  const scoped=new URL(url,window.location.origin)
  if(scoped.origin!==window.location.origin)throw Error('Invalid module request')
  scoped.searchParams.set('workspaceId',team.workspaceId)
  return fetch(scoped.toString(),init)
 },[team?.workspaceId])
}
