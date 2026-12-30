import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

async function waitForIntroReveal(page: Page) {
  await expect
    .poll(() =>
      page
        .locator('.intro-percent, .intro-navigation, .intro-reveal')
        .evaluateAll((elements) =>
          elements.every((element) => {
            const style = getComputedStyle(element)
            return (
              style.opacity === '1' &&
              ['none', 'blur(0px)'].includes(style.filter) &&
              (!element.classList.contains('intro-reveal') ||
                Number.parseFloat(style.getPropertyValue('--fog-radius')) ===
                  1600)
            )
          }),
        ),
    )
    .toBe(true)
}

test('reveals the recommendation and its supporting evidence', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Раскрыть первый экран' }).click()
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
  await page.getByRole('button', { name: 'Раскрыть первый экран' }).click()
  await waitForIntroReveal(page)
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
  await page
    .locator('[data-slot="dialog-content"], [data-slot="dialog-overlay"]')
    .evaluateAll(async (elements) => {
      await Promise.all(
        elements.flatMap((element) =>
          element
            .getAnimations({ subtree: true })
            .map((animation) => animation.finished),
        ),
      )
    })
  await expect(dialog).toHaveCSS('opacity', '1')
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
      await page.getByRole('button', { name: 'Раскрыть первый экран' }).click()
      await expect(page.getByTestId('hero-percent')).toBeVisible()
      await waitForIntroReveal(page)
      await expect
        .poll(() =>
          page.locator('.fog-body').evaluateAll((elements) =>
            elements.every((element) => {
              const style = getComputedStyle(element)
              const radius = Number.parseFloat(
                style.getPropertyValue('--fog-radius'),
              )
              const reach =
                Number.parseFloat(style.getPropertyValue('--fog-reach')) || 1600
              return (
                style.opacity === '1' &&
                ['none', 'blur(0px)'].includes(style.filter) &&
                Math.abs(radius - reach) < 0.1
              )
            }),
          ),
        )
        .toBe(true)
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

test('serves the centered figure and baseline report before JavaScript runs', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(baseURL!)
  await expect(page.getByTestId('hero-number')).toHaveText('64')
  await expect(page.getByTestId('hero-number')).toBeVisible()
  await expect(page.getByTestId('hero-percent')).not.toBeVisible()
  await expect(page.locator('#report-title')).toContainText(/Свой отдел/)
  await expect(page.locator('#report-title')).not.toBeVisible()
  await expect(page.getByTestId('summary-warm')).toHaveText('176')
  await expect(page.getByTestId('summary-hot')).toHaveText('18')
  await expect(page.getByText('10–12', { exact: true })).toBeVisible()
  await context.close()
})

test('keeps summaries visible and closed details out of keyboard and accessibility navigation', async ({
  page,
}) => {
  await expect(page.getByTestId('summary-warm')).toHaveText('176')
  await expect(page.getByTestId('summary-hot')).toHaveText('18')
  const demand = page.locator('section#demand')
  const trigger = demand.getByRole('button', { name: 'Спрос', exact: true })
  await expect(trigger).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  for (const id of ['demand', 'response', 'funnel', 'team', 'decision']) {
    const details = page.locator(`section#${id} #${id}-details`)
    await expect(details).toHaveAttribute('aria-hidden', 'true')
    await expect(details).toHaveAttribute('inert', '')
  }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Уменьшить число менеджеров' }),
  ).toHaveCount(0)
  await trigger.focus()
  await trigger.press('Tab')
  await expect(
    page.getByRole('button', { name: 'Ответ', exact: true }),
  ).toBeFocused()
})

test('reveals details inside the section on hover without shifting the report', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Touch uses explicit opening')
  await page.evaluate(() => document.fonts.ready)
  const section = page.locator('section#demand')
  const trigger = section.getByRole('button', { name: 'Спрос', exact: true })
  const details = section.locator('#demand-details')
  await trigger.scrollIntoViewIfNeeded()
  const measureLayout = () =>
    page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      followingSections: ['response', 'funnel', 'team', 'decision'].map(
        (id) => ({
          id,
          top:
            document.getElementById(id)!.getBoundingClientRect().top + scrollY,
        }),
      ),
    }))
  const layout = await measureLayout()
  const expectStableLayout = async () => {
    const current = await measureLayout()
    expect(current.height).toBe(layout.height)
    current.followingSections.forEach((section, index) => {
      expect(section.top).toBeCloseTo(layout.followingSections[index].top, 2)
    })
  }
  await trigger.hover()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(details).toHaveAttribute('aria-hidden', 'false')
  await expect(
    section.getByRole('region', { name: 'Спрос', exact: true }),
  ).toHaveCount(1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await details.hover({ position: { x: 40, y: 40 } })
  await page.waitForTimeout(300)
  await expect(details).toHaveAttribute('aria-hidden', 'false')
  await expectStableLayout()
  await expect(
    details.getByRole('radiogroup', { name: 'Период наблюдения' }),
  ).toBeVisible()
  await details.getByRole('radio', { name: 'Июнь', exact: true }).click()
  await expect(section.getByTestId('warm-kpi')).toHaveText('92')
  const response = page.locator('section#response')
  await response.getByRole('button', { name: 'Ответ', exact: true }).hover()
  await expect(details).toHaveAttribute('aria-hidden', 'true')
  await expect(response.locator('#response-details')).toHaveAttribute(
    'aria-hidden',
    'false',
  )
  await page.mouse.move(0, 0)
  await expect(response.locator('#response-details')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  await expect(details).toHaveAttribute('aria-hidden', 'true')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expectStableLayout()
})

