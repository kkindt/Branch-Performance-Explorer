// Browser smoke check: loads the built app (served by `vite preview`), runs axe-core
// against WCAG 2.2 AA at desktop and phone width and as each role, and fails on any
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
  if (size.name === 'phone') {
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
for (const size of SIZES) {
  for (const role of ROLES) {
    const { page, errors } = await open(size)
    await page.getByRole('radio', { name: role, exact: true }).check()
    await page.waitForTimeout(200)
    await scan(page, size, `${size.name} / ${role}`, errors)
    await page.close()
  }

  // Live mode: lock to Viewer, then check the demo controls and wording are gone, after a reload too.
  const { page, errors } = await open(size)
  const label = `${size.name} / live Viewer`
  await page.getByRole('radio', { name: 'Viewer', exact: true }).check()
  await page.getByRole('button', { name: 'Go live as Viewer' }).click()
  await page.getByRole('button', { name: 'Go live', exact: true }).click()
  await page.reload()
  await page.getByRole('heading', { name: 'All branches' }).waitFor()
  if ((await page.getByRole('radio', { name: 'Admin', exact: true }).count()) > 0) {
    failures.push(`${label}: role picker still shown`)
  }
  const text = await page.locator('body').innerText()
  if (/\bdemo\b/i.test(text)) failures.push(`${label}: page still says "demo"`)
  if (/revenue/i.test(await page.locator('main').innerText())) {
    failures.push(`${label}: Viewer sees revenue`)
  }
  await scan(page, size, label, errors)
  await page.close()
}
await browser.close()

if (failures.length > 0) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
console.log('\nSmoke check passed.')
