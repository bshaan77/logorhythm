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
import { join, delimiter } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../', import.meta.url))
const bin = join(homedir(), '.local/bin')
const hosts = ['codex', 'claude']
function product(name) {
  const root = join(homedir(), '.local/share', name)
  const market = name + '-local'
  return {
    name,
    root,
    market,
    plugin: name + '@' + market,
    marker: join(root, '.' + name + '-install'),
    target: join(root, 'dist/cli.js'),
  }
}
const current = product('logorhythm')
const legacy = product('paneprint')
const { root, marker, target } = current
const aliases = [current.name, 'lr', legacy.name]
const stat = (path) => lstatSync(path, { throwIfNoEntry: false })
const owns = (path, app) => stat(path)?.isSymbolicLink() && readlinkSync(path) === app.target
const onPath = (name) =>
  (process.env.PATH ?? '').split(delimiter).some((dir) => existsSync(join(dir, name)))
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit', cwd: root })
const query = (host, ...args) =>
  JSON.parse(execFileSync(host, ['plugin', ...args, '--json'], { encoding: 'utf8' }))
const installed = (host, app) => {
  const result = query(host, 'list', ...(host === 'codex' ? ['--marketplace', app.market] : []))
  return (result.installed ?? result).find(
    (item) =>
      (item.pluginId ?? item.id) === app.plugin && (host !== 'claude' || item.scope === 'user'),
  )
}
function lookup(host, app) {
  const data = query(host, 'marketplace', 'list')
  const found = (data.marketplaces ?? data).find((item) => item.name === app.market)
  if (found && (found.root ?? found.path) !== app.root)
    throw Error('A different installation owns ' + app.market + ' in ' + host + '.')
  return !!found
}
function register(host, app) {
  if (!lookup(host, app)) run(host, 'plugin', 'marketplace', 'add', app.root)
  if (host === 'codex') run(host, 'plugin', 'add', app.plugin)
  else run(host, 'plugin', 'install', app.plugin, '--scope', 'user')
  if (!installed(host, app)?.enabled) throw Error('Check ' + host + ' plugin list.')
}
function remove(host, app) {
  if (!lookup(host, app)) return
  if (installed(host, app)) {
    if (host === 'codex') run(host, 'plugin', 'remove', app.plugin)
    else run(host, 'plugin', 'uninstall', app.plugin, '--scope', 'user')
  }
  run(host, 'plugin', 'marketplace', 'remove', app.market)
}
function build(available) {
  mkdirSync(join(homedir(), '.local/share'), { recursive: true })
  mkdirSync(root, { mode: 0o700 })
  writeFileSync(marker, JSON.stringify(available))
  for (const file of [
    'src',
    'tsconfig.json',
    'package.json',
    'package-lock.json',
    'examples',
    '.agents/plugins/marketplace.json',
    '.claude-plugin/marketplace.json',
    'plugins/logorhythm',
    'LICENSE',
    'README.md',
    'DESIGN.md',
    'docs/demo.png',
    'scripts/setup.mjs',
  ]) {
    cpSync(join(source, file), join(root, file), { recursive: true })
  }
  run('npm', 'ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund')
  run('npm', 'run', 'build')
  run('npm', 'prune', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund')
  run(target, '--version')
}
function install() {
  if (stat(root) || stat(join(bin, current.name)) || onPath(current.name))
    throw Error('Existing logorhythm path. Resolve the conflict before installing.')
  const available = hosts.filter((host) => spawnSync(host, ['--version']).status === 0)
  const oldCopy =
    stat(legacy.root)?.isDirectory() &&
    stat(legacy.marker)?.isFile() &&
    JSON.parse(readFileSync(join(legacy.root, 'package.json'), 'utf8')).name === legacy.name
  const oldLink = join(bin, legacy.name)
  const replace = oldCopy && owns(oldLink, legacy)
  const migrating = new Set()
  for (const host of available) {
    if (lookup(host, current)) throw Error(host + ' already knows this marketplace.')
    if (lookup(host, legacy)) {
      if (!oldCopy || !installed(host, legacy)?.enabled)
        throw Error(
          'Review the existing ' +
            legacy.plugin +
            ' registration in ' +
            host +
            ' before installing.',
        )
      migrating.add(host)
    }
  }
  if (
    replace &&
    JSON.parse(readFileSync(legacy.marker, 'utf8')).some((h) => !available.includes(h))
  )
    throw Error('Make the original agent CLIs available before migrating.')
  build(available)
  mkdirSync(bin, { recursive: true })
  symlinkSync(target, join(bin, current.name))
  for (const host of available) {
    // Retire one old registration at a time. Restore it if its replacement fails.
    try {
      if (migrating.has(host)) remove(host, legacy)
      register(host, current)
    } catch (error) {
      remove(host, current)
      if (migrating.has(host) && !installed(host, legacy)) register(host, legacy)
      throw error
    }
  }
  for (const name of aliases.slice(1)) {
    const path = join(bin, name)
    if (name === legacy.name && replace && owns(path, legacy)) unlinkSync(path)
    else if (stat(path) || onPath(name)) {
      console.log('Skipped occupied alias ' + name)
      continue
    }
    symlinkSync(target, path)
  }
  console.log(
    'Installed ' + join(bin, current.name) + '. Try logorhythm demo and start fresh sessions.',
  )
  for (const host of hosts)
    if (!available.includes(host)) console.log('Skipped unavailable CLI: ' + host)
  if (available.includes('codex'))
    console.log('Review /hooks > SessionStart > logorhythm and press t only if you trust it.')
}
function uninstall() {
  if (!stat(root)?.isDirectory() || !stat(marker)?.isFile()) throw Error('Unknown installation.')
  const registered = JSON.parse(readFileSync(marker, 'utf8'))
  for (const host of hosts) if (registered.includes(host)) remove(host, current)
  for (const name of aliases) {
    const path = join(bin, name)
    if (owns(path, current)) unlinkSync(path)
  }
  rmSync(root, { recursive: true })
  console.log('logorhythm removed. Restart your sessions.')
}
try {
  if (process.argv[2] === 'uninstall') uninstall()
  else if (process.argv[2] === 'install') install()
  else throw Error('Use node scripts/setup.mjs install or uninstall.')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