test('opens inline details by click, Enter or Space and restores focus on Escape', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Keyboard and pointer flow')
  const section = page.locator('section#team')
  const trigger = section.getByRole('button', { name: 'Команда', exact: true })
  const details = section.locator('#team-details')
  for (const activation of ['click', 'Enter', 'Space']) {
    await page.mouse.move(0, 0)
    if (activation === 'click') {
      await trigger.click()
    } else {
      await trigger.focus()
      await trigger.press(activation)
    }
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(details).toHaveAttribute('aria-hidden', 'false')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.keyboard.press('Tab')
    expect(
      await details.evaluate((element) =>
        element.contains(document.activeElement),
      ),
      `${activation}: Tab reaches controls inside the expanded section`,
    ).toBe(true)
    await page.mouse.move(0, 0)
    await page.waitForTimeout(300)
    await expect(details).toHaveAttribute('aria-hidden', 'false')
    await expect(
      details.getByRole('slider', { name: 'Менеджеров в смене' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(details).toHaveAttribute('aria-hidden', 'true')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
    await expect(page.getByRole('slider')).toHaveCount(0)
  }
})

test('opens and closes inline details by touch while keeping the calculator usable', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Touch flow')
  const section = page.locator('section#team')
  const trigger = section.getByRole('button', { name: 'Команда', exact: true })
  const details = section.locator('#team-details')
  await trigger.tap()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(details).toHaveAttribute('aria-hidden', 'false')
  await expect(
    section.getByRole('region', { name: 'Команда', exact: true }),
  ).toHaveCount(1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const triggerBounds = await trigger.boundingBox()
  const detailsBounds = await details.boundingBox()
  expect(detailsBounds!.y).toBeGreaterThanOrEqual(
    triggerBounds!.y + triggerBounds!.height,
  )
  await details
    .getByRole('button', { name: 'Уменьшить число менеджеров' })
    .tap()
  await expect(details.getByTestId('status')).toHaveText('Дефицит')
  await expect(details.getByTestId('hours')).toContainText('8')
  await trigger.tap()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(details).toHaveAttribute('aria-hidden', 'true')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('slider')).toHaveCount(0)
})

test('preserves the selected month when inline details are reopened', async ({
  page,
}) => {
  const section = page.locator('section#demand')
  const trigger = section.getByRole('button', { name: 'Спрос', exact: true })
  const details = section.locator('#demand-details')
  await trigger.click()
  await details
    .getByRole('radiogroup', { name: 'Период наблюдения' })
    .getByRole('radio', { name: 'Июнь', exact: true })
    .click()
  await expect(section.getByTestId('warm-kpi')).toHaveText('92')
  await trigger.click()
  await expect(details).toHaveAttribute('aria-hidden', 'true')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await trigger.click()
  await expect(details).toHaveAttribute('aria-hidden', 'false')
  await expect(section.getByTestId('warm-kpi')).toHaveText('92')
  await expect(details.getByTestId('hot-kpi')).toHaveText('9')
  await expect(
    details.getByRole('radio', { name: 'Июнь', exact: true }),
  ).toBeChecked()
})

test('starts with only the centered 64 and keeps the header and copy out of navigation', async ({
  page,
}, testInfo) => {
  await page.evaluate(() => document.fonts.ready)
  const hero = page.locator('section#top')
  const number = page.getByTestId('hero-number')
  const trigger = hero.getByRole('button', { name: 'Раскрыть первый экран' })
  await expect(number).toHaveText('64')
  await expect(number).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('hero-percent')).not.toBeVisible()
  for (const id of ['hero-navigation', 'hero-details']) {
    await expect(page.locator(`#${id}`)).toHaveAttribute('aria-hidden', 'true')
    await expect(page.locator(`#${id}`)).toHaveAttribute('inert', '')
  }
  await expect(hero.getByRole('navigation')).toHaveCount(0)
  await expect(hero.getByRole('heading')).toHaveCount(0)
  await expect(
    hero.getByRole('button', { name: 'Показать рекомендацию' }),
  ).toHaveCount(0)
  const heroBounds = await hero.boundingBox()
  const numberBounds = await number.boundingBox()
  expect(numberBounds!.x + numberBounds!.width / 2).toBeCloseTo(
    heroBounds!.x + heroBounds!.width / 2,
    0,
  )
  expect(numberBounds!.y + numberBounds!.height / 2).toBeCloseTo(
    heroBounds!.y + heroBounds!.height / 2,
    0,
  )
  const compactViewport =
    testInfo.project.name === 'mobile'
      ? { width: 320, height: 568 }
      : { width: 1280, height: 600 }
  await page.setViewportSize(compactViewport)
  await expect
    .poll(async () => {
      const bounds = await number.boundingBox()
      return bounds!.y + bounds!.height / 2
    })
    .toBeCloseTo(compactViewport.height / 2, 0)
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('hero-percent')).not.toBeVisible()
  await trigger.focus()
  await trigger.press('Tab')
  await expect(
    page.getByRole('button', { name: 'Спрос', exact: true }),
  ).toBeFocused()
})

