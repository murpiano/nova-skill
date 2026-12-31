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

async function revealVisibilityToggle(page: Page) {
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    if ((await page.locator('section[data-open="true"]').count()) === 0) {
      await page.getByRole('button', { name: 'Раскрыть первый экран' }).tap()
    } else {
      await page.touchscreen.tap(1, 1)
    }
  } else {
    await page.mouse.move(1, 1)
  }
  await expect(page.locator('.visibility-control')).toHaveCSS('opacity', '1')
  return page.getByRole('switch', { name: 'Скрывать содержимое' })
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
  await (await revealVisibilityToggle(page)).uncheck()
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
  await (await revealVisibilityToggle(page)).uncheck()
  await expect(page.getByTestId('warm-kpi')).toHaveText('176')
  await expect(page.locator('#demand .fog-context')).toHaveText(
    'Тёплые контакты в день',
  )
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
  await expect(page.locator('#demand .fog-context')).toHaveText(
    'Тёплые контакты в день',
  )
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
  await (await revealVisibilityToggle(page)).uncheck()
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
  await trigger.scrollIntoViewIfNeeded()
  const measureBackground = () =>
    page.evaluate(() => ({
      scrollY,
      width: document.documentElement.clientWidth,
      elements: ['body', '#report', '#top', '.intro-number', '#demand'].map(
        (selector) => {
          const box = document.querySelector(selector)!.getBoundingClientRect()
          return {
            selector,
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
          }
        },
      ),
    }))
  const background = await measureBackground()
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
  expect(await measureBackground()).toEqual(background)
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
  await expect.poll(measureBackground).toEqual(background)
})

test('restores recommendation focus while the whole report stays revealed', async ({
  page,
}) => {
  const toggle = await revealVisibilityToggle(page)
  await toggle.uncheck()
  await waitForIntroReveal(page)
  const trigger = page.getByRole('button', { name: 'Показать рекомендацию' })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(trigger).toBeFocused()
  await expect(toggle).not.toBeChecked()
  for (const id of [
    'top',
    'demand',
    'response',
    'funnel',
    'team',
    'decision',
  ]) {
    await expect(page.locator(`section#${id}`)).toHaveAttribute(
      'data-open',
      'true',
    )
  }
})

test('reveals the global toggle with content and preserves keyboard access', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name === 'mobile',
    'Pointer and keyboard visibility',
  )
  const control = page.locator('.visibility-control')
  const toggle = page.getByRole('switch', { name: 'Скрывать содержимое' })
  await expect(control).toHaveCSS('opacity', '0')
  await expect(toggle).toBeChecked()
  await page.mouse.move(1, 1)
  await expect(control).toHaveCSS('opacity', '1')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(control).toHaveCSS('opacity', '0')
  await page.mouse.move(2, 2)
  await expect(control).toHaveCSS('opacity', '1')
  await page.mouse.move(-10, -10)
  await expect(control).toHaveCSS('opacity', '0')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(toggle).toBeFocused()
  await expect(control).toHaveCSS('opacity', '1')
  await toggle.press('Space')
  await expect(toggle).not.toBeChecked()
})

test('conceals every section when the pointer leaves the viewport, including pinned details', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Mouse viewport exit')
  const section = page.locator('#demand')
  await section.scrollIntoViewIfNeeded()
  await section.getByRole('button', { name: 'Спрос', exact: true }).click()
  await expect(section).toHaveAttribute('data-open', 'true')
  await section.getByRole('radio', { name: 'Июнь', exact: true }).click()
  await page.mouse.move(-10, -10)
  await expect(page.locator('.visibility-control')).toHaveCSS('opacity', '0')
  await expect(
    section.getByRole('button', { name: 'Спрос', exact: true }),
  ).toBeFocused()
  await expect(page.locator('.fog-section[data-open="true"]')).toHaveCount(0)
  await expect(page.locator('#top')).toHaveAttribute('data-open', 'false')
  await page.waitForTimeout(400)
  await expect(page.locator('.fog-section[data-open="true"]')).toHaveCount(0)
  await section.hover()
  await expect(section).toHaveAttribute('data-open', 'true')
  await page.getByRole('switch', { name: 'Скрывать содержимое' }).click()
  await page.mouse.move(-10, -10)
  await expect(section).toHaveAttribute('data-open', 'true')
})

