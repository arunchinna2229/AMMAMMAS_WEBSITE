import { expect, test } from '@playwright/test'

test('default, V2, retained V1 and prototype routes render their own pages', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /A SUMMER, REMEMBERED/i })).toBeVisible()
  await expect(page.locator('.v2-nav-brand img')).toHaveAttribute('src', /logo-400\.webp/)
  await expect(page.locator('.v2-nav-brand img')).toHaveAttribute('srcset', /logo-800\.webp/)
  await page.goto('/v2')
  await expect(page.getByRole('heading', { name: /A SUMMER, REMEMBERED/i })).toBeVisible()
  await page.goto('/v1')
  await expect(page.locator('#hero-title')).toBeVisible()
  await page.goto('/v2/prototype')
  await expect(page.getByRole('heading', { name: /FRESHNESS, UNFOLDED/i })).toBeVisible()
})

test('portfolio footer shows the supplied credit and WhatsApp contact', async ({ page }) => {
  await page.goto('/')
  const footer = page.locator('.v2-portfolio-credit')
  await expect(footer).toContainText('Designed & Developed by DIGITAL ARUN')
  await expect(footer).toContainText('A cinematic e-commerce demonstration by Arun Tech Solutions.')
  await expect(footer).toContainText('Want a website like this for your business?')
  await expect(footer.getByRole('link', { name: 'Contact us.' })).toHaveAttribute('href', 'https://wa.me/9175696752552')
  await expect(footer.getByRole('link', { name: '+91 7569672552' })).toHaveAttribute('href', 'https://wa.me/9175696752552')
})

test('six cinematic scenes follow the requested order and seek only from scroll position', async ({ page }) => {
  const order = [
    '02-crate-filling.mp4',
    '03-floating-mangoes.mp4',
    '01-mango-transformation.mp4',
    '04-secret-ingredients.mp4',
    '05-jar-filling.mp4',
    '06-product-reveal.mp4',
  ]
  await page.goto('/')
  await expect(page.locator('[data-v2-scene]')).toHaveCount(6)
  await expect(page.locator('.v2-frame-pair, .v2-intro-pair, .v2-film-label, .v2-chapter-number')).toHaveCount(0)

  const firstScene = page.locator('[data-v2-scene="01"]')
  const video = firstScene.locator('video')
  await firstScene.scrollIntoViewIfNeeded()
  await expect(video).toHaveAttribute('data-scroll-controlled', 'true')
  await expect(video).toHaveAttribute('src', new RegExp(order[0].replaceAll('.', '\\.')))
  await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).readyState >= 2), { timeout: 12_000 }).toBeTruthy()
  const initialState = await video.evaluate((node) => {
    const element = node as HTMLVideoElement
    return { paused: element.paused, loop: element.loop, currentTime: element.currentTime }
  })
  expect(initialState.paused).toBe(true)
  expect(initialState.loop).toBe(false)
  expect(initialState.currentTime).toBeLessThan(0.08)

  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.28))
  await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).currentTime), { timeout: 8_000 }).toBeGreaterThan(1)
  const forwardTime = await video.evaluate((node) => (node as HTMLVideoElement).currentTime)
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.72))
  await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).currentTime), { timeout: 8_000 }).toBeGreaterThan(forwardTime + 1)
  const laterTime = await video.evaluate((node) => (node as HTMLVideoElement).currentTime)
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.31))
  await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).currentTime), { timeout: 8_000 }).toBeLessThan(laterTime - 1)
  const heldTime = await video.evaluate((node) => (node as HTMLVideoElement).currentTime)
  await page.waitForTimeout(700)
  const stoppedTime = await video.evaluate((node) => (node as HTMLVideoElement).currentTime)
  expect(Math.abs(stoppedTime - heldTime)).toBeLessThan(0.04)
  await expect(firstScene.locator('canvas.v2-cinema-canvas')).toHaveClass(/is-ready/)

  for (const progress of [0.92, 0.12, 0.81, 0.42]) {
    await page.evaluate((value) => window.scrollTo(0, window.innerHeight * value), progress)
  }
  await expect(firstScene.locator('canvas.v2-cinema-canvas')).toHaveClass(/is-ready/)

  for (let index = 0; index < order.length; index += 1) {
    const scene = page.locator('[data-v2-scene]').nth(index)
    const video = scene.locator('video')
    await scene.scrollIntoViewIfNeeded()
    await expect(video).toHaveAttribute('data-scroll-controlled', 'true')
    await expect(video).toHaveAttribute('src', new RegExp(order[index].replaceAll('.', '\\.')))
    await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).readyState >= 2), { timeout: 12_000 }).toBeTruthy()
    const state = await video.evaluate((node) => {
      const element = node as HTMLVideoElement
      return { paused: element.paused, loop: element.loop, currentTime: element.currentTime }
    })
    expect(state.paused, 'scene ' + (index + 1) + ' must remain paused').toBe(true)
    expect(state.loop, 'scene ' + (index + 1) + ' must not loop').toBe(false)
  }
})

