import { svgArtwork } from './artwork'
import { contains, cutFromStroke, cutPaper, cutRing, hitsPaper } from './geometry'
import {
  armsList, createCut, defaultDesign, edges, foldScale, limit, maxCuts, normalize, papers, presets, shapes,
  type Arms, type Cut, type Design, type Edge, type Point, type Shade, type Tool,
} from './model'
import { createPaperRenderer, pngArtwork } from './renderer'
import { workshopStyles } from './styles'

type Options = { studio?: boolean; nonce?: string; onChange?: (design: Design) => void }
type Gesture = {
  pointer: number
  from: Point
  to: Point
  stroke?: Point[]
  original?: Cut
  patch?: Cut
}

const ui = `
  <section class="workshop" aria-label="Paper snowflake workshop">
    <header class="workshop-header">
      <div><h2></h2><p></p></div>
      <div class="sheet-controls">
        <select class="presets" aria-label="Load snowflake preset"></select>
        <select class="arms" aria-label="Number of arms"></select>
        <select class="edge" aria-label="Paper edge"></select>
        <select class="shade" aria-label="Paper color"></select>
      </div>
    </header>
    <div class="desk">
      <div class="desk-row">
        <div class="tool-group" role="group" aria-label="Cutting tools">
          <button type="button" class="tool-button" data-tool="select">Select</button>
          <button type="button" class="tool-button" data-tool="diamond">Diamond</button>
          <button type="button" class="tool-button" data-tool="notch">V-notch</button>
          <button type="button" class="tool-button" data-tool="punch">Punch</button>
          <button type="button" class="tool-button" data-tool="slot">Slot</button>
          <button type="button" class="tool-button" data-tool="draw">Free cut</button>
        </div>
        <div class="tool-group history-group" role="group" aria-label="Cut history">
          <button type="button" class="tool-button undo" aria-label="Undo cut edit">Undo</button>
          <button type="button" class="tool-button redo" aria-label="Redo cut edit">Redo</button>
        </div>
      </div>
      <div class="desk-row edit-options">
        <select class="cut-picker" aria-label="Cut to edit"></select>
        <label>Width <input class="width" type="number" min="1" max="90" step=".25"></label>
        <label>Angle <input class="rotation" type="number" min="-180" max="180" step="1"></label>
        <button type="button" class="tool-button delete-cut">Remove cut</button>
      </div>
    </div>
    <div class="bench">
      <section class="panel fold-panel">
        <div class="sheet-heading">Folded paper <span class="cut-total"></span></div>
        <div class="surface fold-surface">
          <canvas class="fold-canvas" tabindex="0" role="img" aria-label="Folded paper cutting surface" aria-describedby="paper-hint"></canvas>
        </div>
        <div class="panel-footer"><span class="paper-note" id="paper-hint"></span></div>
      </section>
      <section class="panel open-panel">
        <div class="sheet-heading"><strong class="phase"></strong><span class="paper-total"></span></div>
        <div class="surface open-surface">
          <canvas class="open-canvas" role="img" aria-label="Unfolded paper snowflake"></canvas>
        </div>
        <div class="panel-footer">
          <div class="design-actions">
            <button type="button" class="tool-button fold-toggle"></button>
            <button type="button" class="tool-button save-svg">Save SVG</button>
            <button type="button" class="tool-button save-png">Save PNG</button>
          </div>
        </div>
      </section>
    </div>
    <p class="status-note" role="status" aria-live="polite"></p>
  </section>
`

