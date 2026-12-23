import { cutPaper } from '../paper/geometry.ts'
import { armsList, defaultDesign, maxCuts, normalize, record, type Design } from '../paper/model.ts'

const kind = 'new-year-paper-snowflake'
const key = kind + '/draft/v1'

export function packProject(design: Design) {
  return JSON.stringify({ kind, version: 1, design: normalize(design) }, null, 2) + '\n'
}

export function unpackProject(source: string) {
  const project = record(JSON.parse(source))
  const settings = record(project.design)
  if (project.kind !== kind || project.version !== 1 || typeof settings.title !== 'string' || !settings.title.trim() ||
    !armsList.some(arms => arms === settings.arms) || !Array.isArray(settings.cuts) || settings.cuts.length > maxCuts) {
    throw new Error('Choose a Paper Snowflake Studio project JSON file.')
  }
  const design = normalize(settings)
  if (design.cuts.length !== settings.cuts.length) throw new Error('Check the project for incomplete cuts.')
  try { cutPaper(design) } catch { throw new Error('The project contains a cut that could not be traced.') }
  return design
}

export function readDraft() {
  try {
    const saved = localStorage.getItem(key)
    if (saved) return unpackProject(saved)
  } catch {
    return defaultDesign
  }
  return defaultDesign
}

export function saveDraft(design: Design) {
  try { localStorage.setItem(key, packProject(design)) } catch { /* The editor can work without browser storage. */ }
}