test('reveals content and the global toggle together on touch and keeps it available', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Touch visibility')
  const control = page.locator('.visibility-control')
  const toggle = page.getByRole('switch', { name: 'Скрывать содержимое' })
  await expect(control).toHaveCSS('opacity', '0')
  await page.touchscreen.tap(1, 1)
  await expect(control).toHaveCSS('opacity', '0')
  await expect(page.locator('#top')).toHaveAttribute('data-open', 'false')
  await page.getByRole('button', { name: 'Раскрыть первый экран' }).tap()
  await expect(page.locator('#top')).toHaveAttribute('data-open', 'true')
  await expect(control).toHaveCSS('opacity', '1')
  await expect(toggle).toBeChecked()
  await page.locator('#demand').scrollIntoViewIfNeeded()
  await expect(control).toHaveCSS('opacity', '1')
  await toggle.tap()
  await expect(toggle).not.toBeChecked()
  await expect(page.locator('#demand-details')).toHaveAttribute(
    'aria-hidden',
    'false',
  )
})

test('starts the switch and content reveal in the same animation frame', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Pointer reveal timing')
  for (const [id, contentSelector] of [
    ['top', '.intro-navigation'],
    ['demand', '#demand .fog-body'],
  ]) {
    await page.mouse.move(-10, -10)
    await page.reload()
    await page.evaluate(() => document.fonts.ready)
    await page
      .locator(`#${id}`)
      .evaluate((element) =>
        element.scrollIntoView({ block: 'center', behavior: 'instant' }),
      )
    await page.evaluate((selector) => {
      const control = document.querySelector('.visibility-control')!
      const content = document.querySelector(selector)!
      const frames: { control: number; content: number }[] = []
      const capture = { running: true, frames }
      Object.assign(window, { revealCapture: capture })
      function sample() {
        frames.push({
          control: Number(getComputedStyle(control).opacity),
          content: Number(getComputedStyle(content).opacity),
        })
        if (capture.running) requestAnimationFrame(sample)
      }
      sample()
    }, contentSelector)
    const box = (await page.locator(`#${id}`).boundingBox())!
    await page.mouse.move(box.x + 8, Math.max(50, box.y + box.height / 2))
    await expect(page.locator('.visibility-control')).toHaveCSS('opacity', '1')
    await expect(page.locator(contentSelector)).toHaveCSS('opacity', '1')
    const frames = await page.evaluate(() => {
      const capture = (
        window as typeof window & {
          revealCapture: {
            running: boolean
            frames: { control: number; content: number }[]
          }
        }
      ).revealCapture
      capture.running = false
      return capture.frames
    })
    expect(frames[0], `${id}: both start hidden`).toEqual({
      control: 0,
      content: 0,
    })
    expect(frames.some((frame) => frame.control > 0 && frame.control < 1)).toBe(
      true,
    )
    expect(
      Math.max(
        ...frames.map((frame) => Math.abs(frame.control - frame.content)),
      ),
      `${id}: no early switch or faster fade`,
    ).toBeLessThan(0.02)
  }
})

