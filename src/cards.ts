import { validateSpec, type Spec } from '@json-render/core'
import { clean, escape } from './common.js'

const catalog = {
  Card: ['title', 'description'],
  Stack: [],
  Heading: ['text'],
  Text: ['text'],
  Badge: ['text'],
  Metric: ['label', 'value'],
  Progress: ['label', 'value'],
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function cards(source: string) {
  const data = JSON.parse(source)
  if (!record(data) || typeof data.root !== 'string' || !record(data.elements))
    throw Error('Expected a json-render spec with root and elements.')
  const elements = data.elements
  if (Object.keys(data).some((k) => !['root', 'elements'].includes(k)))
    throw Error('Only static root and elements are supported.')
  if (Object.keys(elements).length > 256) throw Error('Limit cards to 256 elements.')
  for (const [key, node] of Object.entries(elements)) {
    if (!record(node) || typeof node.type !== 'string' || !Object.hasOwn(catalog, node.type))
      throw Error(`Unknown component at ${key}. Try ${Object.keys(catalog).join(', ')}.`)
    const { type, props, children = [] } = node
    const fields: string[] = catalog[type as keyof typeof catalog]
    if (
      Object.keys(node).some((k) => !['type', 'props', 'children'].includes(k)) ||
      !record(props) ||
      Object.keys(props).some((k) => !fields.includes(k)) ||
      fields.some((k) =>
        k === 'value'
          ? !(typeof props.value === 'string' || Number.isFinite(props.value))
          : !(typeof props[k] === 'string' || (k === 'description' && props[k] === undefined)),
      ) ||
      !Array.isArray(children) ||
      children.some((k) => typeof k !== 'string' || !Object.hasOwn(elements, k)) ||
      (children.length && !['Card', 'Stack'].includes(type))
    )
      throw Error(`Invalid static ${type} at ${key}. Check props and child references.`)
    if (
      type === 'Progress' &&
      (typeof props.value !== 'number' || props.value < 0 || props.value > 100)
    )
      throw Error('Progress needs a number from 0 to 100.')
  }
  if (!Object.hasOwn(elements, data.root)) throw Error('Missing root element.')
  const spec: Spec = { root: data.root, elements: elements as Spec['elements'] }
  const seen = new Set<string>()
  const lines: string[] = []
  function visit(key: string, depth: number): string {
    if (depth > 24 || seen.has(key))
      throw Error('Expected a tree, up to 24 levels, without cycles or repeated children.')
    seen.add(key)
    const { type, props, children } = spec.elements[key]
    const { title, description, text, label, value } = props as Record<string, string>
    const line = (s: string) => lines.push('  '.repeat(depth) + clean(s))
    const body = () => (children ?? []).map((k) => visit(k, depth + 1)).join('')
    switch (type) {
      case 'Card':
        line('╭─ ' + title)
        if (description) line('│  ' + description)
        const content = body()
        line('╰──')
        return `<article><h2>${escape(title)}</h2><small>${escape(description ?? '')}</small>${content}</article>`
      case 'Stack':
        return `<section>${body()}</section>`
      case 'Metric':
        line(label + '   ' + value)
        return `<div class="metric">${escape(label)}<b>${escape(String(value))}</b></div>`
      case 'Progress':
        const filled = Math.round(Number(value) / 5)
        line(`${label}   ${'█'.repeat(filled)}${'░'.repeat(20 - filled)} ${value}%`)
        return `<label>${escape(label)} · ${value}%<progress max="100" value="${value}"></progress></label>`
      case 'Badge':
        line('[ ' + text + ' ]')
        return `<mark>${escape(text)}</mark>`
      case 'Heading':
        line('◆ ' + text)
        return `<h3>${escape(text)}</h3>`
      default:
        line(text)
        return `<p>${escape(text)}</p>`
    }
  }
  const rich = visit(spec.root, 0)
  if (seen.size !== Object.keys(elements).length) throw Error('Unreachable card elements.')
  const result = validateSpec(spec)
  if (!result.valid) throw Error(result.issues[0].message)
  return { terminal: lines.join('\n'), rich }
}
