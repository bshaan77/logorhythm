import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { mark, name, palette, tagline, signature } from '../dist/brand.js'

const read = (file) => readFileSync(file, 'utf8')
const run = (args, input = '') =>
  execFileSync(process.execPath, ['dist/cli.js', ...args], { input, encoding: 'utf8' })
test('design tokens, brand and package metadata agree across surfaces', () => {
  assert.equal(name, 'logorhythm')
  assert.equal(mark, '▁▃▆█▅▂')
  assert.equal(tagline, 'Give your terminal a visual language.')
  const design = read('DESIGN.md')
  for (const [token, hex] of Object.entries(palette))
    assert.ok(design.includes('  ' + token + ': "' + hex + '"'), token)
  for (const content of [design, read('README.md'), run(['--help']), run(['demo'])]) {
    for (const part of [name, mark, tagline]) assert.ok(content.includes(part), part)
  }
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.version, run(['--version']).trim())
  for (const command of [name, 'lr', 'paneprint']) assert.equal(pkg.bin[command], 'dist/cli.js')
  for (const manifest of ['plugin.json', '.claude-plugin/plugin.json']) {
    const plugin = JSON.parse(read('plugins/logorhythm/' + manifest))
    assert.equal(plugin.name, name)
    assert.equal(plugin.version, pkg.version)
    assert.equal(plugin.homepage, 'https://github.com/bshaan77/logorhythm')
  }
})
test('only help and demo carry a signature, including when input contains old names', () => {
  const input = 'paneprint, lr, logorhythm, and ▁▃▆█▅▂\n'
  assert.equal(run([], input), input)
  assert.equal(run(['-'], input), input)
  assert.equal(run(['--format', 'markdown'], '# Title'), '◆ Title\n')
  assert.doesNotMatch(run(['examples/field-notes.md']), /logorhythm|▁▃▆█▅▂|\x1b/)
  assert.doesNotMatch(run(['--svg', 'examples/pipeline.mmd']), /logorhythm|▁▃▆█▅▂|\x1b/)
  assert.ok(run(['--svg', 'examples/pipeline.mmd']).includes(palette.primary))
  assert.ok(run(['demo']).startsWith(signature(false)))
  assert.match(signature(true), /^\x1b\[38;2;[0-9;]+m▁▃▆█▅▂\x1b\[39m  logorhythm/)
})
