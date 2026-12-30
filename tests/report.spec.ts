import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('switches demand windows by keyboard without changing report assumptions', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const windows = page.getByRole('radiogroup', { name: 'Окно обращений' })
  const evening = windows.getByRole('radio', { name: 'Вечерние 4 часа' })
  const rest = windows.getByRole('radio', { name: 'Остальное время' })
  const share = page.getByTestId('clock-share')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Спрос\s*не\s*по\s*расписанию\./,
  )
  await expect(windows).toBeVisible()
  await expect(evening).toBeChecked()
  await expect(share).toBeVisible()
  await expect(share).toHaveText('64%')

  await evening.focus()
  await evening.press('ArrowRight')
  await expect(rest).toBeFocused()
  await expect(rest).toBeChecked()
  await expect(share).toHaveText('36%')
  await expect(page.getByTestId('warm-kpi')).toHaveText('176')
  await expect(page.getByTestId('hot-kpi')).toHaveText('18')
  await expect(page.getByTestId('base-staff')).toHaveText('10')

  await rest.press('ArrowLeft')
  await expect(evening).toBeChecked()
  await expect(share).toBeVisible()
  await expect(share).toHaveText('64%')
})

test('switches months and funnel without changing unrelated staffing assumptions', async ({
  page,
}) => {
  await expect(page.getByTestId('warm-kpi')).toHaveText('176')
  await page
    .getByRole('radiogroup', { name: 'Период наблюдения' })
    .getByRole('radio', { name: 'Июнь', exact: true })
    .click()
  await expect(page.getByTestId('warm-kpi')).toHaveText('92')
  await expect(page.getByTestId('hot-kpi')).toHaveText('9')
  await page
    .getByRole('radiogroup', { name: 'Период наблюдения' })
    .getByRole('radio', { name: 'Июль', exact: true })
    .click()
  await expect(page.getByTestId('warm-kpi')).toHaveText('127')
  await page
    .getByRole('button', {
      name: 'Август: 176 тёплых контактов, 18 горячих заявок в день',
    })
    .click()
  await expect(page.getByTestId('hot-kpi')).toHaveText('18')
  await page.getByRole('radio', { name: 'Горячие заявки', exact: true }).click()
  await expect(page.getByTestId('conversion')).toHaveText('43%')
  await page
    .getByRole('radio', { name: 'Тёплые контакты', exact: true })
    .click()
  await expect(page.getByTestId('conversion')).toHaveText('7%')
  await expect(page.getByTestId('base-staff')).toHaveText('10')
})

test('recalculates workload, status, schedules and reserve', async ({
  page,
}) => {
  await expect(page.getByTestId('status')).toHaveText('Баланс')
  await page.getByRole('button', { name: 'Уменьшить число менеджеров' }).click()
  await expect(page.getByTestId('status')).toHaveText('Дефицит')
  await expect(page.getByTestId('hours')).toContainText('8')
  const slider = page.getByRole('slider', { name: 'Менеджеров в смене' })
  await slider.focus()
  await slider.press('ArrowRight')
  await expect(page.getByTestId('status')).toHaveText('Баланс')
  await slider.press('ArrowRight')
  await expect(page.getByTestId('status')).toHaveText('Резерв')
  await expect(page.getByTestId('hours')).toHaveText('6 ч / день')
  await slider.press('Home')
  await expect(
    page.getByRole('button', { name: 'Уменьшить число менеджеров' }),
  ).toBeDisabled()
  await slider.press('End')
  await expect(
    page.getByRole('button', { name: 'Увеличить число менеджеров' }),
  ).toBeDisabled()
  await page.getByRole('radio', { name: '6/1', exact: true }).click()
  await expect(page.getByTestId('base-staff')).toHaveText('9')
  await expect(page.getByTestId('reserve-staff')).toHaveText('10')
  await page.getByRole('radio', { name: '5/2', exact: true }).click()
  await page.getByRole('radio', { name: '30%', exact: true }).click()
  await expect(page.getByTestId('reserve-staff')).toHaveText('13')
  await page.getByRole('radio', { name: '0%', exact: true }).click()
  await expect(page.getByTestId('reserve-staff')).toHaveText('10')
  await page.getByText('Как устроен расчёт', { exact: false }).click()
  await expect(
    page.getByText('Сначала округляем смену', { exact: false }),
  ).toBeVisible()
})

test('opens recommendation, traps focus and restores it on Escape', async ({
  page,
}) => {
  const trigger = page
    .getByRole('button', { name: 'Показать рекомендацию' })
    .first()
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByRole('heading', {
      name: 'Свою команду стоит проверить в пилоте.',
    }),
  ).toBeVisible()
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab')
    expect(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
    ).toBe(true)
  }
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => node.target),
    })),
  ).toEqual([])
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(trigger).toBeFocused()
})

test('has no accessibility violations, overflow or runtime errors', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => node.target),
    })),
  ).toEqual([])
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})

test('serves the decision and baseline figures before JavaScript runs', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(baseURL!)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Спрос/)
  await expect(page.getByTestId('warm-kpi')).toHaveText('176')
  await expect(page.getByTestId('base-staff')).toHaveText('10')
  await context.close()
})