test('tracks document scrolling, resize and disclosure height with a quiet progress line', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const progress = page.locator('.scroll-progress')
  await expect(progress).toHaveAttribute('aria-hidden', 'true')
  await expect(progress).toHaveCSS('height', '2px')
  await expect(progress).toHaveCSS('position', 'fixed')
  await expect(progress).toHaveCSS('pointer-events', 'none')
  await expect(progress).toHaveCSS('opacity', '0.22')
  expect(
    await progress.evaluate(
      (element) =>
        getComputedStyle(element).backgroundColor ===
        getComputedStyle(document.querySelector('.visibility-track')!)
          .backgroundColor,
    ),
  ).toBe(true)

  const measurement = () =>
    progress.evaluate((element) => {
      const root = document.documentElement
      const range = root.scrollHeight - root.clientHeight
      return {
        actual: new DOMMatrixReadOnly(getComputedStyle(element).transform).a,
        expected: range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0,
        scrollY,
        height: root.scrollHeight,
      }
    })
  const expectCurrentProgress = async () => {
    await expect
      .poll(async () => {
        const { actual, expected } = await measurement()
        return Math.abs(actual - expected)
      })
      .toBeLessThan(0.002)
  }
  await expectCurrentProgress()
  expect((await measurement()).actual).toBe(0)
  await (await revealVisibilityToggle(page)).uncheck()
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }))
  await expectCurrentProgress()
  const beforeDisclosure = await measurement()
  expect(beforeDisclosure.actual).toBeGreaterThan(0)
  await page.locator('#demand details').evaluate((element) => {
    ;(element as HTMLDetailsElement).open = true
  })
  await expect
    .poll(async () => (await measurement()).height)
    .toBeGreaterThan(beforeDisclosure.height)
  await expectCurrentProgress()
  const afterDisclosure = await measurement()
  expect(afterDisclosure.scrollY).toBe(beforeDisclosure.scrollY)
  expect(afterDisclosure.actual).toBeLessThan(beforeDisclosure.actual)

  const viewport = page.viewportSize()!
  await page.setViewportSize({
    width: viewport.width,
    height: viewport.height - 100,
  })
  await expectCurrentProgress()
  await page.evaluate(() =>
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    }),
  )
  await expect.poll(async () => (await measurement()).actual).toBe(1)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(async () => (await measurement()).actual).toBe(0)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})

test('switches hiding for the whole report without resetting selected data', async ({
  page,
}, testInfo) => {
  const toggle = page.getByRole('switch', { name: 'Скрывать содержимое' })
  const sections = ['top', 'demand', 'response', 'funnel', 'team', 'decision']
  const expectReportState = async (open: boolean) => {
    for (const id of sections) {
      await expect(page.locator(`section#${id}`)).toHaveAttribute(
        'data-open',
        String(open),
      )
    }
    await expect(page.locator('#hero-navigation')).toHaveAttribute(
      'aria-hidden',
      String(!open),
    )
    await expect(page.locator('#hero-details')).toHaveAttribute(
      'aria-hidden',
      String(!open),
    )
    for (const id of sections.slice(1)) {
      await expect(page.locator(`#${id}-details`)).toHaveAttribute(
        'aria-hidden',
        String(!open),
      )
    }
  }
  await expect(page.locator('.visibility-control')).toHaveCSS('opacity', '0')
  await expect(toggle).toBeChecked()
  await expect(toggle).toHaveAttribute('title', 'Скрывать содержимое')
  await expectReportState(false)
  await expect(
    page.getByRole('button', { name: /^Свернуть/, includeHidden: true }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', {
      name: 'Раскрыть всё',
      exact: true,
      includeHidden: true,
    }),
  ).toHaveCount(0)

  await revealVisibilityToggle(page)
  await toggle.uncheck()
  await expect(toggle).not.toBeChecked()
  await expectReportState(true)
  await waitForIntroReveal(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Разделы отчёта' }),
  ).toBeVisible()
  await page
    .getByRole('radiogroup', { name: 'Период наблюдения' })
    .getByRole('radio', { name: 'Июнь', exact: true })
    .click()
  await page.getByRole('button', { name: 'Уменьшить число менеджеров' }).click()
  await expect(page.getByTestId('warm-kpi')).toHaveText('92')
  await expect(page.getByTestId('status')).toHaveText('Дефицит')
  await page
    .locator('#decision')
    .evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
  await page.mouse.move(-10, -10)
  await page.waitForTimeout(300)
  await expectReportState(true)

  await revealVisibilityToggle(page)
  await toggle.check()
  await expect(toggle).toBeChecked()
  await expectReportState(false)
  await expect(page.getByTestId('summary-warm')).toHaveText('92')
  await toggle.focus()
  await toggle.press('Space')
  await expect(toggle).not.toBeChecked()
  await expectReportState(true)
  await expect(
    page.getByRole('radio', { name: 'Июнь', exact: true }),
  ).toBeChecked()
  await expect(
    page.getByRole('slider', { name: 'Менеджеров в смене' }),
  ).toHaveAttribute('aria-valuenow', '6')
  await expect(page.getByTestId('status')).toHaveText('Дефицит')
  await toggle.press('Space')
  await expect(toggle).toBeChecked()
  await expectReportState(false)
  const demand = page.locator('#demand')
  const trigger = demand.getByRole('button', { name: 'Спрос', exact: true })
  if (testInfo.project.name === 'mobile') await trigger.tap()
  else await trigger.hover()
  await expect(demand).toHaveAttribute('data-open', 'true')
  await expect(
    demand.getByRole('radio', { name: 'Июнь', exact: true }),
  ).toBeChecked()
  await expect(page.locator('#team')).toHaveAttribute('data-open', 'false')
  await page.reload()
  await expect(toggle).toBeChecked()
  await expectReportState(false)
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
      await (await revealVisibilityToggle(page)).uncheck()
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
    const section = page.locator(`section#${id}`)
    const details = section.locator(`#${id}-details`)
    await expect(details).toHaveAttribute('aria-hidden', 'true')
    await expect(details).toHaveAttribute('inert', '')
    for (const label of await section.locator('.fog-title, .fog-unit').all()) {
      await expect(label).not.toBeVisible()
    }
  }
  await expect(page.locator('#response .fog-unit')).toHaveText('ч')
  await expect(page.locator('#funnel .fog-unit')).toHaveText('%')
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

