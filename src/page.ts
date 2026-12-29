import { createHash } from 'node:crypto'
import { escape, type View } from './common.js'

const paper = `
*{box-sizing:border-box}
body{color:#192f32;background:#fff;margin:0;padding:clamp(20px,5vw,48px);font:16px/1.6 system-ui;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.12;letter-spacing:-.04em;margin:1em 0 .45em}
h1{font:normal clamp(32px,7vw,52px)/1.05 Georgia,serif}
h2{font-size:25px}body>:first-child,article>:first-child{margin-top:0}
small{font:600 12px/1.4 ui-monospace,monospace;letter-spacing:.08em;color:#31645d}
svg{display:block;margin:1em auto;max-width:100%;height:auto}
table{width:100%;border-collapse:collapse;text-align:left}
th,td{padding:.45em;border-bottom:1px solid #d7dfdb}
th,code,pre,kbd{background:#eff5f2}pre{padding:1em;overflow:auto}
hr{border:none;border-top:1px solid #becdc8;margin:2em 0}
blockquote{margin:1.4em 0;border-left:3px solid #008974;padding-left:1em;color:#30645c}
article{border:1px solid #ccdcd6;border-radius:14px;padding:7%;box-shadow:0 8px 24px #243c3910}
mark{display:block;width:fit-content;background:#d0f6df;color:#15543c;border-radius:40px;padding:4px 12px;font-size:14px;margin:16px 0}
.metric{display:flex;align-items:center;justify-content:space-between;border-block:1px solid #dfe6e4;margin:20px 0;padding:10px 0}
.metric b{font-size:28px}progress{display:block;width:100%;accent-color:#007765}
`
const shell = `
*{box-sizing:border-box}
body{margin:auto;max-width:1440px;padding:3vw;background:#f2f3ed;color:#182f31;font:15px system-ui}
header,nav,.bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
h1{font-size:23px;letter-spacing:-1px;margin:0 auto 0 0}
h1 span{display:inline-block;background:#123f3b;color:#c2f88b;padding:4px 8px;border-radius:8px;font:700 18px monospace}
button{font:600 14px system-ui;border:1px solid #bdcbc6;border-radius:8px;padding:9px 14px;color:inherit;background:transparent;cursor:pointer}
button:hover{background:#dfe8df}button:focus-visible{outline:3px solid #ce6d0e;outline-offset:2px}
button[aria-pressed=true]{background:#17463f;color:white;border-color:#17463f}
nav{margin:26px 0 16px}kbd{font:12px monospace;border:1px solid #bdcbc6;padding:2px 4px;border-radius:4px}
main{display:grid;grid-template-columns:1fr 1fr;gap:16px}
main.closed{grid-template-columns:1fr}
section{min-width:0;border-radius:14px;overflow:hidden;background:white;border:1px solid #d3dcd5}
.terminal{color:#e3f0eb;background:#142627;border-color:#142627}
.bar{height:60px;padding:0 20px;border-bottom:1px solid #879b962f;font-size:14px}
.bar b{margin-right:auto}.bar button{padding:6px 10px;color:#bcf49a;border-color:#536563}
.bar button:hover{background:#304446}
pre,iframe{display:block;margin:0;width:100%;height:clamp(400px,65vh,900px);border:0}
pre{padding:24px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.45 ui-monospace,Menlo,monospace}
pre.diagram{white-space:pre;line-height:1.15}
footer{display:flex;justify-content:space-between;gap:1em;flex-wrap:wrap;color:#49605b;margin-top:16px;font-size:13px}
[hidden]{display:none!important}
@media(max-width:800px){main{grid-template-columns:1fr}pre{height:auto;max-height:50vh}header kbd{display:none}}
`
const controls = `
const toggle = document.querySelector('#toggle')
function preview(open){
  document.querySelectorAll('main').forEach(main=>{
    main.classList.toggle('closed',!open)
    main.lastElementChild.hidden=!open
  })
  toggle.innerHTML=open?'Close preview <kbd>Esc</kbd>':'Open preview'
  toggle.setAttribute('aria-expanded',String(open))
}
toggle.onclick=()=>preview(toggle.getAttribute('aria-expanded')!=='true')
document.addEventListener('keydown',e=>{if(e.key==='Escape')preview(false)})
const buttons=document.querySelectorAll('nav button')
buttons.forEach((button,index)=>button.onclick=()=>{
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  document.querySelectorAll('main').forEach((pane,i)=>pane.hidden=i!==index)
})
document.querySelectorAll('.terminal').forEach(el=>{
  const button=el.querySelector('button')
  const [terminal,source]=el.querySelectorAll('pre')
  button.onclick=()=>{
    terminal.hidden=!terminal.hidden
    source.hidden=!terminal.hidden
    el.querySelector('b').textContent=terminal.hidden?'Source':'Terminal'
    button.textContent=terminal.hidden?'Show terminal':'View source'
  }
})
`

function pane(view: View, index: number) {
  const frame = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${paper}</style><body>${view.rich}</body></html>`
  return `<main ${index ? 'hidden' : ''}>
<section class="terminal"><div class="bar"><b>Terminal</b><button>View source</button></div>
<pre tabindex="0" class="${view.format === 'mermaid' ? 'diagram' : ''}">${escape(view.terminal)}</pre>
<pre tabindex="0" hidden>${escape(view.source)}</pre></section>
<section><div class="bar"><b>Preview</b>${escape(view.name)}</div>
<iframe title="Read-only preview" sandbox="" referrerpolicy="no-referrer" srcdoc="${escape(frame)}"></iframe></section>
</main>`
}

export function page(views: View[]) {
  const hash = createHash('sha256').update(controls).digest('base64')
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; frame-src 'self' about:; base-uri 'none'; form-action 'none'">
<title>Paneprint · Local preview</title><style>${shell}</style>
<body><header><h1><span>&gt;_</span> Paneprint</h1><button id="toggle" aria-expanded="true">Close preview <kbd>Esc</kbd></button></header>
<nav aria-label="Examples">${views.map((v, i) => `<button aria-pressed="${!i}">${{ markdown: 'Markdown', html: 'HTML', mermaid: 'Mermaid', 'json-render': 'json-render' }[v.format]}</button>`).join('')}</nav>
${views.map(pane).join('')}
<footer><span>Local only · Read-only snapshot</span><span>Close this tab anytime. Your terminal stays open.</span></footer>
<script>${controls}</script></body></html>\n`
}
