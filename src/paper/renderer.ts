import { artworkExtent as extent } from './artwork'
import { cutRing, pathData, type PaperGeometry } from './geometry'
import { halfAngle, limit, papers, radius, vertex, type Arms, type Cut, type Design, type Point } from './model'

type Pen = CanvasRenderingContext2D
type Preview = { cut?: Cut; stroke?: Point[] }
const span = extent * 2
const surfaceSize = 512

function trace(points: Point[]) {
  const path = new Path2D()
  points.forEach(([x, y], i) => { if (i === 0) path.moveTo(x, y); else path.lineTo(x, y) })
  if (points.length > 2) path.closePath()
  return path
}

function drawStock(path: Path2D, design: Design, size: number, opened: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const scale = size / span
  ctx.setTransform(scale, 0, 0, scale, size / 2, size / 2)
  const colors = papers[design.shade]
  ctx.save()
  ctx.clip(path, 'evenodd')
  const gradient = ctx.createLinearGradient(-90, -110, 106, 92)
  gradient.addColorStop(0, colors.light)
  gradient.addColorStop(.59, colors.paper)
  gradient.addColorStop(1, colors.edge)
  ctx.fillStyle = gradient
  ctx.fillRect(-extent, -extent, span, span)

  if (opened) {
    const half = halfAngle(design.arms)
    for (let i = 0; i < design.arms * 2; i++) {
      const start = i * 2 * half - half
      const [x, y] = vertex(111, start)
      const [u, v] = vertex(111, start + 2 * half)
      ctx.globalAlpha = i % 2 ? .11 : .23
      ctx.fillStyle = i % 2 ? colors.tone : colors.light
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(x, y)
      ctx.lineTo(u, v)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = i % 2 ? colors.tone : '#ffffff'
      ctx.globalAlpha = .24
      ctx.lineWidth = .4
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
  }

  let seed = 41
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  for (let i = 0; i < 4650; i++) {
    ctx.fillStyle = i % 3 ? colors.tone : '#fffdf8'
    ctx.globalAlpha = .035 + noise() * .11
    ctx.fillRect(noise() * span - extent, noise() * span - extent, .16 + noise() * .45, .11 + noise() * .14)
  }
  ctx.restore()
  ctx.strokeStyle = colors.edge
  ctx.globalAlpha = .58
  ctx.lineWidth = .27
  ctx.stroke(path)
  return canvas
}

export function pngArtwork(design: Design, geometry: PaperGeometry) {
  const size = 1200
  const source = drawStock(new Path2D(pathData(geometry.open)), design, size, true)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const pen = canvas.getContext('2d')!
  pen.translate(size / 2, size / 2)
  pen.rotate(-Math.PI / 2 + halfAngle(design.arms))
  pen.drawImage(source, -size / 2, -size / 2)
  return canvas
}

function watchCanvas(canvas: HTMLCanvasElement, render: () => void) {
  const pen = canvas.getContext('2d')!
  const geometry = { width: 0, height: 0, dpr: 1 }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 1.8)
    if (!width || !height || (geometry.width === width && geometry.height === height && geometry.dpr === dpr)) return
    geometry.width = width
    geometry.height = height
    geometry.dpr = dpr
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    render()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  return {
    begin() {
      const { width, height, dpr } = geometry
      pen.setTransform(dpr, 0, 0, dpr, 0, 0)
      pen.clearRect(0, 0, width, height)
      return { pen, width, height }
    },
    get geometry() { return geometry },
    resize,
    destroy() { observer.disconnect() },
  }
}

function wedgeClip(arms: Arms, index: number) {
  const half = halfAngle(arms)
  const axis = half * (index * 2 - 1)
  return trace([[0, 0], vertex(145, axis), vertex(145, axis + 2 * half)])
}

function foldMetrics(width: number, height: number) {
  return { x: width * .51, y: height * .83, scale: Math.min(width * .86, height * .70) / radius }
}