test('reveals section titles and units without moving their numbers', async ({
  page,
}, testInfo) => {
  await page.evaluate(() => document.fonts.ready)
  for (const [id, title] of [
    ['demand', 'Спрос'],
    ['response', 'Ответ'],
    ['funnel', 'Оплаты'],
    ['team', 'Команда'],
    ['decision', 'Пилот'],
  ]) {
    const section = page.locator(`section#${id}`)
    const trigger = section.getByRole('button', { name: title, exact: true })
    const labels = section.locator('.fog-title, .fog-unit')
    const expectNumberAligned = async () => {
      if (testInfo.project.name === 'mobile') return
      await expect
        .poll(
          () =>
            section.evaluate((element) => {
              const number = element
                .querySelector('.fog-number')!
                .getBoundingClientRect()
              const details = element
                .querySelector('.fog-details')!
                .getBoundingClientRect()
              return Math.abs(
                number.top +
                  number.height / 2 -
                  details.top -
                  details.height / 2,
              )
            }),
          `${title}: number is vertically centered against its details`,
        )
        .toBeLessThan(0.5)
    }
    await trigger.scrollIntoViewIfNeeded()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    for (const label of await labels.all())
      await expect(label).not.toBeVisible()
    const measureNumbers = () =>
      section
        .locator('.fog-number > span')
        .first()
        .evaluate((element) => {
          const walker = document.createTreeWalker(
            element,
            NodeFilter.SHOW_TEXT,
          )
          const boxes = []
          let node: Node | null
          while ((node = walker.nextNode())) {
            if (
              !node.textContent?.trim() ||
              node.parentElement?.closest('.fog-unit')
            )
              continue
            const range = document.createRange()
            range.selectNodeContents(node)
            const box = range.getBoundingClientRect()
            boxes.push({
              left: box.left,
              top: box.top + scrollY,
              width: box.width,
              height: box.height,
            })
          }
          return boxes
        })
    await expectNumberAligned()
    const numbers = await measureNumbers()
    expect(numbers.length).toBeGreaterThan(0)
    if (testInfo.project.name === 'mobile') await trigger.tap()
    else await trigger.hover()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    for (const label of await labels.all()) {
      await expect(label).toBeVisible()
      await expect(label).toHaveCSS('opacity', '1')
    }
    expect(await measureNumbers()).toEqual(numbers)
    await expectNumberAligned()
    if (id === 'demand' && testInfo.project.name !== 'mobile') {
      const disclosure = section.locator('details.disclosure')
      await disclosure.locator('summary').click()
      await expect(disclosure).toHaveAttribute('open', '')
      await expectNumberAligned()
      await disclosure.locator('summary').click()
      await expect(disclosure).not.toHaveAttribute('open')
      await expectNumberAligned()
      expect(await measureNumbers()).toEqual(numbers)
    }
    if (testInfo.project.name === 'mobile') await trigger.tap()
    else await page.mouse.move(-10, -10)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    for (const label of await labels.all())
      await expect(label).not.toBeVisible()
    expect(await measureNumbers()).toEqual(numbers)
    await expectNumberAligned()
  }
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
  await page.mouse.move(-10, -10)
  await expect(response.locator('#response-details')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  await expect(details).toHaveAttribute('aria-hidden', 'true')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expectStableLayout()
})

test('reveals each section across the viewport and keeps its controls usable', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Touch uses explicit opening')
  await page.evaluate(() => document.fonts.ready)
  const ids = ['top', 'demand', 'response', 'funnel', 'team', 'decision']
  for (const id of ids) {
    const section = page.locator(`section#${id}`)
    await section.evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
    const positions = await section.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const width = document.documentElement.getBoundingClientRect().right
      return {
        y: Math.min(innerHeight - 1, Math.max(1, box.top + box.height / 2)),
        x: [1, Math.floor(width / 2), width - 1],
      }
    })
    for (const x of positions.x) {
      await page.mouse.move(-10, -10)
      await expect(section).toHaveAttribute('data-open', 'false')
      await page.mouse.move(x, positions.y)
      await expect(section).toHaveAttribute('data-open', 'true')
      if (id === 'top') {
        await expect(page.locator('#hero-navigation')).toHaveAttribute(
          'aria-hidden',
          'false',
        )
      } else {
        await expect(section.locator(`#${id}-details`)).toHaveAttribute(
          'aria-hidden',
          'false',
        )
      }
    }
    if (id === 'demand') {
      await section.getByRole('radio', { name: 'Июнь', exact: true }).click()
      await expect(section.getByTestId('warm-kpi')).toHaveText('92')
    }
    if (id === 'team') {
      await section
        .getByRole('button', { name: 'Уменьшить число менеджеров' })
        .click()
      await expect(section.getByTestId('status')).toHaveText('Дефицит')
    }
    const previous = ids[ids.indexOf(id) - 1]
    if (previous)
      await expect(page.locator(`section#${previous}`)).toHaveAttribute(
        'data-open',
        'false',
      )
  }
  await page.mouse.move(-10, -10)
  await expect(page.locator('section#decision')).toHaveAttribute(
    'data-open',
    'false',
  )
})

