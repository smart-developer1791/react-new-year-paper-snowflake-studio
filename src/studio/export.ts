import { scriptFile, startMarker } from '../paper/integration.ts'
import { normalize, type Design } from '../paper/model.ts'

export const scriptPath = '/assets/' + scriptFile
export const targetId = 'new-year-paper-snowflake'

export function embedSnippet(source: string, id: string) {
  const path = source.trim()
  if (!path || /[\s"'<>\\]/.test(path) || /^[#?]/.test(path)) {
    throw new Error('Enter a script path or an HTTP(S) URL.')
  }
  let url: URL
  try { url = new URL(path, 'https://example.invalid/') } catch { throw new Error('The script address is invalid.') }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Use an HTTP(S) URL or a relative path.')
  if (!/^[a-zA-Z][\w-]{0,69}$/.test(id)) throw new Error('Start the element ID with a letter and use only letters, numbers, dashes, or underscores.')
  return '<div id="' + id + '"></div>\n<script defer src="' + path.replace(/&/g, '&amp;') + '" data-target="#' + id + '"></script>'
}

export async function makeScript(design: Design) {
  const response = await fetch(import.meta.env.BASE_URL + scriptFile)
  if (!response.ok) throw new Error('The snowflake runtime could not be loaded.')
  const runtime = (await response.text()).trimEnd()
  const marker = runtime.lastIndexOf(startMarker)
  if (marker === -1 || !runtime.endsWith(');')) throw new Error('The snowflake runtime is incomplete.')
  const settings = JSON.stringify(normalize(design)).replace(/</g, '\\u003c')
  return runtime.slice(0, marker) + startMarker + settings + ');\n'
}

export function download(text: string, mime: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function testPage(script: string) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Paper snowflake embed test</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; color: #24292c; background: #e9eee9; font: 16px/1.5 system-ui, sans-serif; }
    main { max-width: 930px; margin: auto; padding: 18px 12px 30px; }
    h1 { margin: 0 0 6px; font-size: 1.25rem; }
    details { margin: 10px 0; }
    summary { cursor: pointer; }
    #narrow:checked ~ #paper-mount { max-width: 360px; margin-inline: auto; }
  </style>
</head>
<body>
  <main>
    <h1>Paper snowflake embed test</h1>
    <input id="narrow" type="checkbox">
    <label for="narrow">Use a narrow container</label>
    <details><summary>Test a control on the host page</summary><p>This section belongs to the host page.</p></details>
    <div id="paper-mount"></div>
    <p id="host-result" role="status">Waiting for the paper to unfold.</p>
  </main>
  <script>
    document.addEventListener('new-year-paper:unfolded', function (event) {
      document.getElementById('host-result').textContent = 'The host received a snowflake with ' + event.detail.arms + ' arms.';
    });
  </script>
  <script data-target="#paper-mount">${script.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>`
}
