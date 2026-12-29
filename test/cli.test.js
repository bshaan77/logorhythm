import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, symlinkSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function cli(args, input = '', success = true) {
  const { stdout, stderr, status } = spawnSync(process.execPath, ['dist/cli.js', ...args], {
    input,
    encoding: 'utf8',
    timeout: 12000,
  })
  assert.equal(status, success ? 0 : 1, stderr)
  assert.doesNotMatch(stdout + stderr, /[\x00-\x08\x0b-\x1f\x7f-\x9f\u202e]/)
  return success ? stdout : stderr
}
test('demo exercises all formats', () => {
  const demo = cli(['demo'])
  for (const label of [
    'Reshoot',
    'Print',
    'Archive',
    'Pacific light',
    '25%',
    'Field notes',
    'After the fog',
  ])
    assert.ok(demo.includes(label))
})
test('Markdown, nested diagrams, task lists, cards and pipes', () => {
  const md = cli([], '# Results\n- [x] Verified\n\n```mermaid\ngraph LR\nFetch-->Cache\n```')
  assert.match(md, /◆ Results/)
  assert.match(md, /☑/)
  assert.match(md, /Fetch.*►.*Cache/)
  assert.match(cli(['-'], readFileSync('examples/contact-sheet.json')), /█+░+ 25%/)
  assert.match(cli(['--format', 'markdown', '-'], '{Hello}'), /Hello/)
})
test('standalone SVG is inert and keeps labels', () => {
  const svg = cli(['--svg'], 'flowchart LR\nA[One]-->B[Two]')
  assert.match(svg, /^<svg .*viewBox=/)
  assert.match(svg, /One/)
  assert.match(svg, /Two/)
  assert.doesNotMatch(svg, /https:|@import|<style|href=|<script|foreignObject|\bon\w+=/i)
  assert.match(cli(['--svg', 'examples/field-notes.md'], '', false), /Mermaid/)
})
test('strip raw, entity-encoded and JSON control codes, including diagnostics', () => {
  assert.match(cli([], '<p>&#x1b;[2Jhello\x1b]52;c;AAAA\x07&#x202e;</p>'), /^hello\n$/)
  cli(
    [],
    JSON.stringify({
      root: 'a',
      elements: { a: { type: 'Text', props: { text: '\x1b[2J\u009b1m\u202eevil' } } },
    }),
  )
  cli(['--format', 'mermaid'], 'bad\x1b[31m', false)
})
test('HTML exports isolate markup, source stays escaped', () => {
  const html = cli(
    ['--html'],
    '<div onclick="evil()">Good</div><script>evil()</script><img src="https://invalid.test">',
  )
  assert.match(html, /sandbox=""/)
  assert.match(html, /script-src 'sha256-/)
  assert.doesNotMatch(html, /<img|<script>evil|<div onclick/i)
  assert.match(html, /&lt;script&gt;evil/)
})
test('reject cycles, unknown children, actions and invalid percentages', () => {
  for (const node of [
    { type: 'Stack', props: {}, children: ['a'] },
    { type: 'Card', props: { title: 'x' }, children: ['no'] },
    { type: 'Text', props: { text: 'x' }, on: { press: 'run' } },
    { type: 'Progress', props: { label: 'x', value: 130 } },
    { type: 'Text', props: { text: { $state: '/secret' } } },
  ])
    cli([], JSON.stringify({ root: 'a', elements: { a: node } }), false)
})
test('paths, media, non-files, limits and input errors', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'logorhythm test '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'a $(exit 1).md')
  writeFileSync(file, '# Test')
  assert.match(cli(['--', file]), /Test/)
  symlinkSync(file, join(dir, 'link'))
  for (const args of [
    [dir],
    [join(dir, 'link')],
    ['--open', file],
    ['--open', 'https://invalid.test/v.mp4'],
    ['--browser', '--html'],
    ['--format', 'xyz'],
    ['-', '-'],
    ['--', 'bad\nname'],
  ])
    cli(args, '', false)
  for (const input of ['', 'x'.repeat(524289), Buffer.from([255]), 'a\0b']) cli([], input, false)
  for (const ext of ['mp4', 'mp3', 'wav']) assert.match(cli(['clip.' + ext]), /--open/)
})
test('both plugins ship the same scoped, input-independent startup hook and implicit skill', () => {
  const read = (file) => readFileSync('plugins/logorhythm/' + file, 'utf8')
  assert.deepEqual(JSON.parse(read('plugin.json')), JSON.parse(read('.claude-plugin/plugin.json')))
  const hooks = JSON.parse(read('hooks/hooks.json')).hooks
  assert.deepEqual(Object.keys(hooks), ['SessionStart'])
  const { command } = hooks.SessionStart[0].hooks[0]
  assert.match(command, /^printf '%s\\n' '[^']+'$/)
  const { hookSpecificOutput: ctx } = JSON.parse(
    execFileSync('/bin/sh', ['-c', command], { input: 'private snippet' }),
  )
  assert.equal(ctx.hookEventName, 'SessionStart')
  assert.doesNotMatch(ctx.additionalContext, /private snippet/)
  assert.match(
    ctx.additionalContext,
    /by default.*visible reply.*ordinary prose.*explicitly requested/,
  )
  assert.match(
    read('skills/default-visual-preview/agents/openai.yaml'),
    /allow_implicit_invocation: true/,
  )
  assert.match(read('skills/default-visual-preview/SKILL.md'), /actual terminal result/)
})
test('single-line Mermaid with compact and labeled arrows', () => {
  assert.match(cli([], 'graph LR; A[One]-->B[Two]; B -->|Yes| C[Three]'), /One.*Two.*Yes.*Three/)
})
test('only explicit launches pass a single absolute path, snapshot stays private', async (t) => {
  const { statSync, readdirSync } = await import('node:fs')
  const dir = mkdtempSync(join(tmpdir(), 'logorhythm launch '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const launch = (...args) => {
    const output = execFileSync(
      process.execPath,
      ['--import', './test/launch.mjs', 'dist/cli.js', ...args],
      { encoding: 'utf8', env: { ...process.env, TMPDIR: dir } },
    )
    const call = JSON.parse(output.split('\n')[0])
    assert.equal(call.command, process.platform === 'darwin' ? '/usr/bin/open' : 'xdg-open')
    assert.equal(call.args.length, 1)
    return call.args[0]
  }
  for (const name of ['a $(exit 1).mp4', 'audio sample.wav']) {
    const file = join(dir, name)
    writeFileSync(file, '')
    assert.equal(launch('--open', '--', file), file)
  }
  const snapshot = launch('demo', '--browser')
  assert.ok(snapshot.startsWith(dir + '/logorhythm-'))
  assert.equal(statSync(snapshot).mode & 0o777, 0o600)
  assert.match(readFileSync(snapshot, 'utf8'), /Pacific light/)
  assert.equal(readdirSync(dir).length, 3)
})
