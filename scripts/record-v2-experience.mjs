import { mkdir, rename, rm, stat } from 'node:fs/promises'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const execFileAsync = promisify(execFile)
const baseUrl = process.env.V2_PREVIEW_URL || 'http://127.0.0.1:4173'
const directory = join(process.cwd(), 'artifacts/v2-prototype/recordings')
const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage'] }
if (process.env.CHROMIUM_PATH) launchOptions.executablePath = process.env.CHROMIUM_PATH
else if (process.platform === 'linux') launchOptions.executablePath = '/usr/bin/chromium'
await mkdir(directory, { recursive: true })

async function capture(debug, name) {
  const browser = await chromium.launch(launchOptions)
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    recordVideo: { dir: directory, size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  const video = page.video()
  try {
    await page.goto(`${baseUrl}/v2/prototype${debug ? '?debug=1' : ''}`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => Number(document.querySelector('canvas')?.dataset.renderedFrame) === 0, undefined, { timeout: 20_000 })
    await page.waitForTimeout(2_000)

    const range = await page.evaluate(() => {
      const known = window.__V2_SCROLL_TRIGGER__
      if (known) return known
      const region = document.querySelector('#mango-transform')
      if (!region) throw new Error('V2 cinematic section is missing')
      const start = window.scrollY + region.getBoundingClientRect().top
      return { start, end: start + window.innerHeight * 3 }
    })

    const scrollToProgress = async (progress, durationMs) => {
      const steps = Math.max(40, Math.round(durationMs / 45))
      for (let step = 1; step <= steps; step += 1) {
        const value = progress * step / steps
        await page.evaluate(({ scrollProgress, start, end }) => window.scrollTo(0, start + (end - start) * scrollProgress), {
          scrollProgress: value, start: range.start, end: range.end,
        })
        await page.waitForTimeout(durationMs / steps)
      }
      const target = Math.round(progress * 144)
      await page.waitForFunction((index) => Number(document.querySelector('canvas')?.dataset.renderedFrame) === index, target, { timeout: 20_000 })
    }

    await page.evaluate(({ start }) => window.scrollTo(0, start), { start: range.start })
    await page.waitForTimeout(1_500)
    await scrollToProgress(0.25, 2_500)
    await page.waitForTimeout(2_800)
    await scrollToProgress(0.5, 2_500)
    await page.waitForTimeout(2_800)
    await scrollToProgress(1, 3_500)
    await page.waitForTimeout(2_800)
    await scrollToProgress(0, 4_000)
    await page.waitForTimeout(2_400)
  } finally {
    await context.close()
    await browser.close()
  }

  if (!video) throw new Error('Playwright did not create a browser video recorder')
  const webm = await video.path()
  const webmTarget = join(directory, `${name}.webm`)
  await rename(webm, webmTarget)
  const mp4Target = join(directory, `${name}.mp4`)
  await execFileAsync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-i', webmTarget,
    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4Target,
  ])
  await rm(webmTarget)
  const bytes = (await stat(mp4Target)).size
  console.log(`${mp4Target} ${bytes} bytes`)
}

await capture(false, 'v2-mango-scroll')
await capture(true, 'v2-mango-scroll-debug')
