import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Copy, FileDown, Upload, X } from 'lucide-react'
import { scriptFile } from '../paper/integration'
import { normalize, type Design } from '../paper/model'
import { download, embedSnippet, makeScript, scriptPath, targetId, testPage } from '../studio/export'
import { packProject, unpackProject } from '../studio/project'

type Props = { design: Design; close: () => void }

function Dialog({ title, children, close, wide }: {
  title: string; children: ReactNode; close: () => void; wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" className={wide ? 'dialog wide' : 'dialog'} onCancel={close}>
    <header className="dialog-header">
      <h2 id="dialog-title">{title}</h2>
      <button className="icon-button" type="button" onClick={close} aria-label="Close dialog">
        <X size={20} aria-hidden="true" />
      </button>
    </header>
    {children}
  </dialog>
}

export function SettingsDialog({ design, close, change }: Props & { change: (design: Design) => void }) {
  const [draft, setDraft] = useState(design)
  return <Dialog title="Widget settings" close={close}>
    <form className="dialog-body" onSubmit={event => {
      event.preventDefault()
      if (!draft.title.trim()) return
      change(normalize(draft))
      close()
    }}>
      <label className="field">Workshop title
        <input required value={draft.title} maxLength={64} onChange={event => setDraft({ ...draft, title: event.currentTarget.value })} />
      </label>
      <label className="field">Greeting
        <textarea rows={2} value={draft.greeting} maxLength={100} onChange={event => setDraft({ ...draft, greeting: event.currentTarget.value })} />
      </label>
      <label className="check"><input type="checkbox" checked={draft.interactive}
        onChange={event => setDraft({ ...draft, interactive: event.currentTarget.checked })} />
        Give visitors cutting tools
      </label>
      <label className="check"><input type="checkbox" checked={draft.startOpen}
        onChange={event => setDraft({ ...draft, startOpen: event.currentTarget.checked })} />
        Start with the paper unfolded
      </label>
      <div className="dialog-actions">
        <button className="button primary" type="submit" disabled={!draft.title.trim()}>Apply settings</button>
      </div>
    </form>
  </Dialog>
}

export function ProjectDialog({ design, close, load }: Props & { load: (design: Design) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  return <Dialog title="Project files" close={close}>
    <div className="dialog-body">
      <p>Save the editable cuts, paper, and widget settings, or open a project you saved earlier.</p>
      <div className="dialog-actions">
        <button className="button primary" onClick={() => download(packProject(design), 'application/json', 'paper-snowflake.project.json')}>
          <FileDown size={17} aria-hidden="true" /> Download project JSON
        </button>
        <button className="button" onClick={() => input.current?.click()}><Upload size={17} aria-hidden="true" /> Open JSON</button>
        <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Open project JSON"
          onChange={async event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!file) return
            try {
              if (file.size > 200_000) throw new Error('Choose a project JSON file under 200 KB.')
              load(unpackProject(await file.text()))
              close()
            } catch (problem) {
              setError(problem instanceof SyntaxError ? 'The file could not be read as JSON.' :
                problem instanceof Error ? problem.message : 'The project could not be opened.')
            }
          }} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  </Dialog>
}

export function ExportDialog({ design, close }: Props) {
  const [path, setPath] = useState(scriptPath)
  const [id, setId] = useState(targetId)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const code = useRef<HTMLTextAreaElement>(null)
  let snippet = ''
  let issue = ''
  try { snippet = embedSnippet(path, id) } catch (problem) { issue = (problem as Error).message }

  return <Dialog title="Export website widget" close={close}>
    <div className="dialog-body">
      <p>Download your workshop, upload the JavaScript file to your site, and paste the embed code where it should appear.</p>
      <div className="pair">
        <label className="field">Script path or URL
          <input value={path} onChange={event => { setPath(event.currentTarget.value); setStatus('') }} />
        </label>
        <label className="field">Element ID
          <input value={id} onChange={event => { setId(event.currentTarget.value); setStatus('') }} />
        </label>
      </div>
      <label className="field">Embed code
        <textarea readOnly ref={code} rows={4} className="code" value={snippet} />
      </label>
      <div className="dialog-actions">
        <button className="button primary" disabled={busy} onClick={async () => {
          setBusy(true)
          setError('')
          try { download(await makeScript(design), 'text/javascript', scriptFile) }
          catch (problem) { setError((problem as Error).message) }
          finally { setBusy(false) }
        }}><FileDown size={17} aria-hidden="true" /> {busy ? 'Preparing…' : 'Download JS'}</button>
        <button className="button" disabled={!snippet} onClick={async () => {
          try {
            await navigator.clipboard.writeText(snippet)
            setStatus('Embed code copied.')
          } catch {
            code.current?.focus()
            code.current?.select()
            setStatus('Embed code selected for copying.')
          }
        }}><Copy size={17} aria-hidden="true" /> Copy embed code</button>
      </div>
      {(issue || error) && <p className="error" role="alert">{issue || error}</p>}
      {status && <p className="muted" role="status">{status}</p>}
    </div>
  </Dialog>
}

export function TestDialog({ design, close }: Props) {
  const [page, setPage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void makeScript(design).then(script => {
      if (active) setPage(testPage(script))
    }).catch(problem => {
      if (active) setError(problem.message)
    })
    return () => { active = false }
  }, [design])

  return <Dialog title="Test on a plain HTML page" close={close} wide>
    <div className="dialog-body">
      <div className="test-toolbar">
        <p>Unfold the paper, try the host controls, or download this page to test offline.</p>
        <button className="button" disabled={!page}
          onClick={() => download(page, 'text/html', 'paper-snowflake-test.html')}>
          <FileDown size={17} aria-hidden="true" /> Download test HTML
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && !page && <p role="status">Preparing the test page…</p>}
      {page && <iframe className="test-frame" title="Standalone snowflake test" srcDoc={page} sandbox="allow-scripts allow-downloads" />}
    </div>
  </Dialog>
}
