import { expect, test } from '@playwright/test'
import { spawn } from 'node:child_process'

declare global {
  interface Window {
    __V2_MANGO_DEBUG__?: {
      progress: number
      requestedFrameIndex: number
      renderedFrameIndex: number | null
      frameCount: number
      loadedFrameCount: number
      variant: string
      loadingState: string
    }
    __V2_SCROLL_TRIGGER__?: { start: number; end: number }
  }
}

async function openPrototype(page: import('@playwright/test').Page) {
  await page.goto('/v2/prototype?debug=1')
  await expect(page.getByRole('heading', { name: /FRESHNESS, UNFOLDED/i })).toBeVisible()
  await expect(page.locator('[data-testid="v2-debug-overlay"]')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 15_000 }).toBe(0)
}

async function setProgress(page: import('@playwright/test').Page, progress: number) {
  await page.evaluate((value) => {
    const trigger = window.__V2_SCROLL_TRIGGER__
    if (!trigger) throw new Error('ScrollTrigger diagnostics are not ready')
    window.scrollTo(0, trigger.start + (trigger.end - trigger.start) * value)
  }, progress)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.progress ?? -1), { timeout: 8_000 }).toBeGreaterThanOrEqual(progress - 0.01)
}

test('01 prototype route loads the V2 opening and dedicated route', async ({ page }) => {
  await openPrototype(page)
  await expect(page).toHaveURL(/\/v2\/prototype\?debug=1$/)
  await expect(page.getByRole('region', { name: /scroll-controlled mango transformation/i })).toBeAttached()
})

test('02 first native video frame is rendered at zero progress', async ({ page }) => {
  await openPrototype(page)
  const debug = await page.evaluate(() => window.__V2_MANGO_DEBUG__)
  expect(debug?.requestedFrameIndex).toBe(0)
  expect(debug?.renderedFrameIndex).toBe(0)
  expect(debug?.frameCount).toBe(145)
})

test('03 forward scrolling advances the requested frame', async ({ page }) => {
  await openPrototype(page)
  await setProgress(page, 0.12)
  const start = await page.evaluate(() => window.__V2_MANGO_DEBUG__!.requestedFrameIndex)
  await setProgress(page, 0.62)
  const end = await page.evaluate(() => window.__V2_MANGO_DEBUG__!.requestedFrameIndex)
  expect(end).toBeGreaterThan(start)
})

test('04 reverse scrolling decreases the requested frame', async ({ page }) => {
  await openPrototype(page)
  await setProgress(page, 0.84)
  const start = await page.evaluate(() => window.__V2_MANGO_DEBUG__!.requestedFrameIndex)
  await setProgress(page, 0.24)
  const end = await page.evaluate(() => window.__V2_MANGO_DEBUG__!.requestedFrameIndex)
  expect(end).toBeLessThan(start)
})

test('05 a settled frame stays unchanged while scroll position is stationary', async ({ page }) => {
  await openPrototype(page)
  await setProgress(page, 0.5)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 12_000 }).toBe(72)
  const before = await page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex)
  await page.waitForTimeout(900)
  const after = await page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex)
  expect(after).toBe(before)
})

test('06 reaching the end renders the final native frame', async ({ page }) => {
  await openPrototype(page)
  await setProgress(page, 1)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 12_000 }).toBe(144)
})

test('07 returning to the beginning renders frame zero again', async ({ page }) => {
  await openPrototype(page)
  await setProgress(page, 1)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 12_000 }).toBe(144)
  await setProgress(page, 0)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 12_000 }).toBe(0)
})

test('08 rapid forward and reverse scrolling keeps a non-blank canvas', async ({ page }) => {
  await openPrototype(page)
  for (const value of [0.1, 0.8, 0.2, 0.95, 0.4]) await setProgress(page, value)
  await expect(page.locator('canvas.v2-sequence-canvas')).toHaveClass(/is-ready/)
  const canvas = await page.locator('canvas').evaluate((node: HTMLCanvasElement) => ({
    width: node.width, height: node.height, rendered: node.dataset.renderedFrame,
  }))
  expect(canvas.width).toBeGreaterThan(0)
  expect(canvas.height).toBeGreaterThan(0)
  expect(canvas.rendered).not.toBeUndefined()
})

