import mat from './cobalt-mat.webp?inline'

export const workshopStyles = `
  :host { all: initial; display: block; min-width: 0; color-scheme: light; }
  *, *::before, *::after { box-sizing: border-box; }
  .workshop {
    container: paper-shop / inline-size;
    color: #17264a;
    font: 400 .9375rem / 1.4 system-ui, sans-serif;
  }
  .workshop-header { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin: 0 0 13px; }
  .workshop-header h2 { margin: 0; font: 800 clamp(1.7rem, 5cqi, 3.2rem) / 1.05 system-ui, sans-serif; letter-spacing: -.062em; overflow-wrap: anywhere; }
  .workshop-header p { margin: 6px 0 0; color: #455778; }
  button, select, input { font: inherit; }
  button, select { cursor: pointer; }
  button:focus-visible, select:focus-visible, input:focus-visible, canvas:focus-visible { outline: 2px solid #e34f28; outline-offset: 3px; }
  .sheet-controls, .tool-group, .edit-options, .design-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .sheet-controls { justify-content: end; }
  .sheet-controls select, .tool-button, .edit-options select, .edit-options input {
    color: #17264a; background: #fffdfa; border: 1px solid #c0cde0; border-radius: 6px;
    min-height: 36px; padding: 5px 8px; min-width: 0; font-size: .875rem; font-weight: 630;
  }
  .tool-button:hover:not(:disabled), select:hover { border-color: #4670bc; background: #f1f5fe; }
  button:disabled { cursor: default; opacity: .53; }
  .tool-button[aria-pressed="true"], .tool-button.primary { background: #1c4db9; color: #fff; border-color: #1c4db9; }
  .tool-button.primary:hover:not(:disabled) { background: #2a5bca; }
  .tool-button[aria-pressed="true"]:hover { background: #2a5bca; }
  .bench {
    display: grid;
    grid-template-columns: minmax(0, .66fr) minmax(0, 1fr);
    overflow: hidden;
    color: #f5f8ff;
    background: #12398e url("${mat}") center / cover;
    border: 1px solid #153675;
    border-radius: 12px;
    box-shadow: 0 12px 27px #142a562e;
  }
  .bench.read-only { grid-template-columns: minmax(0, 1fr); }
  .panel { position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; min-width: 0; }
  .fold-panel { border-inline-end: 1px dashed #d1e2ff75; background: #11337124; }
  .sheet-heading {
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 5px;
    padding: 11px 15px 0; min-height: 38px; color: #f8fbff; font-weight: 730; font-size: .88rem;
  }
  .sheet-heading span { font-size: .77rem; color: #dae7ff; font-weight: 540; }
  .surface {
    position: relative;
    height: clamp(267px, 33vw, 474px);
    isolation: isolate;
    min-width: 0;
  }
  .surface::before {
    content: "";
    position: absolute;
    inset: 3px 11px 1px;
    z-index: -1;
    background: radial-gradient(ellipse at 42% 42%, #b4e3ff25 0%, transparent 66%);
  }
  .fold-surface {
    background:
      linear-gradient(90deg, #c9e6ff10 1px, transparent 1px),
      linear-gradient(0deg, #c9e6ff10 1px, transparent 1px);
    background-size: 19px 19px;
    mask-image: linear-gradient(0deg, transparent, #000 8%, #000 94%, transparent);
  }
  .surface canvas { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
  .fold-canvas { cursor: crosshair; touch-action: none; }
  .fold-canvas[data-tool="select"] { cursor: grab; }
  .fold-canvas:active { cursor: grabbing; }
  .fold-canvas:focus-visible { outline-offset: -3px; }
  .panel-footer { display: flex; align-items: end; min-height: 49px; padding: 5px 13px 10px; }
  .design-actions { justify-content: center; width: 100%; }
  .design-actions button { min-height: 35px; border-color: #a7c7ff9a; color: #fff; background: #183576; }
  .design-actions button:not(:disabled):hover { background: #264ba3; }
  .design-actions .fold-toggle { background: #f9f1da; border-color: #f9f1da; color: #242f48; }
  .design-actions .fold-toggle:hover:not(:disabled) { background: #fffaf0; }
  .paper-note { font-size: .84rem; color: #edf5ff; max-width: 49ch; }
  .desk { display: grid; gap: 7px; padding: 8px; margin-bottom: 10px; background: #f9fcff; border: 1px solid #c9d6ec; border-radius: 8px; }
  .desk-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; justify-content: space-between; }
  .desk-row.edit-options { justify-content: start; }
  .tool-button[data-tool="draw"] { padding-inline: 9px; }
  .edit-options label { display: inline-flex; gap: 5px; align-items: center; font-size: .84rem; font-weight: 650; color: #33486d; }
  .edit-options input { width: 58px; padding-inline: 5px; }
  .edit-options select { max-width: 140px; }
  .desk .icon-button { min-width: 36px; text-align: center; padding-inline: 6px; }
  .desk .delete-cut { color: #a13a2c; }
  .status-note { min-height: 21px; margin: 8px 0 0; color: #455778; font-size: .85rem; }
  .status-note[data-alert="true"] { color: #862e20; }
  .sr { position: absolute; overflow: hidden; width: 1px; height: 1px; clip-path: inset(50%); white-space: nowrap; }
  [hidden] { display: none !important; }
  @container paper-shop (max-width: 780px) {
    .sheet-controls { justify-content: start; }
    .workshop-header { align-items: start; flex-direction: column; gap: 8px; }
    .surface { height: clamp(234px, 40vw, 420px); }
    .fold-panel { border-inline-end-width: 1px; }
    .desk-row { justify-content: start; }
  }
  @container paper-shop (max-width: 560px) {
    .bench { grid-template-columns: minmax(0, 1fr); }
    .fold-panel { border-inline-end: 0; border-bottom: 1px dashed #ccdfff7c; }
    .fold-panel .surface { height: 211px; }
    .surface { height: clamp(230px, 80cqi, 370px); }
    .sheet-heading, .panel-footer { padding-inline: 10px; }
    .sheet-heading { min-height: 34px; padding-top: 7px; }
    .panel-footer { min-height: 39px; }
    .desk-row { row-gap: 6px; }
    .tool-group, .edit-options, .sheet-controls { gap: 5px; }
    .sheet-controls select, .tool-button { padding-inline: 7px; }
  }
`
