import { pathData, type PaperGeometry } from './geometry.ts'
import { halfAngle, papers, type Design } from './model.ts'

export const artworkExtent = 108

function xml(text: string) {
  return text.replace(/[<>&"']/g, match => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[match]!)
}

export function svgArtwork(design: Design, geometry: PaperGeometry) {
  const angle = -90 + halfAngle(design.arms) * 180 / Math.PI
  const description = design.greeting ? '  <desc>' + xml(design.greeting) + '</desc>\n' : ''
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-108 -108 216 216" role="img">\n' +
    '  <title>' + xml(design.title) + '</title>\n' + description +
    '  <path id="paper" transform="rotate(' + Number(angle.toFixed(5)) + ')" fill="' + papers[design.shade].paper +
    '" fill-rule="evenodd" d="' + pathData(geometry.open) + '"/>\n</svg>\n'
}
