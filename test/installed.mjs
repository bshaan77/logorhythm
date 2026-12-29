// Opt in after installing both plugins. Hosts may run other configured startup
// hooks. Never submit a user turn or write a prompt or hook log to disk.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

function cli(cmd, ...args) {
  const { status, stdout } = spawnSync(cmd, args, {
    encoding: 'utf8',
    input: '',
    timeout: 30000,
    maxBuffer: 16 * 1024 * 1024,
  })
  assert.equal(status, 0, cmd + ' ' + args[0] + ' failed')
  return stdout
}
const id = 'logorhythm@logorhythm-local'
const skill = 'logorhythm:default-visual-preview'
assert.ok(
  JSON.parse(
    cli('codex', 'plugin', 'list', '--marketplace', 'logorhythm-local', '--json'),
  ).installed.some((p) => p.pluginId === id && p.enabled),
)
assert.ok(
  cli('codex', 'debug', 'prompt-input').includes(skill),
  'Missing implicit skill in Codex prompt',
)
console.log('Codex exposes ' + skill + ' in the initial prompt.')

const server = spawn('codex', ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'], timeout: 15000 })
try {
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]()
  async function request(id, method, params) {
    server.stdin.write(JSON.stringify({ id, method, params }) + '\n')
    while (true) {
      const { value, done } = await lines.next()
      if (done) throw Error('Codex app-server exited')
      const msg = JSON.parse(value)
      if (msg.id === id) return msg.result
    }
  }
  await request(1, 'initialize', {
    clientInfo: { name: 'logorhythm', version: '1' },
    capabilities: { experimentalApi: true },
  })
  server.stdin.write(JSON.stringify({ method: 'initialized' }) + '\n')
  const { data } = await request(2, 'hooks/list', {})
  const expected = JSON.parse(readFileSync('plugins/logorhythm/hooks/hooks.json', 'utf8')).hooks
    .SessionStart[0].hooks[0].command
  const relevant = data
    .flatMap((d) => d.hooks)
    .filter((h) => h.enabled && [id, 'paneprint@paneprint-local'].includes(h.pluginId))
  assert.equal(relevant.length, 1, 'Expected exactly one active preview hook')
  assert.equal(relevant[0].command, expected)
  const hook = data
    .flatMap((d) => d.hooks)
    .find((h) => h.pluginId === id && h.eventName === 'sessionStart')
  assert.ok(hook?.enabled && hook.command.includes('prefer the logorhythm'))
  console.log('Codex SessionStart trust status: ' + hook.trustStatus)
} finally {
  server.kill()
}

const claudePlugins = JSON.parse(cli('claude', 'plugin', 'list', '--json'))
assert.ok(!claudePlugins.some((p) => p.id === 'paneprint@paneprint-local' && p.enabled))
assert.ok(claudePlugins.some((p) => p.id === id && p.enabled && p.scope === 'user'))
assert.ok(cli('claude', 'plugin', 'details', id).includes('default-visual-preview'))
const events = cli(
  'claude',
  '-p',
  '--input-format',
  'stream-json',
  '--output-format',
  'stream-json',
  '--include-hook-events',
  '--verbose',
  '--no-session-persistence',
)
assert.ok(!events.includes('prefer the Paneprint default-visual-preview skill'))
assert.ok(
  events.includes('prefer the logorhythm default-visual-preview skill'),
  'Missing Claude startup context',
)
console.log('Claude Code loads the user skill and emits the default preview reminder at startup.')