test('09 older frame loads cannot replace a newer scroll target', async ({ page }) => {
  await openPrototype(page)
  await setProgress(page, 0.18)
  await setProgress(page, 0.88)
  const target = await page.evaluate(() => window.__V2_MANGO_DEBUG__!.requestedFrameIndex)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 15_000 }).toBe(target)
  await page.waitForTimeout(500)
  const finalState = await page.evaluate(() => window.__V2_MANGO_DEBUG__)
  expect(finalState?.renderedFrameIndex).toBe(finalState?.requestedFrameIndex)
})

test('10 mobile uses the mobile frame set without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openPrototype(page)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.variant), { timeout: 5_000 }).toBe('mobile')
  const widths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }))
  expect(widths.document).toBeLessThanOrEqual(widths.viewport)
})

test('11 full HD desktop has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await openPrototype(page)
  const widths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }))
  expect(widths.document).toBeLessThanOrEqual(widths.viewport)
})

test('12 1440, 1366 and tablet viewports keep the responsive page in bounds', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport)
    await openPrototype(page)
    const widths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }))
    expect(widths.document, `overflow at ${viewport.width}×${viewport.height}`).toBeLessThanOrEqual(widths.viewport)
  }
})

test('13 reduced-motion preference gets static start and final presentations without a pin', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/v2/prototype?debug=1')
  await expect(page.getByRole('heading', { name: /FRESHNESS, UNFOLDED/i })).toBeVisible()
  await expect(page.getByRole('region', { name: /static beginning and ending states/i })).toBeVisible()
  await expect(page.getByAltText(/Beginning: one whole green mango/i)).toBeVisible()
  await expect(page.getByAltText(/Ending: mango pieces separated/i)).toBeVisible()
  const trigger = await page.evaluate(() => window.__V2_SCROLL_TRIGGER__)
  expect(trigger).toBeUndefined()
})

test('14 subdirectory base path serves the prototype and its generated frames', async ({ page }) => {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4187', '--strictPort'], {
    cwd: process.cwd(),
    env: { ...process.env, VITE_BASE_PATH: '/ammammas/' },
    stdio: 'ignore',
  })
  try {
    await expect.poll(async () => {
      try { return (await fetch('http://127.0.0.1:4187/ammammas/')).status } catch { return 0 }
    }, { timeout: 20_000 }).toBe(200)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('http://127.0.0.1:4187/ammammas/v2/prototype?debug=1')
    await expect(page.getByRole('heading', { name: /FRESHNESS, UNFOLDED/i })).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 12_000 }).toBe(0)
    const frameRequest = await page.evaluate(() => [...performance.getEntriesByType('resource')]
      .some((entry) => entry.name.includes('/ammammas/v2/mango-transform/mobile/frame-0000.webp')))
    expect(frameRequest).toBe(true)
  } finally {
    server.kill('SIGTERM')
  }
})

test('15 existing V1 storefront and cart still work', async ({ page }) => {
  await page.goto('/v1')
  await expect(page.locator('#hero-title')).toBeVisible()
  await page.locator('#home').getByRole('link', { name: /Explore our Avakaya/i }).click()
  await page.getByRole('button', { name: /Add to bag/i }).click()
  await page.getByRole('button', { name: /Open shopping bag/i }).click()
  await expect(page.getByRole('dialog', { name: /Your bag/i })).toContainText('Classic Andhra Avakaya')
})

test('16 prototype does not emit unexpected browser console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await openPrototype(page)
  await setProgress(page, 0.6)
  await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 12_000 }).toBe(86)
  expect(errors).toEqual([])
})

test('17 throttled network keeps the canvas visible and eventually draws the current target', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(45_000)
  const session = await context.newCDPSession(page)
  await session.send('Network.enable')
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 250,
    downloadThroughput: 100 * 1024,
    uploadThroughput: 50 * 1024,
    connectionType: 'cellular3g',
  })
  try {
    await page.goto('/v2/prototype?debug=1', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page.getByRole('heading', { name: /FRESHNESS, UNFOLDED/i })).toBeVisible()
    await expect(page.locator('canvas.v2-sequence-canvas')).toHaveClass(/is-ready/, { timeout: 30_000 })
    await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 30_000 }).toBe(0)
    await setProgress(page, 0.8)
    const immediatelyRendered = await page.locator('canvas').getAttribute('data-rendered-frame')
    expect(immediatelyRendered).not.toBeNull()
    await expect.poll(() => page.evaluate(() => window.__V2_MANGO_DEBUG__?.renderedFrameIndex), { timeout: 20_000 }).toBe(115)
  } finally {
    await session.detach().catch(() => {})
    await context.close()
  }
})
