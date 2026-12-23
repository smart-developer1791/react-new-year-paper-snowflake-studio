<div align="center">

# ❄️ New Year Paper Snowflake Studio

**Cut a folded sheet, unfold a snowflake, and bring it to your site**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Canvas](https://img.shields.io/badge/Canvas-2D-2854B3?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![MIT License](https://img.shields.io/badge/License-MIT-FDA181?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Highlights

- Work directly on a folded wedge with diamond, notch, punch, slot, and freehand cutters.
- Build five-, six-, or eight-arm patterns. Choose a paper shape and finish or start with a preset.
- Move, resize, rotate, and remove cuts. Undo and redo edits to the paper.
- Watch the design unfold by sectors and save editable SVG paths or a transparent 1200 × 1200 PNG.
- Share the complete workshop or a fold-and-unfold decoration as one website script. Save an editable project as JSON.

## ✂️ Work with the paper

1. Choose a pattern, arm count, edge, and paper finish. **Blank sheet** starts a fresh piece.
2. Choose a cutter and place it on the folded paper. Drag before releasing to position it. **Free cut** closes the loop drawn on the sheet when you release.
3. Use **Select** or **Cut to edit** to choose an existing cut. Drag it or use the arrow keys while the sheet has focus. Adjust **Width** and **Angle** in the tool tray. Enter places a selected shape tool at the centre of the wedge.
4. Choose **Fold paper** and **Unfold paper** to replay the release. Use **Save SVG** for the editable outline and holes, or **Save PNG** for the textured artwork.
5. In **Widget settings**, set the title, greeting, initial fold state, and whether visitors get the cutting tools.

The studio opens with the snowflake unfolded so the cut pattern is visible. The exported widget starts in the chosen fold state. The animation respects the visitor’s reduced-motion preference.

## 🧩 Add the workshop to a website

Choose **Export code → Download JS**, upload `new-year-paper-snowflake.js`, and paste its snippet where the workshop should appear.

```html
<div id="new-year-paper-snowflake"></div>
<script defer src="/assets/new-year-paper-snowflake.js"
  data-target="#new-year-paper-snowflake"></script>
```

Set **Script path or URL** to the uploaded file and use a distinct ID for each widget. The script includes the paper design, the runtime, and the surface texture. The widget uses Shadow DOM and responds to its container width.

The widget emits a bubbling event after it finishes unfolding. The event includes the arm count, the number of retained pieces, and the percentage of paper remaining.

```js
document.addEventListener('new-year-paper:unfolded', ({ detail }) => {
  console.log(detail.arms, detail.pieces, detail.remaining)
})
```

With a nonce-based Content Security Policy, set the nonce on the script tag to pass it to the widget stylesheet. The bundled surface is loaded as a data image.

## 🧪 Test the integration

- **Test embed** opens the current export on a plain HTML page inside the editor. Try the narrow container, the page controls, and the unfolding event.
- **Download test HTML** saves the same page with its script included. Open the file directly in a browser to test offline.
- Visit `/embed-demo.html` on the dev server or deployed site to try the default workshop.
- Run `npm test` to check fold symmetry, overlapping cuts, separated pieces, project files, and SVG output.

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Studio | React 19, TypeScript 5.9, Lucide React, CSS |
| Cutting | Polygon intersection, union, and difference with polygon-clipping |
| Artwork | Canvas 2D with cached paper surfaces and editable SVG paths |
| Widget | Standalone JavaScript, Shadow DOM, CSS container queries |
| Project files | Versioned JSON and browser localStorage |
| Build and tests | Vite 8, Node.js 24.14.0, Node.js test runner |
| Hosting | Netlify or Cloudflare Pages |

## 🧱 Architecture

The editor and standalone widget share the same cutting engine. It unions the cut shapes in one wedge, clips them to the paper, and reflects them around the full sheet before subtraction. Smaller separated scraps drop away. Tied main pieces stay together in the output so symmetric cuts preserve their symmetry. [Polygon-clipping documentation](https://github.com/mfogel/polygon-clipping)

The raster preview caches the folded and unfolded paper after an edit. During unfolding it draws those cached surfaces through hinged sector masks. The SVG export uses the retained polygon rings as editable path data.

```text
react-new-year-paper-snowflake-studio/
├── public/
│   ├── embed-demo.html
│   └── fonts/
├── src/
│   ├── paper/             # Cut geometry, paper rendering, and widget
│   ├── studio/            # JSON projects and standalone exports
│   ├── ui/                # Widget settings, project, export, and test dialogs
│   ├── App.tsx
│   └── index.css
├── tests/
├── netlify.toml
├── wrangler.jsonc
└── vite.config.ts
```

## 🚀 Local Development

Use the Node.js version in [.node-version](.node-version).

```bash
npm ci
npm run dev
```

`npm run build` checks TypeScript and generates `dist/`, including the studio, demo page, and standalone script. `npm run preview` serves the production output.

## 🌐 Deployment

### Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start)

Import the GitHub repository and select the production branch.

| Netlify setting | Value |
| --- | --- |
| Base directory | Leave blank for a standalone repository. Set `react-new-year-paper-snowflake-studio` for a nested project. |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Node.js | `24.14.0` from `.node-version` |

The repository includes [netlify.toml](netlify.toml). [Netlify Vite guide](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/)

### Cloudflare Pages

[![Deploy to Cloudflare Pages](https://img.shields.io/badge/Deploy_to_Cloudflare_Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://dash.cloudflare.com/?to=/:account/workers-and-pages)

Choose **Create application** → **Continue to Pages** → **Import an existing Git repository**, then select the repository and production branch.

| Pages setting | Value |
| --- | --- |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | Leave blank for a standalone repository. Set `react-new-year-paper-snowflake-studio` for a nested project. |

Choose **Save and Deploy**. The output directory is also configured in [wrangler.jsonc](wrangler.jsonc). [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)

## 🖼️ Artwork

The cutting mat was generated with the built-in ImageGen tool and saved as [cobalt-mat.webp](src/paper/cobalt-mat.webp). The workshop generates the snowflakes from their cut geometry.

<details>
<summary>Cutting mat prompt</summary>

> Generate a single wide, 3:2 photographic surface texture for an interactive paper snowflake workshop. Camera directly overhead, tightly cropped. The whole frame is one continuous sheet of rich ultramarine-to-deep-cobalt cold-pressed cotton artist's paper, with subtle short fibres and softly irregular, fine-grain tooth. Cool winter daylight falls broadly from the upper left and fades gently into a darker right edge. Keep the centre even and unobstructed with moderately deep saturated blue so fine white paper silhouettes stay crisp on it. Bleed texture to all four edges. Refined graphic-design material sample, real macro photography with fine detail and understated blue-on-blue tonality. No objects, snowflakes, paper cutouts, visible sheet borders, folds, table edges, hands, props, writing, illustrations, graphics, logos, or watermark.

</details>

## 📄 License

The code is [MIT](LICENSE). Dependency notices ship with the build and the standalone widget includes its runtime license notices. [Inter license](public/fonts/Inter-LICENSE)
