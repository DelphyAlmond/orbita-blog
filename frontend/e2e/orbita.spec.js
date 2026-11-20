import { expect, test } from '@playwright/test'

test.describe('Лента Orbita (гость)', () => {
  test('лента, фильтр категорий, поиск, статья и тёмная тема', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('img', { name: 'orbita' }).first()).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Утро, которое начинается с движения' })
    ).toBeVisible()

    // Фильтрация по категории
    await page.getByRole('button', { name: 'travel', exact: true }).first().click()
    await expect(page).toHaveURL(/cat=travel/)
    await expect(
      page.getByRole('heading', { name: 'Почему медленные путешествия меняют больше, чем быстрые' })
    ).toBeVisible()

    // Поиск
    const search = page.getByLabel('Поиск по блогу').first()
    await search.fill('кино')
    await search.press('Enter')
    await expect(page).toHaveURL(/search=/)
    await expect(
      page.getByRole('heading', { name: 'Как смотреть кино внимательнее' })
    ).toBeVisible()

    // Переход на страницу статьи
    await page.getByRole('link', { name: 'Как смотреть кино внимательнее' }).first().click()
    await expect(page).toHaveURL(/\/post\/kak-smotret-kino-vnimatelnee/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Как смотреть кино')
    await expect(page.getByText('AI-выжимка').first()).toBeVisible()

    // Тёмная тема сохраняется после перезагрузки
    await page.getByRole('button', { name: 'Переключить тему' }).first().click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('button', { name: 'Переключить тему' }).first().click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
  })

  test('неизвестный адрес показывает 404', async ({ page }) => {
    await page.goto('/nope/nothing-here')
    await expect(page.getByText('Страница улетела с орбиты')).toBeVisible()
  })
})

test.describe('Автор Orbita', () => {
  test('вход, создание статьи в визуальном редакторе и AI-выжимка', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Имя пользователя или email').fill('valin3story')
    await page.getByLabel('Пароль').fill('orbita2026')
    await page.getByRole('button', { name: /Войти/ }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('link', { name: 'Профиль' }).first()).toBeVisible()

    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Мои публикации' })).toBeVisible()
    await expect(page.getByText('всего статей')).toBeVisible()

    const stamp = Date.now()
    const title = `E2E статья ${stamp}`
    await page.getByRole('link', { name: 'Новая статья' }).click()
    await expect(page.getByRole('heading', { name: 'Новая статья' })).toBeVisible()

    await page.getByLabel('Заголовок', { exact: true }).fill(title)
    await page.getByLabel('Категория').selectOption('travel')
    await page.getByPlaceholder('Короткая фраза или девиз').fill('Утро вечера мудренее')

    const editor = page.locator('.tiptap')
    await editor.click()
    await page.keyboard.type(
      'Большой текст статьи для проверки визуального редактора. ' +
        'Он должен сохраниться, попасть в ленту и превратиться в краткую выжимку с помощью модуля AI.'
    )
    await page.getByRole('button', { name: 'Заголовок 2' }).click()
    await page.keyboard.press('Enter')
    await page.keyboard.type('Второй раздел статьи')

    await page.getByRole('button', { name: 'сгенерировать выжимку' }).click()
    const summary = page.getByLabel('Краткое описание')
    await expect(summary).not.toHaveValue('')
    await expect(page.getByText(/симв\./).first()).toBeVisible()

    await page.getByRole('button', { name: 'Опубликовать' }).click()
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByText(title)).toBeVisible()

    // Статья видна в публичной ленте и открывается
    await page.goto('/')
    const search = page.getByLabel('Поиск по блогу').first()
    await search.fill(title)
    await search.press('Enter')
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await page.getByRole('link', { name: title }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.locator('.article-content').getByText('Второй раздел статьи')).toBeVisible()

    // Отдельная страница AI-суммаризатора
    await page.goto('/admin/summarizer')
    await page
      .getByLabel('Исходный текст')
      .fill(
        'Зимой особенно важно высыпаться. Ночной сон помогает восстановить силы и сохранить внимание. ' +
          'Днём полезно гулять на свежем воздухе, а вечером — избегать ярких экранов. Режим сна и бодрствования влияет на качество учёбы.'
      )
    await page.getByLabel('Критерии').fill('о сне')
    await page.getByRole('button', { name: 'получить выжимку' }).click()
    await expect(page.getByText('результат', { exact: true })).toBeVisible()
    await expect(page.getByText(/локальный алгоритм/)).toBeVisible()
  })
})

test.describe('Читатель Orbita', () => {
  test('регистрация, лайк, закладка, комментарий, подписка и профиль', async ({ page }) => {
    const stamp = Date.now()
    const username = `e2e_${stamp}`
    await page.goto('/register')
    await page.getByLabel('Имя пользователя').fill(username)
    await page.getByLabel('Email').fill(`${username}@example.com`)
    await page.getByLabel('Пароль').fill('secret123')
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('link', { name: 'Профиль' }).first()).toBeVisible()

    await page.getByRole('link', { name: 'Утро, которое начинается с движения' }).first().click()
    await expect(page).toHaveURL(/\/post\/utro-kotoroe-nachinaetsya-s-dvizheniya/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Утро, которое начинается')
    await page.getByRole('button', { name: 'Нравится' }).click()
    await expect(page.getByRole('button', { name: 'Убрать лайк' })).toBeVisible()
    await page.getByRole('button', { name: 'Сохранить в закладки' }).click()
    await expect(page.getByRole('button', { name: 'Убрать из закладок' })).toBeVisible()

    await page.getByLabel('Текст комментария').fill(`Комментарий E2E ${stamp}`)
    await page.getByRole('button', { name: 'Отправить' }).click()
    await expect(page.getByText(`Комментарий E2E ${stamp}`)).toBeVisible()

    await page.getByRole('button', { name: 'подписаться на автора' }).click()
    await expect(page.getByRole('button', { name: 'вы подписаны' })).toBeVisible()

    await page.getByRole('link', { name: 'Профиль' }).first().click()
    await expect(page.getByRole('heading', { name: username })).toBeVisible()
    await expect(page.getByText('Утро, которое начинается с движения').first()).toBeVisible()

    await page.goto('/subscriptions')
    await expect(page.getByRole('heading', { name: 'Subscriptions' })).toBeVisible()
    await expect(page.getByText('valin3story').first()).toBeVisible()
    await expect(page.getByText('Утро, которое начинается с движения').first()).toBeVisible()

    await page.goto('/profile')
    await page.getByRole('button', { name: 'выйти' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('link', { name: /войти/ }).first()).toBeVisible()
  })
})