export function createPaperRenderer(foldCanvas: HTMLCanvasElement, openCanvas: HTMLCanvasElement) {
  let design: Design | undefined
  let geometry: PaperGeometry | undefined
  let foldSheet: HTMLCanvasElement | undefined
  let openSheet: HTMLCanvasElement | undefined
  let sectorClips: Path2D[] = []
  let selection: string | undefined
  let preview: Preview | undefined
  let progress = 1
  const folded = watchCanvas(foldCanvas, drawFolded)
  const opened = watchCanvas(openCanvas, drawOpened)

  function sheet(pen: Pen, image: HTMLCanvasElement, depth = 1) {
    pen.shadowColor = '#071638b9'
    pen.shadowBlur = 12 * depth
    pen.shadowOffsetY = 5 * depth
    pen.drawImage(image, -extent, -extent, span, span)
    pen.shadowColor = 'transparent'
    pen.shadowBlur = pen.shadowOffsetY = 0
  }

  function drawFolded() {
    if (!design || !geometry || !foldSheet) return
    const { pen, width, height } = folded.begin()
    const { x, y, scale } = foldMetrics(width, height)
    if (!scale) return
    const colors = papers[design.shade]
    pen.save()
    pen.translate(x, y)
    pen.scale(scale, scale)
    pen.rotate(-Math.PI / 2)
    const paper = trace(geometry.wedge)
    pen.strokeStyle = '#b7cffd'
    pen.lineWidth = .47
    pen.globalAlpha = .6
    pen.setLineDash([2.4, 2.4])
    pen.stroke(paper)
    pen.setLineDash([])
    pen.globalAlpha = 1
    pen.save()
    pen.translate(1.7, 1.7)
    pen.globalAlpha = .46
    sheet(pen, foldSheet, .7)
    pen.restore()
    sheet(pen, foldSheet)
    pen.strokeStyle = colors.tone
    pen.lineWidth = .22
    pen.setLineDash([2, 1.9])
    pen.globalAlpha = .62
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.lineTo(geometry.wedge[1][0] * .83, 0)
    pen.stroke()
    pen.setLineDash([])
    pen.globalAlpha = 1

    const cut = preview?.cut ?? design.cuts.find(cut => cut.id === selection)
    if (cut) {
      const path = trace(cutRing(cut, design.arms))
      pen.fillStyle = '#db40242a'
      pen.fill(path)
      pen.strokeStyle = '#ffae88'
      pen.lineWidth = .68
      pen.setLineDash(preview?.cut ? [2, 1.2] : [])
      pen.stroke(path)
      pen.setLineDash([])
    }
    if (preview?.stroke?.length) {
      const path = trace(preview.stroke)
      pen.fillStyle = '#ef8b4b42'
      pen.fill(path)
      pen.strokeStyle = '#ffe0bc'
      pen.lineWidth = .68
      pen.setLineDash([2.15, 1.15])
      pen.stroke(path)
      pen.setLineDash([])
    }
    pen.restore()
  }

  function drawOpened() {
    if (!design || !openSheet || !foldSheet) return
    const { pen, width, height } = opened.begin()
    const scale = Math.min(width, height) * .435 / radius
    if (!scale) return
    pen.save()
    pen.translate(width * .5, height * .51)
    pen.scale(scale, scale)
    pen.rotate(-Math.PI / 2 + halfAngle(design.arms))
    if (progress === 1) {
      sheet(pen, openSheet, 1.45)
    } else if (progress === 0) {
      sheet(pen, foldSheet, 1.1)
    } else {
      const total = sectorClips.length
      const half = halfAngle(design.arms)
      for (let i = 0; i < total; i++) {
        const opening = i === 0 ? 1 : limit((progress * total - i + 1) / 1.32, 0, 1)
        if (!opening) continue
        const edge = half * (i * 2 - 1)
        pen.save()
        if (opening < 1) {
          pen.rotate(edge)
          pen.scale(1, Math.sin(Math.PI * opening / 2))
          pen.rotate(-edge)
          pen.globalAlpha = .48 + opening * .52
        }
        pen.clip(sectorClips[i])
        pen.drawImage(openSheet, -extent, -extent, span, span)
        pen.restore()
      }
    }
    pen.restore()
  }

  return {
    update(next: Design, shape: PaperGeometry) {
      if (geometry !== shape || design?.shade !== next.shade) {
        foldSheet = drawStock(new Path2D(pathData(shape.folded)), next, surfaceSize, false)
        openSheet = drawStock(new Path2D(pathData(shape.open)), next, surfaceSize, true)
        sectorClips = Array.from({ length: next.arms * 2 }, (_, index) => wedgeClip(next.arms, index))
      }
      design = next
      geometry = shape
      folded.resize()
      opened.resize()
      drawFolded()
      drawOpened()
    },
    toolPreview(id?: string, next?: Preview) { selection = id; preview = next; drawFolded() },
    unfold(value: number) { progress = value; drawOpened() },
    foldPoint(clientX: number, clientY: number): Point {
      const bounds = foldCanvas.getBoundingClientRect()
      const { x, y, scale } = foldMetrics(bounds.width, bounds.height)
      return [(y - clientY + bounds.top) / scale, (clientX - bounds.left - x) / scale]
    },
    destroy() { folded.destroy(); opened.destroy() },
  }
}