test('follows a stationary pointer through sections when scrolling down and back up', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Mouse wheel interaction')
  await page.evaluate(() => document.fonts.ready)
  const pointer = { x: 1, y: Math.floor(page.viewportSize()!.height / 2) }
  await page.mouse.move(pointer.x, pointer.y)
  await expect(page.locator('section#top')).toHaveAttribute('data-open', 'true')
  const ids = ['top', 'demand', 'response', 'funnel', 'team', 'decision']
  for (const id of [
    'demand',
    'response',
    'funnel',
    'team',
    'decision',
    'team',
    'funnel',
    'response',
    'demand',
    'top',
  ]) {
    const section = page.locator(`section#${id}`)
    const delta = await section.evaluate((element, pointerY) => {
      const box = element.getBoundingClientRect()
      return box.top + box.height / 2 - pointerY
    }, pointer.y)
    await page.mouse.wheel(0, delta)
    await expect
      .poll(() =>
        page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.closest('section')?.id,
          pointer,
        ),
      )
      .toBe(id)
    await expect(section).toHaveAttribute('data-open', 'true')
    const details = id === 'top' ? '#hero-details' : `#${id}-details`
    await expect(section.locator(details)).toHaveAttribute(
      'aria-hidden',
      'false',
    )
    for (const other of ids.filter((other) => other !== id)) {
      await expect(page.locator(`section#${other}`)).toHaveAttribute(
        'data-open',
        'false',
      )
    }
  }
})

