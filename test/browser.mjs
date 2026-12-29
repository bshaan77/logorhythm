// Optional offline check against an installed Chrome.
import { palette, mark, name, tagline } from '../dist/brand.js'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome' })
const dir = mkdtempSync(join(tmpdir(), 'logorhythm-browser-'))
try {
  const page = await browser.newPage({ viewport: { width: 1150, height: 920 } })
  page.setDefaultTimeout(3000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.route(/^https?:/, (route) => {
    errors.push(route.request().url())
    return route.abort()
  })
  async function preview(name, input = '') {
    const path = join(dir, name + '.html')
    writeFileSync(path, execFileSync(process.execPath, ['dist/cli.js', '--html', name], { input }))
    await page.goto(pathToFileURL(path).href)
  }
  if (process.env.LOGORHYTHM_DEMO_PATH)
    await page.goto(pathToFileURL(process.env.LOGORHYTHM_DEMO_PATH).href)
  else await preview('demo')
  assert.equal(await page.locator('h1').innerText(), name)
  assert.equal(await page.locator('header p').innerText(), tagline)
  const heights = await page
    .locator('.wave i')
    .evaluateAll((bars) => bars.map((b) => b.getBoundingClientRect().height))
  assert.deepEqual(
    heights.map((h) => Math.round((h * 8) / Math.max(...heights))),
    [...mark].map((c) => c.charCodeAt(0) - 0x2580),
  )
  const active = page.locator('main:visible')
  const frame = active.frameLocator('iframe')
  const svg = frame.locator('svg')
  await svg.waitFor({ state: 'visible' })
  assert.match(await frame.locator('body').innerText(), /Reshoot/)
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  })
  // The frame DOM can be ready before Chrome has composited its pixels.
  const bounds = await svg.boundingBox()
  const reader = await browser.newPage()
  let png,
    painted = false
  for (let attempt = 0; attempt < 5 && !painted; attempt++) {
    png = await page.screenshot()
    painted = await reader.evaluate(
      async ({ data, box, tint }) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + data
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0)
        const pixels = ctx.getImageData(box.x, box.y, box.width, box.height).data
        let fill = 0
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i] === tint[0] && pixels[i + 1] === tint[1] && pixels[i + 2] === tint[2])
            fill++
        return fill > 3000
      },
      {
        data: png.toString('base64'),
        box: bounds,
        tint: palette.tint
          .slice(1)
          .match(/../g)
          .map((v) => parseInt(v, 16)),
      },
    )
  }
  await reader.close()
  assert.ok(painted, 'Missing painted SVG node fills in the preview')
  if (process.argv.includes('--screenshot')) writeFileSync('docs/demo.png', png)
  await active.getByText('View source').click()
  assert.match(await active.locator('pre:visible').innerText(), /flowchart TD/)
  await page.getByText('Show terminal').click()
  await page.keyboard.press('Escape')
  assert.equal(await active.locator('iframe').isVisible(), false)
  await page.getByText('Open preview').click()
  for (const [name, selector] of [
    ['json-render', 'progress'],
    ['Markdown', 'table'],
    ['HTML', 'mark'],
  ]) {
    await page.getByRole('button', { name }).click()
    assert.equal(await frame.locator(selector).count(), 1)
  }
  await page.setViewportSize({ width: 360, height: 740 })
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  await preview(
    '-',
    `<p>Visible</p><meta http-equiv="refresh" content="0;url=https://invalid.test">
    <img src="https://invalid.test" onerror="alert(1)"><script>alert(2)</script>
    <style>@import 'https://invalid.test'</style><a href="file:///etc/passwd">Go</a>
    <svg onload="alert(3)"></svg><form><input></form></iframe><script>throw 123</script>`,
  )
  assert.match(await frame.locator('body').innerText(), /Visible/)
  assert.equal(
    await frame.locator('a,script,img,svg,form,meta[http-equiv=refresh],input').count(),
    0,
  )
  assert.deepEqual(errors, [])
  console.log(
    'Chrome passed: controls, sandbox, mobile layout, all four formats, zero network requests.',
  )
} finally {
  await browser.close()
  rmSync(dir, { recursive: true, force: true })
}
