import { createHash } from 'node:crypto'
import { escape, type View } from './common.js'

import { bars, name, tagline, cssTokens } from './brand.js'

const paper = `${cssTokens}
*{box-sizing:border-box}
body{color:var(--ink);background:var(--paper);margin:0;padding:clamp(20px,5vw,48px);font:16px/1.6 system-ui;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.14;letter-spacing:-.04em;margin:1em 0 .45em}
h1{font-size:clamp(32px,7vw,52px)}
h2{font-size:25px}body>:first-child,article>:first-child{margin-top:0}
small{font:600 12px/1.4 ui-monospace,monospace;letter-spacing:.08em;color:var(--muted)}
svg{display:block;margin:1em auto;max-width:100%;height:auto}
body.diagram{padding:12px;display:grid;min-height:100vh;place-items:center;background-image:radial-gradient(var(--line) .75px,transparent .8px);background-size:18px 18px}
.diagram svg{margin:0;width:100%;height:calc(100vh - 24px);min-height:320px}
table{width:100%;border-collapse:collapse;text-align:left}
th,td{padding:.45em;border-bottom:1px solid var(--line)}
th,code,pre,kbd{background:var(--canvas)}pre{padding:1em;overflow:auto}
hr{border:0;border-top:1px solid var(--line);margin:2em 0}
blockquote{margin:1.4em 0;border-left:3px solid var(--primary);padding-left:1em;color:var(--muted)}
article{border:1px solid var(--line);border-radius:12px;padding:7%}
mark{display:block;width:fit-content;background:var(--tint);color:var(--primary);border-radius:6px;padding:4px 12px;font-size:14px;margin:16px 0}
.metric{display:flex;align-items:center;justify-content:space-between;border-block:1px solid var(--line);margin:20px 0;padding:10px 0}
.metric b{font-size:28px}progress{display:block;width:100%;accent-color:var(--primary)}
`
const shell = `${cssTokens}
*{box-sizing:border-box}
body{margin:auto;max-width:1440px;padding:clamp(16px,3.6vw,56px);background:var(--canvas);color:var(--ink);font:15px system-ui}
header,nav,.bar,h1{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
h1{gap:12px;font-size:28px;letter-spacing:-1.4px;margin:0;line-height:1.2}
.wave{display:inline-flex;align-items:end;gap:2px;height:28px}
.wave i{width:5px;background:var(--primary)}
header p{padding-left:20px;border-left:1px solid var(--line);margin:0;color:var(--muted)}
button{font:600 14px system-ui;border:1px solid var(--line);border-radius:8px;padding:8px 12px;color:inherit;background:var(--paper);cursor:pointer}
#toggle{margin-left:auto;min-height:40px}
button:hover{background:var(--tint)}
:focus-visible{outline:3px solid var(--primary);outline-offset:3px}
.terminal :focus-visible{outline-color:var(--lavender);outline-offset:-3px}
nav{margin:32px 0 20px;gap:24px;border-bottom:1px solid var(--line)}
nav button{color:var(--muted);padding:12px 2px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent}
nav button:hover{color:var(--ink);background:transparent}
nav button[aria-pressed=true]{color:var(--primary);border-color:currentColor}
kbd{font:12px ui-monospace,monospace;color:var(--muted);margin-left:8px;border:1px solid var(--line);padding:2px 4px;border-radius:4px}
main{display:grid;grid-template-columns:1fr 1fr;gap:16px}
main.closed{grid-template-columns:1fr}
section{min-width:0;border-radius:12px;overflow:hidden;background:var(--paper);border:1px solid var(--line)}
.terminal{color:var(--chalk);background:var(--terminal);border-color:var(--terminal)}
.bar{height:60px;padding:0 20px;flex-wrap:nowrap;border-bottom:1px solid var(--line);font-size:14px}
.bar code{font:13px ui-monospace,monospace;color:var(--muted);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.terminal .bar{border-color:var(--rule)}
.bar b{margin-right:auto;display:flex;align-items:center;gap:10px}
.bar b:before{content:'◇';color:var(--primary);font:700 19px monospace}
.terminal b:before{content:'>_';font:600 15px monospace;color:var(--lavender)}
.bar button{color:var(--silver);font-size:13px;padding:6px 10px;border-color:var(--rule);background:transparent}
.bar button:hover{background:var(--rule)}
pre,iframe{display:block;margin:0;width:100%;height:clamp(400px,65vh,900px);border:0}
pre{padding:24px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.5 ui-monospace,Menlo,monospace}
pre.diagram{display:grid;place-items:safe center;white-space:pre;line-height:1.15}
footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--muted);margin-top:16px;font-size:13px}
[hidden]{display:none!important}
@media(max-width:800px){main{grid-template-columns:1fr}pre{height:auto;max-height:52vh}header kbd{display:none}
header p{width:100%;order:3;border:0;padding:0;font-size:14px}
h1{font-size:22px;gap:8px}.wave{height:22px}.wave i{width:4px}
#toggle{padding:6px 8px;font-size:13px}nav{margin:18px 0 12px;gap:14px}nav button{font-size:13px}}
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
<style>${paper}</style><body class="${view.format === 'mermaid' ? 'diagram' : ''}">${view.rich}</body></html>`
  return `<main ${index ? 'hidden' : ''}>
<section class="terminal"><div class="bar"><b>Terminal</b><button>View source</button></div>
<pre tabindex="0" class="${view.format === 'mermaid' ? 'diagram' : ''}">${escape(view.terminal)}</pre>
<pre tabindex="0" hidden>${escape(view.source)}</pre></section>
<section><div class="bar"><b>Preview</b><code>${escape(view.name)}</code></div>
<iframe title="Read-only preview" sandbox="" referrerpolicy="no-referrer" srcdoc="${escape(frame)}"></iframe></section>
</main>`
}

export function page(views: View[]) {
  const hash = createHash('sha256').update(controls).digest('base64')
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; frame-src 'self' about:; base-uri 'none'; form-action 'none'">
<title>${name} · Local preview</title><style>${shell}</style>
<body><header><h1><span class="wave" aria-hidden="true">${bars}</span>${name}</h1><p>${tagline}</p><button id="toggle" aria-expanded="true">Close preview <kbd>Esc</kbd></button></header>
<nav aria-label="Examples">${views.map((v, i) => `<button aria-pressed="${!i}">${{ markdown: 'Markdown', html: 'HTML', mermaid: 'Mermaid', 'json-render': 'json-render' }[v.format]}</button>`).join('')}</nav>
${views.map(pane).join('')}
<footer><span>Local only · Read-only snapshot</span><span>Close this tab anytime. Your terminal stays open.</span></footer>
<script>${controls}</script></body></html>\n`
}