test('reveals the first screen and header together on hover without moving the number or report', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Touch uses explicit opening')
  await page.evaluate(() => document.fonts.ready)
  const hero = page.locator('section#top')
  const trigger = hero.getByRole('button', { name: 'Раскрыть первый экран' })
  const measureLayout = () =>
    page.evaluate(() => {
      const number = document.querySelector('[data-testid="hero-number"]')!
      const hero = document.getElementById('top')!
      const demand = document.getElementById('demand')!
      const numberBounds = number.getBoundingClientRect()
      return {
        height: document.documentElement.scrollHeight,
        number: {
          left: numberBounds.left,
          top: numberBounds.top + scrollY,
          width: numberBounds.width,
          height: numberBounds.height,
        },
        heroHeight: hero.getBoundingClientRect().height,
        demandTop: demand.getBoundingClientRect().top + scrollY,
      }
    })
  const layout = await measureLayout()
  await trigger.hover()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('hero-percent')).toBeVisible()
  await expect(page.locator('#hero-navigation')).toHaveAttribute(
    'aria-hidden',
    'false',
  )
  await expect(page.locator('#hero-navigation')).not.toHaveAttribute('inert')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(
    hero.getByRole('button', { name: 'Показать рекомендацию' }),
  ).toBeVisible()
  await page.locator('#hero-navigation').hover()
  await page.waitForTimeout(300)
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  expect(await measureLayout()).toEqual(layout)
  await page.mouse.move(-10, -10)
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('hero-percent')).not.toBeVisible()
  await expect(page.locator('#hero-navigation')).toHaveAttribute('inert', '')
  expect(await measureLayout()).toEqual(layout)
})

test('opens the first screen with keyboard and restores the 64 focus on Escape', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Keyboard flow')
  const hero = page.locator('section#top')
  const trigger = hero.getByRole('button', { name: 'Раскрыть первый экран' })
  for (const activation of ['Enter', 'Space']) {
    await trigger.focus()
    await trigger.press(activation)
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByTestId('hero-percent')).toBeVisible()
    await page.keyboard.press('Tab')
    expect(
      await page
        .locator('#hero-navigation')
        .evaluate((element) => element.contains(document.activeElement)),
    ).toBe(true)
    await page.mouse.move(-10, -10)
    await page.waitForTimeout(300)
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
    await expect(page.locator('#hero-navigation')).toHaveAttribute('inert', '')
    await expect(page.locator('#hero-details')).toHaveAttribute('inert', '')
  }
})

test('opens and closes the first screen by touch without shifting following sections', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Touch flow')
  await page.evaluate(() => document.fonts.ready)
  const trigger = page.getByRole('button', { name: 'Раскрыть первый экран' })
  const measureLayout = () =>
    page
      .locator('#demand')
      .evaluate((element) => element.getBoundingClientRect().top + scrollY)
  const demandTop = await measureLayout()
  await trigger.tap()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('hero-percent')).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Разделы отчёта' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await measureLayout()).toBe(demandTop)
  await trigger.tap()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('hero-percent')).not.toBeVisible()
  await expect(page.locator('#hero-navigation')).toHaveAttribute('inert', '')
  await expect(page.locator('#hero-details')).toHaveAttribute('inert', '')
  expect(await measureLayout()).toBe(demandTop)
})
