'use client'

import { Fragment } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useWorkspaceNavigation } from '@/components/workspace-module-nav-context'

const links = [
  ['Activity', '/originator-engine'],
  ['Progress', '/originator-engine/progress'],
  ['Goals', '/originator-engine/goals'],
  ['Time Blocks', '/originator-engine/time-blocks'],
] as const

export default function OriginatorEngineNav() {
  const pathname = usePathname()
  const workspace = useWorkspaceNavigation()
  return (
    <div className="mb-[18px] flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-[#e3d8cd] bg-white px-3 py-2.5">
      <div className="text-sm font-black">Originator Engine</div>
      <nav className="flex flex-wrap items-center gap-1.5">
        {links.map(([label, href]) => {
          const active = (workspace?.path ?? pathname) === href
          return (
            <Fragment key={href}>
              {label === 'Goals' && <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-[#d8c9b9]" />}
            <Link
              href={href}
              onClick={workspace ? (e)=>{e.preventDefault();workspace.openPath(href)} : undefined}
              className={
                'rounded-[9px] px-3 py-2 text-xs font-extrabold no-underline transition-colors ' +
                (active ? 'bg-[#a26028] text-white' : 'text-[#38312b] hover:bg-[#f6eee7]')
              }
            >
              {label}
            </Link>
            </Fragment>
          )
        })}
      </nav>
    </div>
  )
}
