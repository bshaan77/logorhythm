// Keep these portable values aligned with DESIGN.md. No I/O or browser dependencies.
export const name = 'logorhythm'
export const mark = '▁▃▆█▅▂'
export const tagline = 'Give your terminal a visual language.'
export const palette = {
  primary: '#6334eb',
  lavender: '#b69aff',
  tint: '#f1edff',
  ink: '#16161a',
  muted: '#606069',
  canvas: '#f7f7f8',
  paper: '#ffffff',
  line: '#dedee3',
  terminal: '#141417',
  rule: '#38383f',
  silver: '#babac4',
  chalk: '#f5f5f7',
}
export const cssTokens =
  ':root{' +
  Object.entries(palette)
    .map(([key, value]) => '--' + key + ':' + value)
    .join(';') +
  '}'

// Only the built-in mark can receive ANSI styling. Never color user content.
export function signature(color: boolean) {
  const rgb = palette.lavender
    .slice(1)
    .match(/../g)!
    .map((pair) => parseInt(pair, 16))
    .join(';')
  const logo = color ? '\x1b[38;2;' + rgb + 'm' + mark + '\x1b[39m' : mark
  return logo + '  ' + name + '\n' + tagline
}

// Use CSS rectangles in the browser so fallback fonts cannot change the rhythm.
export const bars = [...mark]
  .map((c) => '<i style="height:' + (c.charCodeAt(0) - 0x2580) * 12.5 + '%"></i>')
  .join('')
