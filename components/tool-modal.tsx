'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Tool } from '@/lib/types'
import {marketplaceSection,isCoreModule,type MarketplaceSection} from '@/lib/marketplace-kind'

const CATEGORIES = [
  'Calculator',
  'Business Planning',
  'Qualification',
  'Database / CRM',
  'Marketing',
  'Income',
  'Planning',
  'Other',
]

interface Props {
  tool?: Tool
  onClose: () => void
}

export default function ToolModal({ tool, onClose }: Props) {
  const router = useRouter()
  const editing = Boolean(tool)

  const [name, setName] = useState(tool?.name ?? '')
  const [description, setDescription] = useState(tool?.description ?? '')
  const [section,setSection]=useState<MarketplaceSection>(tool?marketplaceSection(tool):'tools')
  const [category, setCategory] = useState(tool?.category&&tool.category!=='Native Module'&&tool.category!=='External App'?tool.category:'Calculator')
  const [paid, setPaid] = useState(Number(tool?.monthly_price ?? 0) > 0)
  const [displayOrder, setDisplayOrder] = useState(String(tool?.display_order ?? 100))
  const [toolUrl, setToolUrl] = useState(tool?.tool_url ?? '')
  const [repositoryUrl, setRepositoryUrl] = useState(tool?.repository_url ?? '')
  const [published, setPublished] = useState(tool?.published ?? false)
  const [featured, setFeatured] = useState(tool?.featured ?? false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const order = Number(displayOrder)
    if (Number.isNaN(order)) {
      setError('Display order must be a number.')
      return
    }

    if(section==='external'&&toolUrl.trim()&&!/^https:\/\//i.test(toolUrl.trim())){setError('External apps require an HTTPS destination.');return}
    if(section==='modules'&&toolUrl.trim()&&!(/^(\/|https:\/\/)/i.test(toolUrl.trim()))){setError('Native module route must be internal or HTTPS.');return}
    setBusy(true)
    try {
      const res = await fetch(editing ? `/api/tools/${tool!.id}` : '/api/tools', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || null,
          category: section==='modules'?'Native Module':section==='external'?'External App':category,
          // Existing schema field retained as a Free/Paid flag: 0 = Free, >0 = Paid.
          monthly_price: paid ? Math.max(Number(tool?.monthly_price ?? 0), 1) : 0,
          tool_type: section==='external'?'external':'native',
          display_order: order,
          tool_url: toolUrl || null,
          repository_url: repositoryUrl || null,
          published,
          featured,
        }),
      })

      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Could not save this tool.')

      onClose()
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this tool.')
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tool-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-panel">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow mb-2">{editing ? 'EDIT PRODUCT' : 'ADD PRODUCT'}</div>
            <h2 id="tool-modal-title" className="modal-title">
              {editing ? tool?.name : 'New marketplace item'}
            </h2>
            <p className="modal-subtitle">
              Set the Marketplace section so products appear in the correct location.
            </p>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-[18px]">
            <label htmlFor="name" className="field-label">Product name</label>
            <input id="name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} className="field-input" placeholder="VA Payment Calculator" />
          </div>

          <div className="mb-[18px]">
            <label htmlFor="description" className="field-label">Description</label>
            <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} className="field-input" placeholder="What does this help a loan originator do?" />
          </div>

          <div className="mb-[18px]">
            <label htmlFor="section" className="field-label">Marketplace section</label>
            <select id="section" className="field-input" value={section} disabled={!!tool&&isCoreModule(tool)} onChange={e=>setSection(e.target.value as MarketplaceSection)}>
              <option value="modules">Native Modules — optional or starter applications</option>
              <option value="tools">Tools — calculators, flyers and utilities</option>
              <option value="external">External Apps — links to other software</option>
            </select>
            <p className="field-help">This controls the product's Marketplace area and left sidebar. Starter modules are installed by default, but Loan Officers can uninstall and reinstall them.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {section==='tools'&&<div className="mb-[18px]">
              <label htmlFor="category" className="field-label">Tool category</label>
              <select id="category" value={category} onChange={e=>setCategory(e.target.value)} className="field-input">
                {CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
              </select>
            </div>}
            <div className="mb-[18px]">
              <label htmlFor="access" className="field-label">Access</label>
              <select id="access" value={paid?'paid':'free'} onChange={e=>setPaid(e.target.value==='paid')} className="field-input"><option value="free">Free</option><option value="paid">Paid</option></select>
              <p className="field-help">Paid items manage pricing and checkout independently.</p>
            </div>
          </div>
          <div className="mb-[18px]">
            <label htmlFor="displayOrder" className="field-label">Display order</label>
            <input id="displayOrder" type="number" value={displayOrder} onChange={e=>setDisplayOrder(e.target.value)} className="field-input"/>
          </div>
          <div className="mb-[18px]">
            <label htmlFor="toolUrl" className="field-label">Destination route / URL</label>
            <input id="toolUrl" value={toolUrl} onChange={(e)=>setToolUrl(e.target.value)} className="field-input" placeholder={section==='external'?'https://example.com':section==='modules'?'/your-module':'/your-tool'} />
          </div>

          <div className="mb-[18px]">
            <label htmlFor="repositoryUrl" className="field-label">Repository URL <span className="font-normal text-muted-foreground">(optional)</span></label>
            <input id="repositoryUrl" type="url" value={repositoryUrl} onChange={(e)=>setRepositoryUrl(e.target.value)} className="field-input" placeholder="https://github.com/..." />
          </div>

          <div className="mb-3 flex items-center justify-between border border-border px-3 py-3">
            <span className="text-xs font-medium">Published in Marketplace</span>
            <button type="button" role="switch" aria-checked={published} onClick={()=>setPublished((v)=>!v)} className="toggle-track" data-on={published}><span className="toggle-knob" /></button>
          </div>

          <div className="mb-6 flex items-center justify-between border border-border px-3 py-3">
            <span className="text-xs font-medium">Featured Product</span>
            <button type="button" role="switch" aria-checked={featured} onClick={()=>setFeatured((v)=>!v)} className="toggle-track" data-on={featured}><span className="toggle-knob" /></button>
          </div>

          {error && <p className="mb-4 border border-primary px-4 py-3 text-sm text-primary" role="alert">{error}</p>}

          <div className="flex gap-3">
            <button type="submit" disabled={busy} className="btn-primary flex-1">{busy ? 'Saving…' : 'Save Product'}</button>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  )
}
