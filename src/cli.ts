#!/usr/bin/env node
import { constants } from 'node:fs'
import { open, lstat, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { Worker } from 'node:worker_threads'
import { basename, extname, resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { clean, formats, type Format, type Input } from './common.js'

const help = `Paneprint · local, read-only previews

  paneprint demo [--browser]
  paneprint [--format TYPE] [--browser | --html | --svg] FILE
  paneprint --open MEDIA

Use - or pipe stdin instead of FILE. Types: markdown, mermaid, json-render, html.
  --browser   Open a private, temporary HTML snapshot in your default browser
  --html      Write a standalone preview page to stdout
  --svg       Write a standalone Mermaid SVG to stdout
  --open      Open local MP4 or audio in its default app
  --          End options before a filename starting with a dash
  -h, --help  Show this help
  --version   Print the version

No pager. Esc in the page controls hides the preview. Close the tab to leave.
Browser snapshots remain in the temporary directory until removed.`

const media = new Set([
  '.mp4',
  '.m4v',
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.aac',
  '.flac',
  '.opus',
  '.aiff',
])
const extensions: Record<string, Format> = {
  '.md': 'markdown',
  '.markdown': 'markdown',
  '.mmd': 'mermaid',
  '.mermaid': 'mermaid',
  '.json': 'json-render',
  '.html': 'html',
  '.htm': 'html',
}

function detect(name: string, source: string): Format {
  if (extensions[extname(name).toLowerCase()]) return extensions[extname(name).toLowerCase()]
  const start = source.trimStart()
  if (/^(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(-v2)?|erDiagram)\s/i.test(start))
    return 'mermaid'
  if (/^\{/.test(start)) return 'json-render'
  if (/^<(?:!doctype\s|[a-z][\w-]*[\s>])/i.test(start)) return 'html'
  return 'markdown'
}

const limit = 512 * 1024
async function read(file: string | undefined, format?: Format): Promise<Input> {
  const name = file ? basename(file) : 'stdin'
  const handle = file
    ? await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    : undefined
  const chunks: Buffer[] = []
  try {
    if (handle) {
      const stat = await handle.stat()
      if (!stat.isFile()) throw Error('Choose a regular file.')
      if (stat.size > limit) throw Error('Input exceeds 512 KiB.')
    }
    let size = 0
    for await (const chunk of handle?.createReadStream({ autoClose: false }) ?? process.stdin) {
      if ((size += chunk.length) > limit) throw Error('Input exceeds 512 KiB.')
      chunks.push(chunk)
    }
  } finally {
    await handle?.close()
  }
  const source = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
  if (source.includes('\0')) throw Error('Expected UTF-8 text, found binary data.')
  if (!source.trim()) throw Error('Empty input. Try paneprint demo.')
  return { name: clean(name), source: clean(source), format: format ?? detect(name, source) }
}

async function launch(path: string) {
  const cmd = process.platform === 'darwin' ? '/usr/bin/open' : 'xdg-open'
  try {
    await promisify(execFile)(cmd, [path])
  } catch {
    throw Error(
      'Cannot open the default app. Check file associations or export a page with --html.',
    )
  }
}

function run(inputs: Input[], mode: string): Promise<string> {
  return new Promise((accept, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), {
      workerData: { inputs, mode },
      resourceLimits: { maxOldGenerationSizeMb: 192 },
    })
    const timer = setTimeout(() => {
      reject(Error('Render timed out. Try a smaller input.'))
      void worker.terminate()
    }, 8000)
    worker.once('message', accept)
    worker.once('error', reject)
    worker.once('exit', (code) => {
      clearTimeout(timer)
      if (code) reject(Error('Rendering stopped. Try a simpler input.'))
    })
  })
}

async function main(args: string[]) {
  let mode = 'terminal',
    literal = false,
    file: string | undefined,
    format: Format | undefined
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!literal && arg === '--') {
      literal = true
      continue
    }
    if (!literal && arg.startsWith('-') && arg !== '-') {
      if (arg === '--help' || arg === '-h') return console.log(help)
      if (arg === '--version') return console.log('1.0.0')
      if (arg === '--format') {
        format = args[++i] as Format
        if (!formats.includes(format)) throw Error('Choose --format ' + formats.join(', '))
      } else if (['--browser', '--html', '--svg', '--open'].includes(arg)) {
        if (mode !== 'terminal') throw Error('Choose one output mode.')
        mode = arg.slice(2)
      } else throw Error('Unknown option. Try paneprint --help.')
    } else {
      if (file !== undefined) throw Error('Choose one file or - for stdin.')
      file = arg
    }
  }
  if (file === undefined && process.stdin.isTTY) return console.log(help)
  const demo = file === 'demo' && !literal
  const path = !demo && file && file !== '-' ? resolve(file) : undefined
  if (path && /[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(path))
    throw Error('Unsafe characters in filename.')
  const isMedia = path && media.has(extname(path).toLowerCase())
  if (mode === 'open') {
    if (!path || !isMedia || format || !(await lstat(path)).isFile())
      throw Error('Use --open with a regular local MP4 or audio file.')
    return launch(path)
  }
  if (isMedia)
    return console.log('Media file. Use paneprint --open with this path to launch its default app.')
  if (demo && format) throw Error('Choose a single input with --format.')
  const inputs = demo
    ? await Promise.all(
        ['pipeline.mmd', 'contact-sheet.json', 'field-notes.md', 'invitation.html'].map((name) =>
          read(fileURLToPath(new URL('../examples/' + name, import.meta.url))),
        ),
      )
    : [await read(path, format)]
  if (mode === 'svg' && (demo || inputs[0].format !== 'mermaid'))
    throw Error('--svg requires one Mermaid diagram.')
  const output = await run(inputs, mode)
  if (mode === 'browser') {
    const directory = await mkdtemp(join(tmpdir(), 'paneprint-'))
    const snapshot = join(directory, 'preview.html')
    try {
      await writeFile(snapshot, output, { mode: 0o600, flag: 'wx' })
      await launch(snapshot)
    } catch (error) {
      await rm(directory, { recursive: true, force: true })
      throw error
    }
    console.log(
      'Opened ' +
        pathToFileURL(snapshot).href +
        '\nClose the tab anytime. Delete the snapshot when finished.',
    )
  } else {
    process.stdout.write(clean(output).trimEnd() + '\n')
    if (demo && mode === 'terminal')
      console.log('\nTry paneprint demo --browser for a side-by-side preview.')
  }
}

process.stdout.on('error', (error) => {
  if (error.code !== 'EPIPE') throw error
})
main(process.argv.slice(2)).catch((error) => {
  console.error('paneprint: ' + clean(String(error.message)).replace(/\s+/g, ' ').slice(0, 240))
  process.exitCode = 1
})
