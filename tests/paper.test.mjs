import assert from 'node:assert/strict'
import { test } from 'node:test'
import { svgArtwork } from '../src/paper/artwork.ts'
import { contains, cutFromStroke, cutPaper, foldedOutline, openOutline, ringArea, rotate } from '../src/paper/geometry.ts'
import { armsList, defaultDesign, foldScale, normalize, presets } from '../src/paper/model.ts'
import { embedSnippet, testPage } from '../src/studio/export.ts'
import { packProject, unpackProject } from '../src/studio/project.ts'

const blank = presets.at(-1).design
const cut = { id: 'one', shape: 'diamond', x: 52, y: 1, width: 20, height: 7, angle: 12 }

test('the unfolded outline has the exact area of all its mirrored sectors', () => {
  for (const arms of armsList) {
    for (const edge of ['round', 'point', 'bevel']) {
      const foldedArea = ringArea(foldedOutline(arms, edge))
      const openArea = ringArea(openOutline(arms, edge))
      assert.ok(Math.abs(foldedArea * arms * 2 - openArea) < .001)
      const shape = cutPaper({ ...blank, arms, edge })
      assert.equal(shape.open.length, 1)
      assert.ok(Math.abs(shape.remaining - 1) < 1e-8)
    }
  }
})

test('a cut crossing a fold has the same result under radial rotation', () => {
  for (const arms of armsList) {
    const design = { ...blank, arms, cuts: [cut, { ...cut, id: 'edge', shape: 'notch', x: 65, y: 17, height: 17, angle: 180 }] }
    const shape = cutPaper(design)
    const onPaper = point => shape.open.some(([outside, ...holes]) =>
      contains(outside, point) && !holes.some(hole => contains(hole, point)),
    )
    let removed = 0
    for (let x = 25; x < 97; x += 2.71) {
      for (let y = -24; y < 25; y += 2.53) {
        const present = onPaper([x, y])
        assert.equal(onPaper(rotate([x, y], Math.PI * 2 / arms)), present)
        if (!present) removed++
      }
    }
    assert.ok(removed > 0)
    assert.equal(onPaper([cut.x, cut.y * foldScale(arms)]), false)
  }
})

test('overlapping punches only remove a region once', () => {
  const a = cutPaper({ ...blank, cuts: [cut] })
  const b = cutPaper({ ...blank, cuts: [cut, { ...cut, id: 'overlapping-cut' }] })
  const c = cutPaper({ ...blank, cuts: [cut, { ...cut, id: 'offset-cut', x: 57 }] })
  assert.ok(a.remaining < 1)
  assert.equal(a.remaining, b.remaining)
  assert.ok(c.remaining < b.remaining)
})

test('a radial cut drops a separated scrap and keeps the larger paper piece', () => {
  const design = { ...blank, cuts: [{ ...cut, shape: 'slot', x: 62, y: 0, width: 5, height: 62, angle: 0 }] }
  const shape = cutPaper(design)
  assert.equal(shape.pieces, 1)
  assert.equal(shape.detached, 1)
  assert.ok(shape.remaining > .35 && shape.remaining < .75)
})

test('a free cut stays editable and survives a project round-trip', () => {
  const stroke = [[41, -2], [48, -5], [56, -2], [52, 4], [46, 6], [41, -2]]
  const drawn = cutFromStroke(stroke, 6)
  assert.equal(drawn.shape, 'draw')
  assert.ok(drawn.points.length >= 3)
  assert.equal(cutFromStroke([[40, 0], [42, 0], [43, 0]], 6), undefined)
  const design = { ...defaultDesign, cuts: [drawn, cut] }
  assert.deepEqual(unpackProject(packProject(design)), normalize(design))
  assert.throws(() => unpackProject('{}'), /project JSON/)
})

test('every preset has usable paper and downloadable vector paths', () => {
  for (const { design } of presets) {
    const shape = cutPaper(design)
    assert.equal(shape.pieces, 1)
    assert.ok(shape.remaining > .5)
    assert.match(svgArtwork(design, shape), /<path id="paper".+fill-rule="evenodd" d="M/)
  }
  const design = { ...defaultDesign, title: 'Winter <paper> & stars' }
  const svg = svgArtwork(design, cutPaper(design))
  assert.match(svg, /<title>Winter &lt;paper&gt; &amp; stars<\/title>/)
  assert.doesNotMatch(svg, /<image|data:/)
  assert.match(embedSnippet('/assets/snowflake.js?v=1&season=1', 'our-paper'), /v=1&amp;season=1" data-target="#our-paper"/)
  assert.throws(() => embedSnippet('/assets/snowflake.js', 'id with spaces'), /element ID/)
  assert.match(testPage('window.ready=true'), /<script data-target="#paper-mount">window.ready=true<\/script>/)
})
