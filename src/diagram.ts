import { Parser } from 'htmlparser2'
import { renderMermaidASCII, renderMermaidSVG } from 'beautiful-mermaid'
import { clean, escape } from './common.js'

import { palette as p } from './brand.js'

const colors: Record<string, string> = {
  bg: p.paper,
  fg: p.ink,
  _arrow: p.primary,
  _line: p.muted,
  '_node-fill': p.tint,
  '_node-stroke': p.primary,
  _text: p.ink,
  '_text-sec': p.ink,
  '_text-muted': p.muted,
  '_text-faint': p.muted,
  '_group-fill': p.paper,
  '_group-hdr': p.canvas,
  '_inner-stroke': p.line,
  '_key-badge': p.tint,
}

// Rebuild the geometry, discarding embedded CSS, external fonts, event
// handlers, links and foreign content even for standalone SVG exports.
function geometry(raw: string) {
  const tags = new Set(
    'svg defs g marker path rect circle line polygon polyline ellipse text tspan title desc'.split(
      ' ',
    ),
  )
  const attrs = new Set(
    (
      'viewBox width height x y x1 y1 x2 y2 d points cx cy r rx ry dy dx refX refY markerWidth markerHeight orient ' +
      'transform stroke-width stroke-dasharray stroke-linejoin stroke-linecap text-anchor dominant-baseline font-weight font-size opacity fill-opacity stroke-opacity'
    ).split(' '),
  )
  let result = ''
  let skip = 0
  const parser = new Parser(
    {
      onopentag(tag, attributes) {
        if (skip || !tags.has(tag)) {
          skip++
          return
        }
        result +=
          tag === 'svg'
            ? '<svg xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif"'
            : '<' + tag
        for (let [key, val] of Object.entries(attributes)) {
          if (key === 'fill' || key === 'stroke') {
            val = val.replace(/^var\(--([\w-]+)\)$/, (_, name) => colors[name] ?? colors.fg)
            if (!/^(?:#[a-f0-9]{3,8}|none|transparent|[a-z]+)$/i.test(val)) continue
          } else if (key === 'id') {
            if (!/^[\w-]+$/.test(val)) continue
          } else if (key === 'marker-end' || key === 'marker-start') {
            if (!/^url\(#[\w-]+\)$/.test(val)) continue
          } else if (!attrs.has(key)) continue
          result += ` ${key}="${escape(val)}"`
        }
        result += '>'
      },
      ontext(text) {
        if (!skip) result += escape(text)
      },
      onclosetag(tag) {
        if (skip) skip--
        else result += '</' + tag + '>'
      },
    },
    { xmlMode: true },
  )
  parser.end(raw)
  if (!result.startsWith('<svg ') || !result.trimEnd().endsWith('</svg>'))
    throw Error('Invalid diagram output.')
  return result
}

export function diagram(input: string, rich: boolean) {
  let text = input.trim()
  if (Buffer.byteLength(text) > 16384) throw Error('Limit Mermaid diagrams to 16 KiB.')
  if (/^(graph|flowchart)\s/i.test(text)) {
    // beautiful-mermaid expects line breaks and a space before each edge.
    text = text.replace(
      /"[^"]*"|\[[^\]]*\]|\|[^|\n]*\||;|(?:-->|==>|-\.->)[ \t]*/g,
      (match, offset, source) => {
        if (match === ';') return '\n'
        if (!/^[-=]/.test(match)) return match
        return ' ' + match.trim() + (source[offset + match.length] === '|' ? '' : ' ')
      },
    )
  } else if (!/^(sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram)\b/i.test(text)) {
    throw Error('Expected a Mermaid flowchart, sequence, state, class or ER diagram.')
  }
  if (text.split('\n').length > 200) throw Error('Limit Mermaid diagrams to 200 lines.')
  const terminal = clean(renderMermaidASCII(text, { colorMode: 'none', paddingY: 3 }))
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trimEnd()
  if (!terminal.trim()) throw Error('No visible diagram. Check the Mermaid syntax.')
  return { terminal, rich: rich ? geometry(renderMermaidSVG(text)) : '' }
}
