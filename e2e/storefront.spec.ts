import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const shots = 'artifacts/screenshots'

test.beforeEach(async ({ page }) => {
  await page.goto('/v1')
  await expect(page.locator('#hero-title')).toBeVisible()
})

test('captures the designed desktop sections and mobile experience', async ({ page }) => {
  await mkdir(shots, { recursive: true })
  const settleMotion = '.reveal{opacity:1!important;visibility:visible!important;transform:none!important}'
  await page.addStyleTag({ content: settleMotion })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('.hero-art img').evaluate((node) => (node as HTMLImageElement).decode())
  await page.screenshot({ path: `${shots}/desktop-hero.jpg`, type: 'jpeg', quality: 84 })
  const scenes = page.locator('[data-scene]')
  const progress = page.locator('.scene-meter strong')
  await expect(scenes).toHaveCount(6)
  for (let i = 0; i < 6; i += 1) {
    const scene = scenes.nth(i)
    await scene.scrollIntoViewIfNeeded()
    await expect(progress).toContainText(String(i + 1).padStart(2, '0'))
    await scene.locator('.scene-still').evaluate((node) => (node as HTMLImageElement).decode())
    if (i === 0) {
      const video = scene.locator('video')
      await expect(video).toBeAttached()
      await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).readyState >= 2)).toBeTruthy()
      await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).currentTime > 0)).toBeTruthy()
    }
    await page.waitForTimeout(120)
    await scene.screenshot({ path: `${shots}/scene-${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 82 })
  }
  await scenes.nth(1).scrollIntoViewIfNeeded()
  await expect(progress).toContainText('02')
  for (const [name, selector] of [['story', '#story'], ['ingredients', '#ingredients'], ['shop', '#shop']] as const) {
    const section = page.locator(selector)
    await section.scrollIntoViewIfNeeded()
    await section.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 82 })
  }
  const bagButton = page.getByRole('button', { name: /Open shopping bag/ })
  await bagButton.click()
  await page.getByRole('button', { name: /Close shopping bag/ }).waitFor()
  await expect(page.getByRole('button', { name: /Close shopping bag/ })).toBeFocused()
  await expect(page.locator('.cart-drawer')).toHaveCSS('opacity', '1')
  await page.screenshot({ path: `${shots}/cart-empty.jpg`, type: 'jpeg', quality: 82 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Close shopping bag/ })).toBeHidden()
  await expect(bagButton).toBeFocused()
  await page.locator('#shop').scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Add to bag' }).click()
  await bagButton.click()
  await expect(page.locator('.cart-drawer')).toHaveCSS('opacity', '1')
  await page.screenshot({ path: `${shots}/cart-filled.jpg`, type: 'jpeg', quality: 82 })
  await page.keyboard.press('Escape')
  await page.locator('footer').scrollIntoViewIfNeeded()
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 0); (document.activeElement as HTMLElement | null)?.blur() })
  await page.waitForFunction(() => window.scrollY === 0)
  await page.screenshot({ path: `${shots}/desktop-full.jpg`, type: 'jpeg', quality: 80, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/v1')
  await page.addStyleTag({ content: settleMotion })
  await page.locator('.hero-art img').evaluate((node) => (node as HTMLImageElement).decode())
  await page.screenshot({ path: `${shots}/mobile-hero.jpg`, type: 'jpeg', quality: 84 })
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('navigation', { name: /Mobile navigation/ })).toBeVisible()
  await page.locator('#mobile-navigation').getByRole('link', { name: 'Shop' }).click()
  await expect(page.locator('#shop')).toBeInViewport()
  await page.locator('footer').scrollIntoViewIfNeeded()
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 0); (document.activeElement as HTMLElement | null)?.blur() })
  await page.waitForFunction(() => window.scrollY === 0)
  await page.screenshot({ path: `${shots}/mobile-full.jpg`, type: 'jpeg', quality: 78, fullPage: true })
})

test('adds size-specific items, persists the cart, and demonstrates checkout', async ({ page }) => {
  await page.goto('/v1#shop')
  await page.getByRole('button', { name: /1 kg/ }).click()
  await expect(page.getByRole('button', { name: /1 kg/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Increase quantity' }).click()
  await expect(page.getByRole('button', { name: /Buy now/ })).toContainText('₹1,198')
  await page.getByRole('button', { name: 'Add to bag' }).click()
  await page.getByRole('button', { name: /Open shopping bag, 2 items/ }).click()
  await expect(page.getByRole('heading', { name: /Your bag/ })).toContainText('2')
  await expect(page.locator('.cart-summary strong')).toHaveText('₹1,198')
  await page.getByRole('button', { name: /Continue to demo checkout/ }).click()
  await expect(page.locator('.checkout-message')).toContainText(/demonstration checkout/)
  await page.reload()
  await page.getByRole('button', { name: /Open shopping bag, 2 items/ }).click()
  await expect(page.locator('.cart-summary strong')).toHaveText('₹1,198')
  await page.getByRole('button', { name: /Remove one 1 kg jar/ }).click()
  await expect(page.getByRole('heading', { name: /Your bag/ })).toContainText('1')
  await page.getByRole('button', { name: /Remove one 1 kg jar/ }).click()
  await expect(page.locator('#cart-heading')).toContainText('0')
  await expect(page.getByText('Your bag is waiting.')).toBeVisible()
})

test('assets decode and every requested viewport stays inside the layout', async ({ page }) => {
  await page.waitForLoadState('networkidle')
  const images = await page.locator('main img').evaluateAll((nodes) => nodes.map((node) => ({
    src: (node as HTMLImageElement).currentSrc,
    width: (node as HTMLImageElement).naturalWidth,
  })))
  expect(images.some((image) => image.src.includes('06-product-reveal') && image.width > 0)).toBeTruthy()
  const viewports = [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[360,800]]
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(60)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(overflow, `horizontal overflow at ${width}×${height}`).toBeFalsy()
  }
})

test('hero preload follows the responsive desktop and phone candidates', async ({ browser }) => {
  const productImageRequests: string[] = []
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const desktopPage = await desktopContext.newPage()
  desktopPage.on('request', (request) => {
    if (request.url().includes('06-product-reveal')) productImageRequests.push(new URL(request.url()).pathname)
  })

  await desktopPage.goto('/v1')
  const desktopHero = desktopPage.locator('.hero-art img')
  await desktopHero.evaluate((node) => (node as HTMLImageElement).decode())
  expect(new URL(await desktopHero.evaluate((node) => (node as HTMLImageElement).currentSrc)).pathname).toContain('06-product-reveal-800.webp')
  expect(productImageRequests).toContain('/media/06-product-reveal-800.webp')
  expect(productImageRequests).not.toContain('/media/06-product-reveal.webp')
  await desktopContext.close()

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobilePage = await mobileContext.newPage()
  mobilePage.on('request', (request) => {
    if (request.url().includes('06-product-reveal')) productImageRequests.push(new URL(request.url()).pathname)
  })
  await mobilePage.goto('/v1')
  const phoneHero = mobilePage.locator('.hero-art img')
  await phoneHero.evaluate((node) => (node as HTMLImageElement).decode())
  expect(new URL(await phoneHero.evaluate((node) => (node as HTMLImageElement).currentSrc)).pathname).toContain('06-product-reveal-400.webp')
  expect(productImageRequests).toContain('/media/06-product-reveal-400.webp')
  expect(productImageRequests).not.toContain('/media/06-product-reveal.webp')
  await mobileContext.close()
})

test('essential assets load without browser errors', async ({ page }) => {
  const errors: string[] = []
  const failedRequests: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText
    if (request.url().startsWith('http://127.0.0.1:4173/') && reason !== 'net::ERR_ABORTED') failedRequests.push(`${request.url()} (${reason})`)
  })
  await page.goto('about:blank')
  await page.goto('/v1')
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('heading', { name: /A Jar Full of Memories/i })).toBeVisible()
  expect(errors).toEqual([])
  expect(failedRequests).toEqual([])
})

test('reduced motion and phone layouts retain the sharp still scenes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  const firstScene = page.locator('#scene-1')
  await firstScene.scrollIntoViewIfNeeded()
  await expect(firstScene.locator('video')).toHaveCount(0)
  const reducedStill = firstScene.locator('.scene-still')
  await reducedStill.evaluate((node) => (node as HTMLImageElement).decode())
  expect(await reducedStill.evaluate((node) => (node as HTMLImageElement).currentSrc)).toMatch(/-(400|800)\.webp/)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/v1')
  const mobileScene = page.locator('#scene-1')
  await mobileScene.scrollIntoViewIfNeeded()
  await expect(mobileScene.locator('video')).toHaveCount(0)
  const mobileStill = mobileScene.locator('.scene-still')
  await mobileStill.evaluate((node) => (node as HTMLImageElement).decode())
  expect(await mobileStill.evaluate((node) => (node as HTMLImageElement).currentSrc)).toMatch(/-(400|800)\.webp/)
})
