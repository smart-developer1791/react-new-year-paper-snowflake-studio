export type Point = [number, number]
export const armsList = [5, 6, 8] as const
export const edges = { round: 'Round', point: 'Pointed', bevel: 'Beveled' } as const
export const papers = {
  linen: { label: 'Cotton', light: '#fffaf0', paper: '#f5ecdb', edge: '#d3c3a9', tone: '#8c795f' },
  ice: { label: 'Ice blue', light: '#f0fdff', paper: '#bcedf6', edge: '#80bfd1', tone: '#448199' },
  copper: { label: 'Copper foil', light: '#ffe5ae', paper: '#edaa6d', edge: '#a65e40', tone: '#96523b' },
  berry: { label: 'Cranberry', light: '#ffcfbc', paper: '#e57d73', edge: '#aa4849', tone: '#8f353a' },
} as const
export const shapes = { diamond: 'Diamond', notch: 'V-notch', punch: 'Punch', slot: 'Slot', draw: 'Free cut' } as const
export type Arms = typeof armsList[number]
export type Edge = keyof typeof edges
export type Shade = keyof typeof papers
export type Shape = keyof typeof shapes
export type Tool = 'select' | Shape
export type Cut = {
  id: string
  shape: Shape
  x: number
  y: number
  width: number
  height: number
  angle: number
  points?: Point[]
}
export type Design = {
  title: string
  greeting: string
  arms: Arms
  edge: Edge
  shade: Shade
  cuts: Cut[]
  interactive: boolean
  startOpen: boolean
}

export const radius = 100
export const maxCuts = 24
export const maxPoints = 54
export const halfAngle = (arms: Arms) => Math.PI / (arms * 2)
export const foldScale = (arms: Arms) => Math.tan(halfAngle(arms)) / Math.tan(halfAngle(6))
export const limit = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const vertex = (r: number, angle: number): Point => [r * Math.cos(angle), r * Math.sin(angle)]

const initialCuts: [Shape, number, number, number, number, number][] = [
  ['diamond', 19, 0, 12, 4.7, 0],
  ['diamond', 37, 0, 16, 8.5, 0],
  ['slot', 55, -2.5, 18, 5.2, 23],
  ['notch', 46, -13.1, 16, 11, 12],
  ['notch', 57, 14.5, 23, 15, 195],
  ['notch', 72, -20.1, 27, 21, 17],
  ['diamond', 73, .5, 18, 7.5, 5],
  ['notch', 84, 18, 26, 17, -153],
  ['diamond', 91, -13, 14, 7.5, -12],
]

function cutsOf(data: typeof initialCuts): Cut[] {
  return data.map(([shape, x, y, width, height, angle], index) => ({ id: 'cut-' + (index + 1), shape, x, y, width, height, angle }))
}

export const defaultDesign: Design = {
  title: 'Paper Snowflake Workshop',
  greeting: 'A little snow for the new year',
  arms: 6,
  edge: 'point',
  shade: 'linen',
  cuts: cutsOf(initialCuts),
  interactive: true,
  startOpen: true,
}

export const presets: { label: string; design: Design }[] = [
  { label: 'Alpine lace', design: defaultDesign },
  { label: 'Fir branches', design: {
    ...defaultDesign, shade: 'ice', edge: 'bevel',
    cuts: cutsOf([
      ['punch', 15, 0, 5, 4.5, 0], ['diamond', 36, 0, 18, 7.7, 0],
      ['notch', 40, -11, 17, 15, 18], ['notch', 47, 13, 23, 16, 195],
      ['notch', 61, -16.9, 21, 19, 18], ['notch', 68, 18, 28, 17, 195],
      ['notch', 83, -23.5, 23, 21, 15], ['punch', 73, -2, 7, 5.5, 5],
      ['slot', 89, 11, 13, 4.5, 31],
    ]),
  } },
  { label: 'Midnight stars', design: {
    ...defaultDesign, arms: 8, shade: 'copper', edge: 'point',
    cuts: cutsOf([
      ['diamond', 12, 0, 14, 5.5, 0], ['notch', 34, -9.5, 13, 11, 25],
      ['diamond', 46, 0, 19, 10.1, 0], ['notch', 55, 16, 29, 21, 201],
      ['slot', 66, -4.5, 23, 4, 17], ['notch', 80, -23, 34, 20, 15],
      ['punch', 83, 7, 8, 7.5, 0], ['diamond', 92, -15, 15, 7, -15],
    ]),
  } },
  { label: 'Blank sheet', design: { ...defaultDesign, edge: 'round', cuts: [] } },
]

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function keyOf<T extends object>(table: T, key: unknown): key is keyof T {
  return typeof key === 'string' && Object.hasOwn(table, key)
}

function text(value: unknown, fallback: string, length: number) {
  return typeof value === 'string' ? Array.from(value.replace(/\s+/gu, ' ').trim()).slice(0, length).join('') || fallback : fallback
}

function number(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) ? limit(value, min, max) : fallback
}

export function normalize(value: unknown): Design {
  const data = record(value)
  const seen = new Set<string>()
  const cuts = (Array.isArray(data.cuts) ? data.cuts : defaultDesign.cuts).slice(0, maxCuts).flatMap((raw, index): Cut[] => {
    const item = record(raw)
    if (!keyOf(shapes, item.shape)) return []
    const fallback = 'cut-' + (index + 1)
    let id = typeof item.id === 'string' && /^[a-z0-9][a-z0-9-]{0,59}$/i.test(item.id) ? item.id : fallback
    for (let suffix = 2; seen.has(id); suffix++) id = fallback + '-' + suffix
    const points = item.shape === 'draw' && Array.isArray(item.points) ? item.points.slice(0, maxPoints).flatMap((point: unknown): Point[] =>
      Array.isArray(point) && point.length === 2 && point.every(value => typeof value === 'number' && Number.isFinite(value))
        ? [[limit(point[0], -.6, .6), limit(point[1], -.6, .6)]] : [],
    ) : undefined
    if (item.shape === 'draw' && (!points || points.length < 3)) return []
    seen.add(id)
    return [{
      id, shape: item.shape, x: number(item.x, 50, -30, 124), y: number(item.y, 0, -55, 55),
      width: number(item.width, 16, 1, 90), height: number(item.height, 9, 1, 90),
      angle: number(item.angle, 0, -180, 180), ...(points ? { points } : {}),
    }]
  })
  return {
    title: text(data.title, defaultDesign.title, 64),
    greeting: typeof data.greeting === 'string' ? text(data.greeting, '', 100) : defaultDesign.greeting,
    arms: armsList.find(value => value === data.arms) ?? 6,
    edge: keyOf(edges, data.edge) ? data.edge : defaultDesign.edge,
    shade: keyOf(papers, data.shade) ? data.shade : defaultDesign.shade,
    cuts,
    interactive: data.interactive !== false,
    startOpen: data.startOpen !== false,
  }
}

export function createCut(shape: Exclude<Shape, 'draw'>, x: number, y: number, size: number, angle: number): Cut {
  const ratio = { diamond: .52, notch: .75, punch: 1, slot: .27 }[shape]
  return { id: cutId(), shape, x, y, width: size, height: size * ratio, angle }
}

export function cutId() {
  return 'cut-' + Array.from(crypto.getRandomValues(new Uint32Array(2)), part => part.toString(36)).join('-')
}
