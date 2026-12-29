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
          .map((view, index) => {
            if (views.length === 1) return view.terminal
            const format = {
              mermaid: 'Mermaid',
              markdown: 'Markdown',
              html: 'HTML',
              'json-render': 'json-render',
            }[view.format]
            return `0${index + 1}  ${format}  /  ${view.name}\n\n${view.terminal}`
          })
          .join('\n\n')
      : page(views)
parentPort!.postMessage(output)
