import { redirect } from 'next/navigation'
import Header from '@/components/header'
import ToolboxWorkspacePreview from '@/components/toolbox-workspace-preview'
import { getViewer } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function WorkspacePreviewPage() {
  const viewer = await getViewer()
  if (!viewer) redirect('/login?next=/workspace')

  return <div className="min-h-screen">
    <Header isAdmin={viewer.isAdmin} />
    <ToolboxWorkspacePreview />
  </div>
}