function choices(select: HTMLSelectElement, values: [string, string][], active: string) {
  select.replaceChildren(...values.map(([value, name]) => new Option(name, value)))
  select.value = active
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const cutKey = (design: Design) => JSON.stringify([design.arms, design.edge, design.cuts])
const same = (a: Design, b: Design) => JSON.stringify(a) === JSON.stringify(b)

export function mountWorkshop(container: HTMLElement, value?: unknown, options: Options = {}) {
  const root = container.shadowRoot ?? container.attachShadow({ mode: 'open' })
  const stylesheet = document.createElement('style')
  if (options.nonce) stylesheet.nonce = options.nonce
  stylesheet.textContent = workshopStyles
  const template = document.createElement('template')
  template.innerHTML = ui
  root.replaceChildren(stylesheet, template.content)
  container.dataset.newYearPaper = ''
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const lifecycle = new AbortController()
  const listen = { signal: lifecycle.signal }
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const folded = find<HTMLCanvasElement>('.fold-canvas')
  const openedCanvas = find<HTMLCanvasElement>('.open-canvas')
  const renderer = createPaperRenderer(folded, openedCanvas)
  const armPicker = find<HTMLSelectElement>('.arms')
  const edgePicker = find<HTMLSelectElement>('.edge')
  const shadePicker = find<HTMLSelectElement>('.shade')
  const presetPicker = find<HTMLSelectElement>('.presets')
  const cutPicker = find<HTMLSelectElement>('.cut-picker')
  const widthInput = find<HTMLInputElement>('.width')
  const rotationInput = find<HTMLInputElement>('.rotation')
  const undoButton = find<HTMLButtonElement>('.undo')
  const redoButton = find<HTMLButtonElement>('.redo')
  const removeButton = find<HTMLButtonElement>('.delete-cut')
  const foldButton = find<HTMLButtonElement>('.fold-toggle')
  const saveSvg = find<HTMLButtonElement>('.save-svg')
  const savePng = find<HTMLButtonElement>('.save-png')
  const phase = find('.phase')
  const status = find('.status-note')
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tool]')).filter(button => button.tagName === 'BUTTON')
  const past: Design[] = []
  const future: Design[] = []
  let design = normalize(value)
  let geometry: ReturnType<typeof cutPaper>
  try { geometry = cutPaper(design) } catch {
    design = defaultDesign
    geometry = cutPaper(design)
  }
  let key = cutKey(design)
  let tool: Tool = 'diamond'
  let selected = ''
  let width = 18
  let angle = 0
  let current = design.startOpen || options.studio ? 1 : 0
  let target = current
  let frame = 0
  let gesture: Gesture | undefined
  let brush: Cut | undefined

  choices(armPicker, armsList.map(arms => [String(arms), arms + ' arms']), String(design.arms))
  choices(edgePicker, Object.entries(edges), design.edge)
  choices(shadePicker, Object.entries(papers).map(([id, paper]) => [id, paper.label]), design.shade)
  choices(presetPicker, [['', 'Load a pattern'], ...presets.map(({ label }, index): [string, string] => [String(index + 1), label])], '')
  presetPicker.hidden = !options.studio

  function report(message = '', alert = false) {
    status.textContent = message
    status.dataset.alert = String(alert)
  }

  function describe() {
    const piece = geometry.pieces === 1 ? '1 piece' : geometry.pieces + ' pieces'
    const area = Math.round(geometry.remaining * 100) + '% paper left'
    find('.paper-total').textContent = area + ' · ' + piece
    find('.cut-total').textContent = design.cuts.length + (design.cuts.length === 1 ? ' cut' : ' cuts')
    openedCanvas.setAttribute('aria-label', (current === 0 ? 'Folded snowflake' : 'Unfolded paper snowflake') + ', ' + area + ', ' + piece)
  }

  function editControls(rebuild = false) {
    const cut = design.cuts.find(cut => cut.id === selected)
    if (!cut) selected = ''
    if (rebuild) choices(cutPicker, [['', 'Choose a cut'], ...design.cuts.map((cut, index): [string, string] =>
      [cut.id, (index + 1) + ' · ' + shapes[cut.shape]],
    )], selected)
    else cutPicker.value = selected
    widthInput.value = String(Number((cut?.width ?? width).toFixed(2)))
    rotationInput.value = String(Number((cut?.angle ?? angle).toFixed(2)))
    widthInput.disabled = rotationInput.disabled = !cut && (tool === 'draw' || tool === 'select')
    brush = tool === 'select' || tool === 'draw' ? undefined : createCut(tool, 0, 0, width, angle)
    removeButton.disabled = !cut
    undoButton.disabled = !past.length
    redoButton.disabled = !future.length
    folded.dataset.tool = tool
    find('#paper-hint').textContent = tool === 'select'
      ? 'Drag a cut or select it and use the arrow keys.'
      : tool === 'draw' ? 'Draw a loop on the folded paper, then release to cut.'
        : 'Place the cutter on the folded paper and release to cut.'
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.tool === tool))
    renderer.toolPreview(selected)
  }

  function phaseLabel() {
    phase.textContent = frame ? target ? 'Unfolding…' : 'Folding…' : target ? 'Unfolded design' : 'Folded design'
    foldButton.textContent = target ? 'Fold paper' : 'Unfold paper'
    foldButton.setAttribute('aria-expanded', String(!!target))
    describe()
  }

  function refresh() {
    const canEdit = options.studio || design.interactive
    const headline = find('h2')
    const greeting = find<HTMLParagraphElement>('.workshop-header p')
    headline.textContent = design.title
    greeting.textContent = design.greeting
    greeting.hidden = !design.greeting
    find('.sheet-controls').hidden = !canEdit
    find('.desk').hidden = !canEdit
    find('.fold-panel').hidden = !canEdit
    find('.bench').classList.toggle('read-only', !canEdit)
    armPicker.value = String(design.arms)
    edgePicker.value = design.edge
    shadePicker.value = design.shade
    saveSvg.disabled = savePng.disabled = !geometry.pieces
    renderer.update(design, geometry)
    editControls(true)
    phaseLabel()
  }

  function apply(next: Design) {
    const nextKey = cutKey(next)
    try {
      if (nextKey !== key) geometry = cutPaper(next)
    } catch {
      report('Move or resize the cut slightly and try again.', true)
      return false
    }
    key = nextKey
    design = next
    report(!geometry.pieces ? 'All the paper was cut away. Undo a cut to restore it.' :
      geometry.detached ? geometry.detached + (geometry.detached === 1 ? ' loose scrap fell away.' : ' loose scraps fell away.') : '')
    refresh()
    options.onChange?.(design)
    return true
  }

  function commit(value: Design) {
    const next = normalize(value)
    if (same(design, next)) { editControls(); return false }
    const previous = design
    if (!apply(next)) { editControls(); return false }
    past.push(previous)
    if (past.length > 40) past.shift()
    future.length = 0
    editControls()
    return true
  }

  function travel(from: Design[], to: Design[]) {
    const next = from.at(-1)
    if (!next) return
    const previous = design
    if (!apply(next)) return
    from.pop()
    to.push(previous)
    editControls()
  }

  function mark(cut: Cut, isNew: boolean) {
    if (isNew && design.cuts.length >= maxCuts) {
      report('Remove a cut to make room for a new one.', true)
      return
    }
    const currentCut = normalize({ ...design, cuts: [cut] }).cuts[0]
    try {
      if (!currentCut || !hitsPaper(currentCut, design)) {
        report('Move the cutter so it overlaps the folded paper.', true)
        editControls()
        return
      }
    } catch {
      report('Move or resize the cut slightly and try again.', true)
      editControls()
      return
    }
    const previous = selected
    selected = currentCut.id
    if (commit({
      ...design, cuts: isNew ? [...design.cuts, currentCut] : design.cuts.map(cut => cut.id === currentCut.id ? currentCut : cut),
    })) {
      tool = 'select'
      editControls()
    } else {
      selected = previous
      editControls()
    }
  }

  function finishAnimation() {
    frame = 0
    current = target
    renderer.unfold(current)
    phaseLabel()
    if (target) {
      report(geometry.pieces ? 'Design unfolded.' : 'Undo a cut to restore some paper.', !geometry.pieces)
      container.dispatchEvent(new CustomEvent('new-year-paper:unfolded', {
        bubbles: true,
        composed: true,
        detail: { arms: design.arms, pieces: geometry.pieces, remaining: Math.round(geometry.remaining * 100) },
      }))
    }
  }

  function flip() {
    if (frame) cancelAnimationFrame(frame)
    target = target ? 0 : 1
    const from = current
    if (motion.matches || from === target) { finishAnimation(); return }
    const start = performance.now()
    const duration = Math.max(175, 970 * Math.abs(target - from))
    const tick = (time: number) => {
      const progress = limit((time - start) / duration, 0, 1)
      if (progress === 1) { finishAnimation(); return }
      current = from + (target - from) * (progress * progress * (3 - 2 * progress))
      renderer.unfold(current)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    phaseLabel()
  }

  for (const button of buttons) button.addEventListener('click', () => {
    tool = button.dataset.tool as Tool
    if (tool !== 'select') selected = ''
    report()
    editControls()
  }, listen)

  armPicker.addEventListener('change', () => commit({ ...design, arms: Number(armPicker.value) as Arms }), listen)
  edgePicker.addEventListener('change', () => commit({ ...design, edge: edgePicker.value as Edge }), listen)
  shadePicker.addEventListener('change', () => commit({ ...design, shade: shadePicker.value as Shade }), listen)
  presetPicker.addEventListener('change', () => {
    const preset = presets[Number(presetPicker.value) - 1]
    presetPicker.value = ''
    if (!preset) return
    selected = ''
    const { arms, edge, shade, cuts } = preset.design
    commit({ ...design, arms, edge, shade, cuts })
  }, listen)
  cutPicker.addEventListener('change', () => {
    selected = cutPicker.value
    if (selected) tool = 'select'
    editControls()
  }, listen)
  widthInput.addEventListener('change', () => {
    if (!Number.isFinite(widthInput.valueAsNumber)) { editControls(); return }
    const size = limit(widthInput.valueAsNumber, 1, 90)
    const cut = design.cuts.find(cut => cut.id === selected)
    if (cut) mark({ ...cut, width: size, height: limit(cut.height * size / cut.width, 1, 90) }, false)
    else { width = size; editControls() }
  }, listen)
  rotationInput.addEventListener('change', () => {
    if (!Number.isFinite(rotationInput.valueAsNumber)) { editControls(); return }
    const rotation = limit(rotationInput.valueAsNumber, -180, 180)
    const cut = design.cuts.find(cut => cut.id === selected)
    if (cut) mark({ ...cut, angle: rotation }, false)
    else { angle = rotation; editControls() }
  }, listen)

  function remove() {
    if (selected) commit({ ...design, cuts: design.cuts.filter(cut => cut.id !== selected) })
  }

  removeButton.addEventListener('click', remove, listen)
  undoButton.addEventListener('click', () => travel(past, future), listen)
  redoButton.addEventListener('click', () => travel(future, past), listen)
  foldButton.addEventListener('click', flip, listen)
  motion.addEventListener('change', () => { if (motion.matches && frame) { cancelAnimationFrame(frame); finishAnimation() } }, listen)

  folded.addEventListener('pointerdown', event => {
    if (event.button !== 0 || gesture) return
    folded.focus({ preventScroll: true })
    const point = renderer.foldPoint(event.clientX, event.clientY)
    if (tool === 'select') {
      const original = [...design.cuts].reverse().find(cut => contains(cutRing(cut, design.arms), point))
      selected = original?.id ?? ''
      editControls()
      if (!original) return
      gesture = { pointer: event.pointerId, from: point, to: point, original }
    } else {
      gesture = { pointer: event.pointerId, from: point, to: point }
      if (tool === 'draw') gesture.stroke = [point]
      else gesture.patch = createCut(tool, point[0], point[1] / foldScale(design.arms), width, angle)
    }
    renderer.toolPreview(selected, { cut: gesture.patch, stroke: gesture.stroke })
    folded.setPointerCapture(event.pointerId)
  }, listen)

  folded.addEventListener('pointermove', event => {
    const point = renderer.foldPoint(event.clientX, event.clientY)
    const vertical = foldScale(design.arms)
    if (!gesture) {
      if (brush && event.pointerType !== 'touch') renderer.toolPreview(selected, { cut: { ...brush, x: point[0], y: point[1] / vertical } })
      return
    }
    if (gesture.pointer !== event.pointerId) return
    const previous = gesture.to
    if (gesture.stroke) {
      if (gesture.stroke.length >= 400 || Math.hypot(previous[0] - point[0], previous[1] - point[1]) < 1.15) return
      gesture.stroke.push(point)
    } else if (gesture.original) {
      const old = gesture.original
      gesture.patch = { ...old, x: old.x + point[0] - gesture.from[0], y: old.y + (point[1] - gesture.from[1]) / vertical }
    } else if (gesture.patch) {
      gesture.patch = { ...gesture.patch, x: point[0], y: point[1] / vertical }
    }
    gesture.to = point
    renderer.toolPreview(selected, { cut: gesture.patch, stroke: gesture.stroke })
  }, listen)

  function release(event: PointerEvent, finish: boolean) {
    if (gesture?.pointer !== event.pointerId) return
    const ended = gesture
    gesture = undefined
    renderer.toolPreview(selected)
    if (!finish) return
    const cut = ended.stroke ? cutFromStroke(ended.stroke, design.arms) : ended.patch
    if (cut) mark(cut, !ended.original)
    else if (ended.stroke) report('Draw a larger loop to create a free cut.', true)
  }

  folded.addEventListener('pointerup', event => release(event, true), listen)
  folded.addEventListener('pointercancel', event => release(event, false), listen)
  folded.addEventListener('lostpointercapture', event => release(event, false), listen)
  folded.addEventListener('pointerleave', () => { if (!gesture) renderer.toolPreview(selected) }, listen)
  folded.addEventListener('keydown', event => {
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); remove(); return }
    if (event.key === 'Enter' && tool !== 'draw' && tool !== 'select') {
      event.preventDefault()
      mark(createCut(tool, 52, 0, width, angle), true)
      return
    }
    const offsets: Record<string, Point> = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    const direction = offsets[event.key]
    const cut = design.cuts.find(cut => cut.id === selected)
    if (direction && cut) {
      event.preventDefault()
      const step = event.shiftKey ? 3 : .8
      mark({ ...cut, x: cut.x + direction[0] * step, y: cut.y + direction[1] * step }, false)
    }
  }, listen)

  const slug = () => design.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'paper-snowflake'
  saveSvg.addEventListener('click', () => {
    if (geometry.pieces) download(new Blob([svgArtwork(design, geometry)], { type: 'image/svg+xml' }), slug() + '.svg')
  }, listen)
  savePng.addEventListener('click', () => {
    if (!geometry.pieces) return
    pngArtwork(design, geometry).toBlob(blob => { if (blob) download(blob, slug() + '.png') })
  }, listen)

  refresh()
  renderer.unfold(current)

  return {
    update(value: unknown) {
      const next = normalize(value)
      if (same(design, next)) return
      if (apply(next)) {
        past.length = future.length = 0
        editControls()
      }
    },
    destroy() {
      lifecycle.abort()
      renderer.destroy()
      if (frame) cancelAnimationFrame(frame)
      root.replaceChildren()
      delete container.dataset.newYearPaper
    },
  }
}
