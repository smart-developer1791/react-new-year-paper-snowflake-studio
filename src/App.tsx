import { useEffect, useRef, useState } from 'react'
import { Code2, FlaskConical, FolderOpen, Settings2, Snowflake } from 'lucide-react'
import type { Design } from './paper/model'
import { mountWorkshop } from './paper/widget'
import { readDraft, saveDraft } from './studio/project'
import { ExportDialog, ProjectDialog, SettingsDialog, TestDialog } from './ui/Dialogs'

type Panel = 'project' | 'test' | 'export' | 'settings'

export default function App() {
  const [design, setDesign] = useState<Design>(readDraft)
  const [panel, setPanel] = useState<Panel | null>(null)
  const initial = useRef(design)
  const surface = useRef<HTMLDivElement>(null)
  const workshop = useRef<ReturnType<typeof mountWorkshop>>(null)
  const close = () => setPanel(null)

  useEffect(() => {
    const mounted = mountWorkshop(surface.current!, initial.current, { studio: true, onChange: setDesign })
    workshop.current = mounted
    return () => { mounted.destroy(); workshop.current = null }
  }, [])

  useEffect(() => {
    workshop.current?.update(design)
    saveDraft(design)
  }, [design])

  return <>
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <span className="brand-mark"><Snowflake size={22} aria-hidden="true" /></span>
          <h1>Paper Snowflake <span>Studio</span></h1>
        </div>
        <div className="top-actions">
          <button type="button" className="button quiet" onClick={() => setPanel('project')}>
            <FolderOpen size={17} aria-hidden="true" /> Project
          </button>
          <button type="button" className="icon-button" aria-label="Widget settings" title="Widget settings" onClick={() => setPanel('settings')}>
            <Settings2 size={18} aria-hidden="true" />
          </button>
          <button type="button" className="button" onClick={() => setPanel('test')}>
            <FlaskConical size={17} aria-hidden="true" /> Test embed
          </button>
          <button type="button" className="button primary" onClick={() => setPanel('export')}>
            <Code2 size={17} aria-hidden="true" /> Export code
          </button>
        </div>
      </div>
    </header>
    <main className="workspace"><div ref={surface} /></main>
    {panel === 'settings' && <SettingsDialog design={design} close={close} change={setDesign} />}
    {panel === 'project' && <ProjectDialog design={design} close={close} load={setDesign} />}
    {panel === 'test' && <TestDialog design={design} close={close} />}
    {panel === 'export' && <ExportDialog design={design} close={close} />}
  </>
}
