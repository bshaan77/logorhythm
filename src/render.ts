import { Parser } from 'htmlparser2'
import { Marked } from 'marked'
import sanitize from 'sanitize-html'
import { randomUUID } from 'node:crypto'
import { cards } from './cards.js'
import { diagram } from './diagram.js'
import { clean, escape, type Input, type View } from './common.js'

const tags = (
  'article section aside header footer main div p h1 h2 h3 h4 h5 h6 ' +
  'strong b i em del s u sup sub small span blockquote code pre table thead tbody tfoot ' +
  'tr td th caption ul ol li dl dt dd br hr mark kbd time figure figcaption'
).split(' ')

function plain(html: string) {
  let output = ''
  let pre = false
  const lists: number[] = []
  const blocks = new Set(
    'p article div section header footer main blockquote table pre h1 h2 h3 h4 h5 h6 ul ol'.split(
      ' ',
    ),
  )
  const newline = () => {
    if (!output.endsWith('\n')) output += '\n'
  }
  new Parser({
    onopentag(tag) {
      if (blocks.has(tag) && !output.endsWith('› ')) newline()
      if (tag === 'pre') pre = true
      if (tag === 'br') output += '\n'
      if (tag === 'hr') output += '\n────────────────────\n'
      if (tag === 'ol' || tag === 'ul') lists.push(tag === 'ol' ? 1 : 0)
      if (tag === 'li') {
        newline()
        output +=
          '  '.repeat(Math.max(0, lists.length - 1)) +
          (lists.at(-1) ? lists[lists.length - 1]++ + '. ' : '• ')
      }
      if (tag === 'blockquote') output += '› '
      if (/^h[1-6]$/.test(tag)) output += '◆ '
    },
    ontext(text) {
      if (pre) output += text
      else if (text.trim() || !text.includes('\n')) output += text.replace(/\s+/g, ' ')
    },
    onclosetag(tag) {
      if (tag === 'pre') pre = false
      if (tag === 'ul' || tag === 'ol') lists.pop()
      if (tag === 'td' || tag === 'th') output += '  │  '
      if (tag === 'tr') output = output.replace(/  │  $/, '') + '\n'
      if (blocks.has(tag)) {
        newline()
        output += '\n'
      }
      if (['li', 'dt', 'dd', 'figcaption'].includes(tag)) newline()
    },
  }).end(html)
  return clean(output)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function document(input: Input, rich: boolean) {
  const diagrams = new Map<string, ReturnType<typeof diagram>>()
  const markdown = new Marked({
    renderer: {
      code({ text, lang }) {
        if (lang !== 'mermaid') return false
        const token = randomUUID()
        diagrams.set(token, diagram(text, rich))
        return '<pre>' + token + '</pre>'
      },
      checkbox({ checked }) {
        return checked ? '☑ ' : '☐ '
      },
      image({ text }) {
        return escape(text)
      },
    },
  })
  const html =
    input.format === 'markdown' ? markdown.parse(input.source, { async: false }) : input.source
  const safe = sanitize(html, {
    allowedTags: tags,
    allowedAttributes: {},
    nestingLimit: 48,
    nonTextTags: [
      'style',
      'script',
      'textarea',
      'option',
      'iframe',
      'object',
      'template',
      'svg',
      'math',
      'head',
      'noscript',
    ],
  })
  let terminal = plain(safe)
  let body = safe
  for (const [token, result] of diagrams) {
    terminal = terminal.replace(token, () => result.terminal)
    body = body.replace('<pre>' + token + '</pre>', () => result.rich)
  }
  return { terminal: terminal || '(No visible text)', rich: body }
}

export function render(input: Input, rich: boolean): View {
  switch (input.format) {
    case 'json-render':
      return { ...input, ...cards(input.source) }
    case 'mermaid':
      return { ...input, ...diagram(input.source, rich) }
    default:
      return { ...input, ...document(input, rich) }
  }
}
