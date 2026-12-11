'use client'
import {createContext,useContext} from 'react'
export type WorkspaceNavigation={path:string;openPath:(path:string)=>void}
export const WorkspaceNavigationContext=createContext<WorkspaceNavigation|null>(null)
export function useWorkspaceNavigation(){return useContext(WorkspaceNavigationContext)}
