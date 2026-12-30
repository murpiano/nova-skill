import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('keeps the recommendation visible and reveals supporting evidence', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Свой отдел.\s*Начать с вечера./,
  )
  await expect(
    page.getByRole('button', { name: 'Показать рекомендацию' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Раскрыть всё', exact: true }).click()
  const evidence = page.getByText('Показатели подрядчика', { exact: true })
  await evidence.focus()
  await evidence.press('Enter')
  await expect(
    page.getByText('В штате 12 менеджеров', { exact: false }),
  ).toBeVisible()
  await evidence.press('Enter')
  await expect(
    page.getByText('В штате 12 менеджеров', { exact: false }),
  ).not.toBeVisible()
  await expect(page.getByTestId('base-staff')).toHaveText('10')
})

test('switches months and funnel without changing unrelated staffing assumptions', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Раскрыть всё', exact: true }).click()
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
  await page.getByRole('button', { name: 'Раскрыть всё', exact: true }).click()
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
  for (const expanded of [false, true]) {
    if (expanded) {
      await page
        .getByRole('button', { name: 'Раскрыть всё', exact: true })
        .click()
    }
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(
      results.violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((node) => node.target),
      })),
      expanded ? 'Expanded report' : 'Compact report',
    ).toEqual([])
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
  }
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
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    /Свой отдел/,
  )
  await expect(page.getByTestId('summary-warm')).toHaveText('176')
  await expect(page.getByTestId('summary-hot')).toHaveText('18')
  await expect(page.getByText('10–12', { exact: true })).toBeVisible()
  await context.close()
})

test('keeps summaries visible and detailed controls out of the compact report', async ({
  page,
}) => {
  await expect(page.getByTestId('summary-warm')).toHaveText('176')
  await expect(page.getByTestId('summary-hot')).toHaveText('18')
  await expect(
    page.getByRole('button', { name: 'Спрос растёт.', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Посчитаем людей.', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Уменьшить число менеджеров' }),
  ).toHaveCount(0)
})

test('reveals details on hover without shifting the report and keeps the panel reachable', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Touch uses explicit opening')
  await page.evaluate(() => document.fonts.ready)
  const trigger = page.getByRole('button', {
    name: 'Спрос растёт.',
    exact: true,
  })
  await trigger.scrollIntoViewIfNeeded()
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  )
  await trigger.hover()
  const panel = page.getByRole('dialog', { name: 'Спрос растёт.', exact: true })
  await expect(panel).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(
    height,
  )
  const bounds = await panel.boundingBox()
  expect(bounds).not.toBeNull()
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + 60)
  await page.waitForTimeout(300)
  await expect(panel).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(panel).not.toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(
    height,
  )
})

test('pins a section on click or Enter and restores focus on Escape', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Keyboard and pointer flow')
  const trigger = page.getByRole('button', {
    name: 'Посчитаем людей.',
    exact: true,
  })
  const panel = page.getByRole('dialog', {
    name: 'Посчитаем людей.',
    exact: true,
  })
  for (const activation of ['click', 'keyboard', 'hover-click']) {
    await page.mouse.move(0, 0)
    if (activation === 'keyboard') {
      await trigger.focus()
      await trigger.press('Enter')
    } else {
      if (activation === 'hover-click') {
        await trigger.hover()
        await expect(panel).toBeVisible()
      }
      await trigger.click()
    }
    await expect(panel).toBeVisible()
    await page.keyboard.press('Tab')
    expect(
      await panel.evaluate((element) =>
        element.contains(document.activeElement),
      ),
      `${activation}: Tab keeps focus inside the pinned section`,
    ).toBe(true)
    await expect(panel).toBeVisible()
    await page.mouse.move(0, 0)
    await page.waitForTimeout(300)
    await expect(panel).toBeVisible()
    await expect(
      panel.getByRole('slider', { name: 'Менеджеров в смене' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel).not.toBeVisible()
    await expect(trigger).toBeFocused()
  }
})

test('opens and closes section details by touch while keeping the calculator usable', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Touch flow')
  await page
    .getByRole('button', { name: 'Посчитаем людей.', exact: true })
    .tap()
  const panel = page.getByRole('dialog', {
    name: 'Посчитаем людей.',
    exact: true,
  })
  await expect(panel).toBeVisible()
  await expect(async () => {
    const bounds = await panel.boundingBox()
    const viewport = page.viewportSize()!
    expect(bounds).not.toBeNull()
    expect(bounds!.height).toBeGreaterThanOrEqual(600)
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.y).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width)
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height)
  }).toPass()
  await panel.getByRole('button', { name: 'Уменьшить число менеджеров' }).tap()
  await expect(panel.getByTestId('status')).toHaveText('Дефицит')
  await expect(panel.getByTestId('hours')).toContainText('8')
  await panel.getByRole('button', { name: 'Закрыть раздел', exact: true }).tap()
  await expect(panel).not.toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('slider')).toHaveCount(0)
})

test('preserves the selected month when section details are reopened', async ({
  page,
}) => {
  const trigger = page.getByRole('button', {
    name: 'Спрос растёт.',
    exact: true,
  })
  await trigger.click()
  const panel = page.getByRole('dialog', { name: 'Спрос растёт.', exact: true })
  await panel
    .getByRole('radiogroup', { name: 'Период наблюдения' })
    .getByRole('radio', { name: 'Июнь', exact: true })
    .click()
  await expect(panel.getByTestId('warm-kpi')).toHaveText('92')
  await panel
    .getByRole('button', { name: 'Закрыть раздел', exact: true })
    .click()
  await expect(panel).not.toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await trigger.click()
  await expect(panel.getByTestId('warm-kpi')).toHaveText('92')
  await expect(panel.getByTestId('hot-kpi')).toHaveText('9')
  await expect(
    panel.getByRole('radio', { name: 'Июнь', exact: true }),
  ).toBeChecked()
})
