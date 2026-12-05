import { mkdir, writeFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { chromium } from '@playwright/test'

const root = process.cwd()
const out = join(root, 'artifacts/v2-final-acceptance')
const screenshots = join(out, 'screenshots')
const recordings = join(out, 'recordings')
const measurements = join(out, 'measurements')
const baseUrl = process.env.V2_PREVIEW_URL || 'http://127.0.0.1:4173'
for (const directory of [screenshots, recordings, measurements]) await mkdir(directory, { recursive: true })

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage'] }
if (process.env.CHROMIUM_PATH) launchOptions.executablePath = process.env.CHROMIUM_PATH
else if (process.platform === 'linux') launchOptions.executablePath = '/usr/bin/chromium'
const browser = await chromium.launch(launchOptions)

async function openPage(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: /A SUMMER, REMEMBERED/i }).waitFor({ state: 'visible' })
  await page.evaluate(() => document.fonts.ready)
  return { context, page, errors }
}

async function positionScene(page, index, progress) {
  await page.evaluate(({ index: sceneIndex, progress: sceneProgress }) => {
    document.documentElement.style.scrollBehavior = 'auto'
    const scenes = Array.from(document.querySelectorAll('[data-v2-scene]'))
    const element = scenes[sceneIndex]
    if (!element) throw new Error(`Missing scene ${sceneIndex + 1}`)
    const sectionRect = element.getBoundingClientRect()
    const top = window.scrollY + sectionRect.top
    const stage = element.querySelector('.v2-cinema-stage')
    const stageHeight = stage?.getBoundingClientRect().height || window.innerHeight
    const distance = Math.max(1, element.offsetHeight - stageHeight)
    window.scrollTo(0, top + distance * sceneProgress)
  }, { index, progress })
}

async function waitForSceneFrame(page, index, progress) {
  await page.waitForFunction(({ sceneIndex, sceneProgress }) => {
    const scene = document.querySelectorAll('[data-v2-scene]')[sceneIndex]
    const element = scene?.querySelector('video')
    const canvas = scene?.querySelector('canvas.v2-cinema-canvas')
    if (!element || !canvas?.classList.contains('is-ready') || element.readyState < 2 || element.seeking) return false
    if (sceneProgress === undefined) return true
    const target = Math.max(0, element.duration - 1 / 24) * sceneProgress
    return Math.abs(element.currentTime - target) < 0.08
  }, { sceneIndex: index, sceneProgress: progress }, { timeout: 20_000 })
  await page.waitForTimeout(280)
}

async function screenshotSet(name, viewport) {
  const { context, page, errors } = await openPage(viewport)
  const path = (filename) => join(screenshots, filename)
  await waitForSceneFrame(page, 0, 0)
  await page.waitForTimeout(700)
  await page.screenshot({ path: path(`${name}-hero.png`) })
  for (let index = 0; index < 6; index += 1) {
    const progress = index === 5 ? 0.72 : 0.48
    await positionScene(page, index, progress)
    await waitForSceneFrame(page, index, progress)
    await page.screenshot({ path: path(`${name}-scene-${String(index + 1).padStart(2, '0')}.png`) })
  }
  await positionScene(page, 5, 0.96)
  await waitForSceneFrame(page, 5, 0.96)
  await page.screenshot({ path: path(`${name}-final-product-reveal.png`) })
  await page.locator('#shop').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path(`${name}-product-selection.png`) })
  await page.locator('.v2-size-picker button').nth(2).click()
  await page.getByRole('button', { name: 'Increase quantity' }).click()
  await page.getByRole('button', { name: 'Add to bag' }).click()
  await page.getByRole('dialog', { name: /Your bag/ }).waitFor({ state: 'visible' })
  await page.waitForTimeout(450)
  await page.screenshot({ path: path(`${name}-shopping-bag.png`) })
  if (name === 'desktop') {
    await page.getByRole('button', { name: /Continue to demo checkout/ }).click()
    await page.locator('.v2-checkout-message').waitFor({ state: 'visible' })
    await page.waitForTimeout(450)
    await page.screenshot({ path: path(`${name}-demo-checkout.png`) })
  } else {
    await page.getByRole('button', { name: /Continue to demo checkout/ }).click()
    await page.locator('.v2-checkout-message').waitFor({ state: 'visible' })
    await page.waitForTimeout(450)
    await page.screenshot({ path: path(`${name}-demo-checkout.png`) })
  }
  await context.close()
  return errors
}

async function beginScreenRecording(page, target, viewport) {
  const ffmpeg = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', '24', '-vcodec', 'mjpeg', '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-r', '24', '-movflags', '+faststart', target,
  ], { stdio: ['pipe', 'ignore', 'pipe'] })
  let ffmpegErrors = ''
  ffmpeg.stderr.on('data', (chunk) => { ffmpegErrors += chunk.toString() })
  const ffmpegClosed = new Promise((resolve, reject) => {
    ffmpeg.once('error', reject)
    ffmpeg.once('close', (code) => code === 0 ? resolve() : reject(new Error(`FFmpeg exited ${code}: ${ffmpegErrors}`)))
  })
  const session = await page.context().newCDPSession(page)
  let priorImage = await page.screenshot({ type: 'jpeg', quality: 88 })
  let priorAt = process.hrtime.bigint()
  let frameRemainder = 0
  let capturedFrames = 0
  let sentFrames = 0
  const writeFrame = (buffer, count) => {
    for (let index = 0; index < count; index += 1) {
      ffmpeg.stdin.write(buffer)
      sentFrames += 1
    }
  }
  const onFrame = ({ data, sessionId }) => {
    const now = process.hrtime.bigint()
    const elapsed = Number(now - priorAt) / 1e9
    frameRemainder += elapsed * 24
    const count = Math.floor(frameRemainder)
    if (count > 0) {
      writeFrame(priorImage, count)
      frameRemainder -= count
    }
    priorImage = Buffer.from(data, 'base64')
    priorAt = now
    capturedFrames += 1
    void session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  }
  session.on('Page.screencastFrame', onFrame)
  await session.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 88,
    maxWidth: viewport.width,
    maxHeight: viewport.height,
    everyNthFrame: 1,
  })
  return {
    async stop() {
      await session.send('Page.stopScreencast')
      await new Promise((resolve) => setTimeout(resolve, 120))
      const finalElapsed = Number(process.hrtime.bigint() - priorAt) / 1e9
      frameRemainder += finalElapsed * 24
      writeFrame(priorImage, Math.max(1, Math.round(frameRemainder)))
      ffmpeg.stdin.end()
      await ffmpegClosed
      session.off('Page.screencastFrame', onFrame)
      await session.detach()
      const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', target], { encoding: 'utf8' }).trim()
      return { path: target, bytes: (await stat(target)).size, durationSeconds: Number(probe), capturedFrames, encodedFrames: sentFrames }
    },
  }
}

