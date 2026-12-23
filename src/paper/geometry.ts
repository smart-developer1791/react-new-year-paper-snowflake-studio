import clipping, { type MultiPolygon, type Polygon, type Ring } from 'polygon-clipping'
import { cutId, foldScale, halfAngle, maxPoints, radius, vertex, type Arms, type Cut, type Design, type Edge, type Point } from './model.ts'

const tau = Math.PI * 2
const precise = (value: number) => Math.round(value * 1e7) / 1e7 || 0
const finish = ([x, y]: Point): Point => [precise(x), precise(y)]
export function rotate([x, y]: Point, angle: number): Point {
  const sin = Math.sin(angle)
  const cos = Math.cos(angle)
  return [x * cos - y * sin, x * sin + y * cos]
}

function rim(arms: Arms, edge: Edge) {
  const half = halfAngle(arms)
  if (edge === 'point') return [vertex(radius, -half), vertex(radius * .79, half)].map(finish)
  if (edge === 'bevel') return [vertex(radius * .9, -half), vertex(radius, -half * .43), vertex(radius * .84, half)].map(finish)
  return Array.from({ length: 11 }, (_, i) => finish(vertex(radius, -half + i * half / 5)))
}

export function foldedOutline(arms: Arms, edge: Edge): Ring {
  return [[0, 0], ...rim(arms, edge)]
}

function repeat(point: Point, index: number, arms: Arms): Point {
  const half = halfAngle(arms)
  const angle = index * half * 2
  const reflected: Point = [point[0], index % 2 ? -point[1] : point[1]]
  const direction = Math.atan2(reflected[1], reflected[0])
  // Place shared edges at the same angle after reflecting adjacent sectors.
  if (Math.abs(Math.abs(direction) - half) < 1e-8) {
    const axis = (index * 2 + Math.sign(direction) + arms * 4) % (arms * 4)
    return finish(vertex(Math.hypot(...reflected), axis * half))
  }
  return finish(rotate(reflected, angle))
}

export function openOutline(arms: Arms, edge: Edge): Ring {
  const wedge = rim(arms, edge)
  const points: Ring = []
  for (let i = 0; i < arms * 2; i++) {
    const order = i % 2 ? [...wedge].reverse() : wedge
    points.push(...order.slice(0, -1).map(point => repeat(point, i, arms)))
  }
  return points
}

function localRing(cut: Cut): Ring {
  const { width: w, height: h } = cut
  if (cut.shape === 'draw') return cut.points!.map(([x, y]) => [x * w, y * h])
  if (cut.shape === 'diamond') return [[-w / 2, 0], [0, -h / 2], [w / 2, 0], [0, h / 2]]
  if (cut.shape === 'notch') return [[-w / 2, -h / 2], [w / 2, -h / 2], [0, h / 2]]
  if (cut.shape === 'slot') {
    const [long, short] = [Math.max(w, h), Math.min(w, h)]
    const round = short / 2
    const offset = (long - short) / 2
    return Array.from({ length: 22 }, (_, i): Point => {
      const side = i < 11 ? 1 : -1
      const angle = -Math.PI / 2 + i % 11 * Math.PI / 10 + (side < 0 ? Math.PI : 0)
      const point: Point = [Math.cos(angle) * round + side * offset, Math.sin(angle) * round]
      return w >= h ? point : [-point[1], point[0]]
    })
  }
  return Array.from({ length: 24 }, (_, i): Point => [w * .5 * Math.cos(i * tau / 24), h * .5 * Math.sin(i * tau / 24)])
}

export function cutRing(cut: Cut, arms: Arms): Ring {
  const scale = foldScale(arms)
  return localRing(cut).map(point => {
    const [x, y] = rotate(point, cut.angle * Math.PI / 180)
    return finish([x + cut.x, (y + cut.y) * scale])
  })
}

export function contains(ring: Ring, [x, y]: Point) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[i]
    const [x1, y1] = ring[j]
    if ((y0 > y) !== (y1 > y) && x < (x1 - x0) * (y - y0) / (y1 - y0) + x0) inside = !inside
  }
  return inside
}

export function ringArea(ring: Ring) {
  return Math.abs(ring.reduce((area, [x, y], index) => {
    const [j, k] = ring[(index + 1) % ring.length]
    return area + x * k - j * y
  }, 0)) / 2
}

export const polygonArea = ([outer, ...holes]: Polygon) => ringArea(outer) - holes.reduce((sum, ring) => sum + ringArea(ring), 0)

export function hitsPaper(cut: Cut, design: Design) {
  return clipping.intersection([foldedOutline(design.arms, design.edge)], [cutRing(cut, design.arms)])
    .some(polygon => polygonArea(polygon) > .12)
}

export function cutFromStroke(stroke: Ring, arms: Arms): Cut | undefined {
  const stride = Math.max(1, Math.ceil(stroke.length / maxPoints))
  const scale = foldScale(arms)
  const sample = stroke.filter((_, i) => i % stride === 0).map(([x, y]): Point => [x, y / scale])
  if (sample.length < 3 || ringArea(sample) < 1.2) return
  const xs = sample.map(point => point[0])
  const ys = sample.map(point => point[1])
  const width = Math.max(...xs) - Math.min(...xs)
  const height = Math.max(...ys) - Math.min(...ys)
  if (width < 1 || height < 1 || width > 90 || height > 90) return
  const x = Math.min(...xs) + width / 2
  const y = Math.min(...ys) + height / 2
  return {
    id: cutId(), shape: 'draw', x, y, width, height, angle: 0,
    points: sample.map(([u, v]) => [(u - x) / width, (v - y) / height]),
  }
}

export function cutPaper(design: Design) {
  const { arms, edge, cuts } = design
  const wedge = foldedOutline(arms, edge)
  const stock = openOutline(arms, edge)
  const punches = cuts.map(cut => [cutRing(cut, arms)] as Polygon)
  const folded = clipping.difference([wedge], ...punches)
  const carved = punches.length ? clipping.intersection([wedge], clipping.union(punches[0], ...punches.slice(1))) : []
  const repeated: MultiPolygon = []
  for (let index = 0; index < arms * 2; index++) {
    for (const polygon of carved) repeated.push(polygon.map(ring => ring.map(point => repeat(point, index, arms))))
  }
  const result = clipping.difference([stock], ...repeated)
    .map(polygon => ({ polygon, area: polygonArea(polygon) }))
    .filter(piece => piece.area > .08)
    .sort((a, b) => b.area - a.area)
  const leading = result[0]?.area ?? 0
  // Retain equally large components together so a separated symmetric cut stays symmetric.
  const retained = result.filter(piece => piece.area >= leading * .999)
  return {
    wedge, folded, stock,
    open: retained.map(piece => piece.polygon),
    detached: result.length - retained.length,
    pieces: retained.length,
    remaining: retained.reduce((sum, piece) => sum + piece.area, 0) / ringArea(stock),
  }
}

export type PaperGeometry = ReturnType<typeof cutPaper>

export function pathData(shape: MultiPolygon) {
  return shape.flatMap(polygon => polygon.map(ring => ring.map(([x, y], index) =>
    (index === 0 ? 'M' : 'L') + Number(x.toFixed(5)) + ' ' + Number(y.toFixed(5)),
  ).join(' ') + ' Z')).join(' ')
}

