import { parentPort, workerData } from 'node:worker_threads'
import { render } from './render.js'
import { page } from './page.js'
import type { Input } from './common.js'

const { inputs, mode }: { inputs: Input[]; mode: string } = workerData
const views = inputs.map((input) => render(input, mode !== 'terminal'))
const output =
  mode === 'svg'
    ? views[0].rich
    : mode === 'terminal'
      ? views
          .map((v) => (views.length > 1 ? '── ' + v.name + ' ──\n\n' : '') + v.terminal)
          .join('\n\n')
      : page(views)
parentPort!.postMessage(output)
