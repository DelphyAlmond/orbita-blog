/**
 * Capture UI screenshots of the running Orbita app for the course reports.
 *
 * Prerequisites (local):
 *   backend  — uvicorn on :8000 with seeded orbita.db
 *   frontend — vite preview on :4173 (or dev server)
 * Run from frontend/:
 *   node scripts/capture_screenshots.mjs
 */
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const BASE = process.env.ORBITA_URL || 'http://localhost:4173'
const API = process.env.ORBITA_API || 'http://127.0.0.1:8000'
const OUT = path.resolve(process.cwd(), '..', 'docs', 'screenshots')
const channel = process.env.PLAYWRIGHT_CHANNEL || 'chrome'

await mkdir(OUT, { recursive: true })

const browser = await chromium.launch({ channel })
const context = await browser.newContext({
  viewport: { width: 1440, height: 1024 },
  deviceScaleFactor: 1,
  locale: 'ru-RU',
})
const page = await context.newPage()

async function settle(ms = 900) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.evaluate(() => document.fonts.ready).catch(() => {})
  await page.waitForTimeout(ms)
}

async function shot(name, options = {}) {
  await page.screenshot({ path: path.join(OUT, name), ...options })
  console.log('saved', name)
}

// 1. Feed (light) — Figma-based design
await page.goto(`${BASE}/`)
await page.getByRole('heading', { name: 'Утро, которое начинается с движения' }).waitFor()
await settle(1200)
await shot('feed.png')

// 2. Feed (dark)
await page.getByRole('button', { name: 'Переключить тему' }).first().click()
await settle(600)
await shot('feed-dark.png')
await page.getByRole('button', { name: 'Переключить тему' }).first().click()
await settle(400)

// 3. Article page
await page.goto(`${BASE}/post/utro-kotoroe-nachinaetsya-s-dvizheniya`)
await page.getByRole('heading', { level: 1 }).waitFor()
await settle(900)
await shot('post.png')
await page.locator('.article-content').scrollIntoViewIfNeeded()
await page.mouse.wheel(0, 850)
await settle(500)
await shot('post-ai.png')

// 4. Login page
await page.goto(`${BASE}/login`)
await page.getByRole('heading', { name: 'Вход в аккаунт' }).waitFor()
await settle(500)
await shot('login.png')

// Log in as the author
await page.getByLabel('Имя пользователя или email').fill('valin3story')
await page.getByLabel('Пароль').fill('orbita2026')
await page.getByRole('button', { name: /Войти/ }).click()
await page.waitForURL(`${BASE}/`)

// 5. AI summary on the article page with custom criteria
await page.goto(`${BASE}/post/utro-kotoroe-nachinaetsya-s-dvizheniya`)
await page.getByRole('heading', { level: 1 }).waitFor()
await page.getByLabel('Критерии выжимки').fill('о привычках и утреннем движении')
await page.getByRole('button', { name: /сжать по критериям/ }).click()
await page.getByText(/локальный алгоритм|LLM-модель/).waitFor()
await settle(300)
await page.locator('.article-content').scrollIntoViewIfNeeded()
await page.mouse.wheel(0, 700)
await settle(400)
await shot('post-ai-custom.png')

// 6. Author dashboard
await page.goto(`${BASE}/admin`)
await page.getByRole('heading', { name: 'Мои публикации' }).waitFor()
await settle(700)
await shot('admin.png')

// 7. Post editor with Tiptap
await page.goto(`${BASE}/admin/edit/1`)
await page.locator('.tiptap').waitFor()
await settle(900)
await shot('editor.png')

// 8. Standalone AI summarizer page with result
await page.goto(`${BASE}/admin/summarizer`)
await page.getByRole('heading', { name: 'AI-выжимка текста' }).waitFor()
await page
  .getByLabel('Исходный текст')
  .fill(
    'Зимой особенно важно высыпаться. Ночной сон помогает восстановить силы и сохранить внимание. ' +
      'Днём полезно гулять на свежем воздухе, а вечером — избегать ярких экранов. ' +
      'Режим сна и бодрствования напрямую влияет на качество учёбы и настроение. ' +
      'Если сон стал поверхностным, попробуйте сдвинуть последний приём кофе на шесть часов раньше.'
  )
await page.getByLabel('Критерии').fill('о сне и восстановлении')
await page.getByRole('button', { name: /получить выжимку/ }).click()
await page
  .locator('aside')
  .getByText(/локальный алгоритм/)
  .waitFor()
await settle(400)
await shot('summarizer.png')

// 9. Subscriptions page
await page.goto(`${BASE}/subscriptions`)
await page.getByRole('heading', { name: 'Subscriptions' }).waitFor()
await settle(700)
await shot('subscriptions.png')

// 10. Profile page
await page.goto(`${BASE}/profile`)
await page.getByRole('heading', { name: 'valin3story' }).waitFor()
await settle(700)
await shot('profile.png')

// 11. Swagger UI
await page.goto(`${API}/docs`)
await page.waitForLoadState('networkidle').catch(() => {})
await settle(900)
await shot('swagger.png')

// 12. Mobile viewport of the feed
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  locale: 'ru-RU',
})
const mobilePage = await mobile.newPage()
await mobilePage.goto(`${BASE}/`)
await mobilePage.getByRole('heading', { name: 'Утро, которое начинается с движения' }).waitFor()
await mobilePage.waitForTimeout(1200)
await mobilePage.screenshot({ path: path.join(OUT, 'feed-mobile.png') })
console.log('saved feed-mobile.png')
await mobile.close()

await context.close()
await browser.close()
console.log('done →', OUT)