test('reveals the hero and hidden toggle on wheel without pointer movement after reload', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Mouse wheel interaction')
  const viewport = page.viewportSize()!
  const pointer = {
    x: Math.floor(viewport.width / 2),
    y: Math.floor(viewport.height / 2),
  }
  await page.mouse.move(pointer.x, pointer.y)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  const control = page.locator('.visibility-control')
  await expect(control).toHaveCSS('opacity', '0')
  const hero = page.locator('section#top')
  await expect(hero).toHaveAttribute('data-open', 'false')
  const beforeScroll = await page.evaluate(() => scrollY)
  await page.mouse.wheel(0, 120)
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(beforeScroll)
  await expect(control).toHaveCSS('opacity', '1')
  await expect(hero).toHaveAttribute('data-open', 'true')
  await expect(hero.locator('#hero-details')).toHaveAttribute(
    'aria-hidden',
    'false',
  )
  await expect(
    page.getByRole('switch', { name: 'Скрывать содержимое' }),
  ).toBeChecked()
  let previousId = 'top'
  for (const id of ['response', 'demand', 'response', 'demand', 'top']) {
    const section = page.locator(`section#${id}`)
    const delta = await section.evaluate((element, pointerY) => {
      const box = element.getBoundingClientRect()
      return box.top + box.height / 2 - pointerY
    }, pointer.y)
    await page.mouse.wheel(0, delta)
    await expect
      .poll(() =>
        page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.closest('section')?.id,
          pointer,
        ),
      )
      .toBe(id)
    await expect(section).toHaveAttribute('data-open', 'true')
    await expect(page.locator(`section#${previousId}`)).toHaveAttribute(
      'data-open',
      'false',
    )
    previousId = id
  }
})

test('closes the hovered section on pointer exit after scrolling to another section', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Mouse wheel interaction')
  await page.evaluate(() => document.fonts.ready)
  const height = page.viewportSize()!.height
  const demand = page.locator('section#demand')
  const response = page.locator('section#response')
  const pointer = { x: 1, y: Math.floor(height / 4) }
  await page.mouse.move(pointer.x, pointer.y)
  const delta = await demand.evaluate(
    (element, viewportHeight) =>
      element.getBoundingClientRect().bottom - viewportHeight / 2,
    height,
  )
  await page.mouse.wheel(0, delta)
  await expect
    .poll(() =>
      page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('section')?.id,
        pointer,
      ),
    )
    .toBe('demand')
  await expect(demand).toHaveAttribute('data-open', 'true')
  await page.mouse.move(pointer.x, Math.floor((height * 3) / 4))
  await expect(response).toHaveAttribute('data-open', 'true')
  await expect(demand).toHaveAttribute('data-open', 'false')
  await page.mouse.move(-10, -10)
  await expect(response).toHaveAttribute('data-open', 'false')
  await expect(page.locator('section[data-open="true"]')).toHaveCount(0)
})

test('opens inline details by click, Enter or Space and restores focus on Escape', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Keyboard and pointer flow')
  const section = page.locator('section#team')
  const trigger = section.getByRole('button', { name: 'Команда', exact: true })
  const details = section.locator('#team-details')
  for (const activation of ['click', 'Enter', 'Space']) {
    await page.mouse.move(-10, -10)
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