test('cinematic stages finish while their last frames are still visible', async ({ page }) => {
  await page.goto('/')
  const scenes = page.locator('[data-v2-scene]')
  for (let index = 0; index < 6; index += 1) {
    const scene = scenes.nth(index)
    const video = scene.locator('video')
    await scene.scrollIntoViewIfNeeded()
    await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).readyState >= 2), { timeout: 12_000 }).toBeTruthy()
    const metrics = await page.evaluate((sceneIndex) => {
      const scene = document.querySelectorAll('[data-v2-scene]')[sceneIndex] as HTMLElement
      const stage = scene.querySelector('.v2-cinema-stage') as HTMLElement
      const stageRect = stage.getBoundingClientRect()
      const sectionRect = scene.getBoundingClientRect()
      return { top: window.scrollY + sectionRect.top, distance: scene.offsetHeight - stageRect.height }
    }, index)
    await page.evaluate((top) => window.scrollTo(0, top), metrics.top)
    await expect.poll(() => video.evaluate((node) => Math.abs((node as HTMLVideoElement).currentTime)), { timeout: 8_000 }).toBeLessThan(0.15)
    await page.evaluate(({ top, distance }) => window.scrollTo(0, top + distance * 0.72), metrics)
    await expect.poll(() => video.evaluate((node) => (node as HTMLVideoElement).currentTime), { timeout: 8_000 }).toBeGreaterThan(4)
    const intermediate = await scene.locator('.v2-cinema-stage').evaluate((node) => {
      const rect = node.getBoundingClientRect()
      return rect.top >= 0 && rect.bottom <= window.innerHeight
    })
    expect(intermediate, 'scene ' + (index + 1) + ' should remain visible while it advances').toBe(true)
    await page.evaluate(({ top, distance }) => window.scrollTo(0, top + distance), metrics)
    await expect.poll(() => video.evaluate((node) => Math.abs((node as HTMLVideoElement).currentTime - (node as HTMLVideoElement).duration)), { timeout: 8_000 }).toBeLessThan(0.08)
  }
})

test('product size, quantity, bag updates, removal and demo checkout work', async ({ page }) => {
  await page.goto('/#shop')
  const oneKg = page.locator('.v2-size-picker button').nth(2)
  await oneKg.click()
  await expect(oneKg).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Increase quantity' }).click()
  await expect(page.locator('.v2-buy-now')).toContainText('₹1,198')
  await page.getByRole('button', { name: 'Add to bag' }).click()

  await expect(page.getByRole('heading', { name: /Your bag/ })).toContainText('2')
  await expect(page.locator('.v2-cart-summary strong')).toHaveText('₹1,198')
  await page.getByRole('button', { name: /Continue to demo checkout/ }).click()
  await expect(page.locator('.v2-checkout-message')).toContainText(/demonstration checkout/)

  await page.getByRole('button', { name: /Add one 1 kg jar/ }).click()
  await expect(page.getByRole('heading', { name: /Your bag/ })).toContainText('3')
  await expect(page.locator('.v2-cart-summary strong')).toHaveText('₹1,797')
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.locator('#v2-cart-heading')).toContainText('0')
  await expect(page.getByText('Your bag is waiting.')).toBeVisible()
})

test('required desktop, tablet and mobile sizes have no horizontal overflow', async ({ page }) => {
  const viewports = [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [768, 1024],
    [430, 932],
    [390, 844],
    [360, 800],
  ]
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(overflow, width + '×' + height + ' overflowed horizontally').toBe(false)
  }
})

test('reduced motion uses the still scenes without loading film playback', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.v2-cinema-poster')).toHaveCount(6)
  await expect(page.locator('.v2-frame-pair, .v2-intro-pair')).toHaveCount(0)
  await expect(page.locator('video')).toHaveCount(0)
  await expect.poll(() => page.locator('[data-v2-scene="02"] .v2-cinema-stage').evaluate((node) => getComputedStyle(node).position)).toBe('relative')
  for (const scene of await page.locator('[data-v2-scene]').all()) {
    await scene.scrollIntoViewIfNeeded()
    await expect.poll(() => scene.locator('.v2-cinema-poster').evaluate((node) => (node as HTMLImageElement).naturalWidth > 0)).toBeTruthy()
  }
  await expect(page.getByRole('heading', { name: /A SUMMER, REMEMBERED/i })).toBeVisible()
})

test('keyboard navigation opens and closes the mobile menu and cart', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /A SUMMER, REMEMBERED/i })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('.v2-skip-link')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.v2-nav-brand')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.v2-bag-button')).toBeFocused()
  await page.keyboard.press('Tab')
  const menu = page.getByRole('button', { name: 'Open navigation' })
  await expect(menu).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Close navigation' })).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Shift+Tab')
  await expect(page.locator('.v2-bag-button')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: /Your bag/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Open shopping bag/ })).toBeFocused()
})
