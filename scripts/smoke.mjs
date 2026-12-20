// Browser smoke check: loads the built app (served by `vite preview`), runs axe-core
// against WCAG 2.2 AA at desktop and two phone widths and as each role, and fails on any
// violation, console error or horizontal scroll at phone width. Also checks Live mode as a Viewer.
// Usage: npm run build && npx vite preview --port 4173 & npm run smoke
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const BASE = process.env.SMOKE_URL ?? 'http://localhost:4173/'
const ROLES = ['Viewer', 'Regional', 'Analyst', 'Admin']
const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'small phone', width: 320, height: 700 },
]

const failures = []

async function scan(page, size, label, errors) {
  await page.addScriptTag({ content: axeSource })
  const result = await page.evaluate(() =>
    // eslint-disable-next-line no-undef
    axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }),
  )
  for (const v of result.violations) {
    failures.push(`${label}: axe ${v.id} (${v.impact}) on ${v.nodes.length} node(s): ${v.help}`)
  }
  for (const e of errors) failures.push(`${label}: console error: ${e}`)
  if (size.width < 640) {
    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth)
    if (scrollW > size.width) failures.push(`${label}: horizontal scroll (${scrollW}px wide)`)
  }
  console.log(`${failures.length === 0 ? 'ok  ' : '... '} ${label}`)
}

async function open(size) {
  // Each new page gets its own browser context, so a live lock never leaks between checks.
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE)
  return { page, errors }
}

const browser = await chromium.launch()

/** Picks a role in Settings, then returns to the report. */
async function pickRole(page, role) {
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByLabel('View as').selectOption({ label: role })
  await page.getByRole('link', { name: 'Report', exact: true }).click()
  await page.getByRole('heading', { name: 'All branches' }).waitFor()
}

for (const size of SIZES) {
  for (const role of ROLES) {
    const { page, errors } = await open(size)
    await pickRole(page, role)
    await page.waitForTimeout(200)
    await scan(page, size, `${size.name} / ${role}`, errors)
    // Open menus must stay on the screen.
    for (const [name, menu] of [
      ['Columns', page.locator('.toolbar .menu')],
      ['Saved views', page.locator('.views-menu')],
    ]) {
      await menu.locator('summary').click()
      const box = await menu.locator('.menu-body').boundingBox()
      if (box === null || box.x < 0 || box.x + box.width > size.width) {
        failures.push(`${size.name} / ${role}: ${name} menu runs off the screen`)
      }
    }
    await scan(page, size, `${size.name} / ${role} / saved views open`, errors)
    await page.keyboard.press('Escape')
    // The drill-down opens in view, with focus on its heading.
    await page.locator('.table-panel .link-button').first().click()
    const heading = page.locator('#detail-heading')
    await heading.waitFor()
    const top = (await heading.boundingBox()).y
    if (top < 0 || top > size.height) {
      failures.push(`${size.name} / ${role}: drill-down opens off the screen`)
    }
    if (!(await heading.evaluate((el) => el === document.activeElement))) {
      failures.push(`${size.name} / ${role}: drill-down did not take focus`)
    }
    await scan(page, size, `${size.name} / ${role} / drill-down`, errors)
    await page.close()
  }

  // The Settings page itself, in both themes, and the report in the dark theme.
  {
    const { page, errors } = await open(size)
    await page.getByRole('link', { name: 'Settings' }).click()
    await scan(page, size, `${size.name} / settings`, errors)
    await page.getByRole('switch', { name: 'Dark theme' }).check()
    await scan(page, size, `${size.name} / settings dark`, errors)
    await page.getByRole('link', { name: 'Report', exact: true }).click()
    await page.getByRole('heading', { name: 'All branches' }).waitFor()
    await scan(page, size, `${size.name} / dark`, errors)
    await page.close()
  }

  // Live mode: lock to Viewer, then check the demo controls and wording are gone, after a reload too.
  const { page, errors } = await open(size)
  const label = `${size.name} / live Viewer`
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByLabel('View as').selectOption({ label: 'Viewer' })
  await page.getByRole('switch', { name: 'Live mode' }).check()
  if (await page.getByLabel('View as').isEnabled()) failures.push(`${label}: role still changeable`)
  await page.getByRole('link', { name: 'Report', exact: true }).click()
  await page.reload()
  await page.getByRole('heading', { name: 'All branches' }).waitFor()
  const text = await page.locator('body').innerText()
  if (/\bdemo\b|placeholder|change role/i.test(text)) {
    failures.push(`${label}: page still shows demo wording`)
  }
  if (/revenue/i.test(await page.locator('main').innerText())) {
    failures.push(`${label}: Viewer sees revenue`)
  }
  await scan(page, size, label, errors)
  // Turning live mode off brings the role picker back.
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('switch', { name: 'Live mode' }).uncheck()
  if (!(await page.getByLabel('View as').isEnabled())) {
    failures.push(`${label}: role picker still locked after live mode is off`)
  }
  await page.close()
}
await browser.close()

if (failures.length > 0) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
console.log('\nSmoke check passed.')
