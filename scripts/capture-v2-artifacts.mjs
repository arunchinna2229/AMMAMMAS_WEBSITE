import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const root = process.cwd()
const screenshots = join(root, 'artifacts/v2-prototype/screenshots')
const measurements = join(root, 'artifacts/v2-prototype/measurements')
const baseUrl = process.env.V2_PREVIEW_URL || 'http://127.0.0.1:4173'
await mkdir(screenshots, { recursive: true })
await mkdir(measurements, { recursive: true })

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage'] }
if (process.env.CHROMIUM_PATH) launchOptions.executablePath = process.env.CHROMIUM_PATH
else if (process.platform === 'linux') launchOptions.executablePath = '/usr/bin/chromium'
const browser = await chromium.launch(launchOptions)

async function waitForReady(page, debug = false) {
  await page.goto(`${baseUrl}/v2/prototype${debug ? '?debug=1' : ''}`, { waitUntil: 'networkidle' })
  await page.locator('.v2-opening-image').waitFor({ state: 'visible' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => Number(document.querySelector('canvas')?.dataset.renderedFrame) === 0, undefined, { timeout: 20_000 })
  if (debug) await page.waitForFunction(() => Boolean(window.__V2_SCROLL_TRIGGER__), undefined, { timeout: 10_000 })
}

async function moveTo(page, progress, debug = false) {
  const target = Math.round(progress * 144)
  await page.evaluate((value) => {
    const trigger = window.__V2_SCROLL_TRIGGER__
    const region = document.querySelector('#mango-transform')
    if (!trigger && !region) throw new Error('Mango scroll section is missing')
    const start = trigger?.start ?? window.scrollY + region.getBoundingClientRect().top
    const end = trigger?.end ?? start + window.innerHeight * 3
    window.scrollTo(0, start + (end - start) * value)
  }, progress)
  if (debug) {
    await page.waitForFunction((index) => {
      const state = window.__V2_MANGO_DEBUG__
      return state?.requestedFrameIndex === index && state.renderedFrameIndex === index
    }, target, { timeout: 20_000 })
  } else {
    await page.waitForFunction((index) => Number(document.querySelector('canvas')?.dataset.renderedFrame) === index, target, { timeout: 20_000 })
  }
}

async function captureProgressSet(label, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await waitForReady(page)
  await page.screenshot({ path: join(screenshots, `${label}-opening.png`) })
  for (const percent of [0, 25, 50, 75, 100]) {
    await moveTo(page, percent / 100)
    await page.screenshot({ path: join(screenshots, `${label}-${String(percent).padStart(3, '0')}.png`) })
  }
  await page.locator('.v2-closing').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(screenshots, `${label}-closing.png`) })
  await context.close()
}

async function captureDebugState() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await waitForReady(page, true)
  await moveTo(page, 0.5, true)
  await page.screenshot({ path: join(screenshots, 'desktop-debug-050.png') })
  await context.close()
}

async function measureInitialPayload(label, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const pendingBodies = []
  const resources = []
  page.on('response', (response) => {
    pendingBodies.push(response.body().then((body) => {
      const headers = response.headers()
      resources.push({
        url: response.url(),
        contentType: headers['content-type'] || '',
        status: response.status(),
        bytes: body.byteLength,
      })
    }).catch(() => {}))
  })
  await waitForReady(page)
  await page.waitForTimeout(1400)
  await Promise.all(pendingBodies)
  const sum = (predicate) => resources.filter(predicate).reduce((total, resource) => total + resource.bytes, 0)
  const summary = {
    viewport: `${viewport.width}×${viewport.height}`,
    url: `${baseUrl}/v2/prototype`,
    measuredAfter: 'The first frame was drawn and nearby queued frame requests settled for 1.4 seconds.',
    method: 'Local production preview response body sizes; HTTP headers and transport overhead excluded.',
    responseCount: resources.length,
    totalResponseBodyBytes: sum(() => true),
    firstSequenceFrameBytes: sum((resource) => resource.url.includes('/mango-transform/') && resource.status === 200),
    htmlBytes: sum((resource) => resource.contentType.includes('text/html')),
    javascriptBytes: sum((resource) => resource.contentType.includes('javascript')),
    stylesheetBytes: sum((resource) => resource.contentType.includes('text/css')),
    fontBytes: sum((resource) => resource.contentType.includes('font/')),
    otherMediaBytes: sum((resource) => /image\/|video\//.test(resource.contentType) && !resource.url.includes('/mango-transform/')),
    resourceList: resources.sort((a, b) => b.bytes - a.bytes),
  }
  await context.close()
  return summary
}

try {
  await captureProgressSet('desktop', { width: 1440, height: 900 })
  await captureProgressSet('mobile', { width: 390, height: 844 })
  await captureDebugState()
  const payload = {
    desktop: await measureInitialPayload('desktop', { width: 1440, height: 900 }),
    mobile: await measureInitialPayload('mobile', { width: 390, height: 844 }),
  }
  await writeFile(join(measurements, 'initial-payload.json'), `${JSON.stringify(payload, null, 2)}\n`)
  console.log(JSON.stringify({ screenshots, measurement: join(measurements, 'initial-payload.json'), payload: {
    desktopBytes: payload.desktop.totalResponseBodyBytes,
    mobileBytes: payload.mobile.totalResponseBodyBytes,
    desktopFrames: payload.desktop.firstSequenceFrameBytes,
    mobileFrames: payload.mobile.firstSequenceFrameBytes,
  } }, null, 2))
} finally {
  await browser.close()
}