async function recordScrollExperience(name, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: /A SUMMER, REMEMBERED/i }).waitFor({ state: 'visible' })
  await waitForSceneFrame(page, 0, 0)
  const target = join(recordings, `${name}.mp4`)
  const recorder = await beginScreenRecording(page, target, viewport)
  await page.waitForTimeout(800)
  const scenes = Array.from({ length: 6 }, (_, index) => index)
  await page.evaluate(() => window.scrollTo(0, 0))
  const stepCount = 10
  for (const index of scenes) {
    await positionScene(page, index, 0)
    await waitForSceneFrame(page, index, 0)
    for (let step = 1; step <= stepCount; step += 1) {
      const progress = step / stepCount
      await positionScene(page, index, progress)
      await waitForSceneFrame(page, index, progress)
      await page.waitForTimeout(350)
      if (step === Math.floor(stepCount / 2)) await page.waitForTimeout(900)
    }
    await page.waitForTimeout(650)
  }
  for (const index of [...scenes].reverse()) {
    for (let step = stepCount - 1; step >= 0; step -= 1) {
      const progress = step / stepCount
      await positionScene(page, index, progress)
      await waitForSceneFrame(page, index, progress)
      await page.waitForTimeout(350)
    }
    await page.waitForTimeout(400)
  }
  if (viewport.width <= 430) {
    await page.locator('#shop').scrollIntoViewIfNeeded()
    await page.waitForTimeout(1_200)
  }
  const result = await recorder.stop()
  await context.close()
  return result
}

async function recordShoppingExperience() {
  const viewport = { width: 1440, height: 900 }
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await page.goto(`${baseUrl}/#shop`, { waitUntil: 'networkidle' })
  await page.locator('#shop').waitFor({ state: 'visible' })
  await page.locator('#shop').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1000)
  const target = join(recordings, 'shopping-checkout-final.mp4')
  const recorder = await beginScreenRecording(page, target, viewport)
  await page.locator('.v2-size-picker button').nth(2).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Increase quantity' }).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Add to bag' }).click()
  await page.getByRole('dialog', { name: /Your bag/ }).waitFor({ state: 'visible' })
  await page.waitForTimeout(1800)
  await page.getByRole('button', { name: /Continue to demo checkout/ }).click()
  await page.locator('.v2-checkout-message').waitFor({ state: 'visible' })
  await page.waitForTimeout(2200)
  const result = await recorder.stop()
  await context.close()
  return result
}

async function measureInitialMedia() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const measurement = await page.evaluate(() => {
    const entries = performance.getEntriesByType('resource')
    const media = entries.filter((entry) => /\.(webp|png|jpe?g|mp4)(\?|$)/i.test(entry.name))
    const bytes = (entry) => entry.transferSize || entry.encodedBodySize || 0
    const posters = media.filter((entry) => /\.(webp|png|jpe?g)(\?|$)/i.test(entry.name))
    const videos = media.filter((entry) => /\.mp4(\?|$)/i.test(entry.name))
    const sum = (items) => items.reduce((total, entry) => total + bytes(entry), 0)
    return {
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      windowFrom: 'Fresh Chromium context on local production preview; network idle plus 1.2 s.',
      mediaResourceCount: media.length,
      transferredMediaBytes: sum(media),
      transferredPosterBytes: sum(posters),
      transferredVideoBytes: sum(videos),
      resources: media.map((entry) => ({ url: entry.name, transferBytes: bytes(entry), encodedBodyBytes: entry.encodedBodySize, decodedBodyBytes: entry.decodedBodySize })),
    }
  })
  await context.close()
  return measurement
}

try {
  const desktopErrors = await screenshotSet('desktop', { width: 1440, height: 900 })
  const mobileErrors = await screenshotSet('mobile', { width: 390, height: 844 })
  const desktopRecording = await recordScrollExperience('desktop-cinematic-final', { width: 1440, height: 900 })
  const mobileRecording = await recordScrollExperience('mobile-cinematic-final', { width: 390, height: 844 })
  const shoppingRecording = await recordShoppingExperience()
  const initialMedia = await measureInitialMedia()
  const summary = {
    baseUrl,
    desktopConsoleErrors: desktopErrors,
    mobileConsoleErrors: mobileErrors,
    initialMedia,
    recordings: [desktopRecording, mobileRecording, shoppingRecording],
  }
  await writeFile(join(measurements, 'capture-summary.json'), `${JSON.stringify(summary, null, 2)}\n`)
  console.log(JSON.stringify(summary, null, 2))
} finally {
  await browser.close()
}
