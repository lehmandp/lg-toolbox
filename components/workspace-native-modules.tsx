'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { WorkspaceNavigationContext } from '@/components/workspace-module-nav-context'

const Activity = dynamic(() => import('@/components/originator-engine/activity'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Originator Engine…</p> })
const Progress = dynamic(() => import('@/components/originator-engine/progress'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading progress…</p> })
const Goals = dynamic(() => import('@/components/originator-engine/goals'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading goals…</p> })
const TimeBlocks = dynamic(() => import('@/components/originator-engine/time-blocks'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading time blocks…</p> })
const PostClose = dynamic(() => import('@/components/post-close-process'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Post Close Manager…</p> })
const Pipeline = dynamic(() => import('@/components/pipeline-manager'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Pipeline Manager…</p> })
const Realtors = dynamic(() => import('@/components/realtor-partner-engine/client'), { loading: () => <p className="p-7 text-sm text-muted-foreground">Loading Realtor Prospector…</p> })

export function isInlineNativeModule(path: string) {
  return path === '/originator-engine' || path.startsWith('/originator-engine/') || path === '/realtor-partner-engine' || path === '/loan-pilot' || path === '/post-close-process'
}

/** Mounts already-built native modules in the shared workspace, rather than rendering
 * their original route wrappers (which would duplicate the global header). */
export default function InlineNativeModule({ path }: { path: string }) {
  const [originatorPath, setOriginatorPath] = useState(path.startsWith('/originator-engine') ? path : '/originator-engine')
  if (path === '/post-close-process') return <div className="min-w-0 bg-[#faf9f7]"><PostClose /></div>
  if (path === '/loan-pilot') return <div className="min-w-0 bg-[#faf9f7]"><Pipeline /></div>
  if (path === '/realtor-partner-engine') return <div className="min-w-0 bg-[#f5f7fa]"><Realtors /></div>
  const view = originatorPath === '/originator-engine/time-blocks' ? <TimeBlocks /> : originatorPath === '/originator-engine/progress' ? <Progress /> : originatorPath === '/originator-engine/goals' ? <Goals /> : <Activity />
  if (path.startsWith('/originator-engine')) {
    return <WorkspaceNavigationContext.Provider value={{ path: originatorPath, openPath: setOriginatorPath }}>
      <div className="min-w-0 bg-[#f5f7fa]">{view}</div>
    </WorkspaceNavigationContext.Provider>
  }
  return null
}
