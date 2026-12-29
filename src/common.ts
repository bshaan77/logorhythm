export const formats = ['markdown', 'mermaid', 'json-render', 'html'] as const
export type Format = (typeof formats)[number]
export type Input = { name: string; source: string; format: Format }
export type View = Input & { terminal: string; rich: string }

// Remove control sequences (including hyperlinks and clipboard writes), then
// stray controls and directional overrides. Run again after decoding entities.
export function clean(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/(?:\x1b\]|\x9d)[^\x07\x1b\x9c]*(?:\x07|\x1b\\|\x9c)/g, '')
    .replace(/(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
}
export function escape(text: string) {
  return clean(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
