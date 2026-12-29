// Run with Node from a checkout. Only host CLIs modify host settings.
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readlinkSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../', import.meta.url))
const root = join(homedir(), '.local/share/paneprint')
const binary = join(homedir(), '.local/bin/paneprint')
const target = join(root, 'dist/cli.js')
const marker = join(root, '.paneprint-install')
const market = 'paneprint-local'
const plugin = 'paneprint@' + market
const hosts = ['codex', 'claude']
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit', cwd: root })
const query = (host, ...args) =>
  JSON.parse(execFileSync(host, ['plugin', ...args, '--json'], { encoding: 'utf8' }))
const installed = (host) => {
  const result = query(host, 'list', ...(host === 'codex' ? ['--marketplace', market] : []))
  return (result.installed ?? result).some(
    (item) => (item.pluginId ?? item.id) === plugin && (host !== 'claude' || item.scope === 'user'),
  )
}
function lookup(host) {
  const data = query(host, 'marketplace', 'list')
  const found = (data.marketplaces ?? data).find((item) => item.name === market)
  if (found && (found.root ?? found.path) !== root)
    throw Error('A different installation owns ' + market + ' in ' + host + '.')
  return !!found
}

function install() {
  if (lstatSync(binary, { throwIfNoEntry: false }) || existsSync(root))
    throw Error('Existing Paneprint path. Uninstall it first.')
  const available = hosts.filter((host) => spawnSync(host, ['--version']).status === 0)
  for (const host of available)
    if (lookup(host)) throw Error(host + ' already knows this marketplace.')
  mkdirSync(join(homedir(), '.local/share'), { recursive: true })
  mkdirSync(root, { mode: 0o700 })
  writeFileSync(marker, JSON.stringify(available))
  for (const name of [
    'src',
    'tsconfig.json',
    'package.json',
    'package-lock.json',
    'examples',
    '.agents/plugins/marketplace.json',
    '.claude-plugin/marketplace.json',
    'plugins/paneprint',
    'LICENSE',
    'README.md',
    'scripts/setup.mjs',
  ]) {
    cpSync(join(source, name), join(root, name), { recursive: true })
  }
  run('npm', 'ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund')
  run('npm', 'run', 'build')
  run('npm', 'prune', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund')
  mkdirSync(join(homedir(), '.local/bin'), { recursive: true })
  symlinkSync(target, binary)
  run(binary, '--version')
  for (const host of available) {
    run(host, 'plugin', 'marketplace', 'add', root)
    if (host === 'codex') run(host, 'plugin', 'add', plugin)
    else run(host, 'plugin', 'install', plugin, '--scope', 'user')
    if (!lookup(host) || !installed(host)) throw Error('Check ' + host + ' plugin list.')
  }
  console.log('Installed ' + binary + '. Try paneprint demo and start fresh sessions.')
  for (const host of hosts)
    if (!available.includes(host)) console.log('Skipped unavailable CLI: ' + host)
  if (available.includes('codex'))
    console.log(
      'Codex exposes the implicit skill now. For startup guidance, review /hooks > SessionStart > Paneprint and press t only if you trust it.',
    )
}

function uninstall() {
  if (!lstatSync(root).isDirectory() || !existsSync(marker)) throw Error('Unknown installation.')
  const registered = JSON.parse(readFileSync(marker, 'utf8'))
  for (const host of hosts) {
    if (!registered.includes(host) || !lookup(host)) continue
    if (installed(host)) {
      if (host === 'codex') run(host, 'plugin', 'remove', plugin)
      else run(host, 'plugin', 'uninstall', plugin, '--scope', 'user')
    }
    run(host, 'plugin', 'marketplace', 'remove', market)
  }
  if (
    lstatSync(binary, { throwIfNoEntry: false })?.isSymbolicLink() &&
    readlinkSync(binary) === target
  )
    unlinkSync(binary)
  rmSync(root, { recursive: true })
  console.log('Paneprint removed. Restart your sessions.')
}

try {
  if (process.argv[2] === 'uninstall') uninstall()
  else if (process.argv[2] === 'install') install()
  else throw Error('Use node scripts/setup.mjs install or uninstall.')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
