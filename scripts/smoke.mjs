// Browser smoke check: loads the built app (served by `vite preview`), runs axe-core
// against WCAG 2.2 AA at desktop and phone width and as each role, and fails on any
// violation, console error or horizontal scroll at phone width.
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
const browser = await chromium.launch()
for (const size of SIZES) {
  for (const role of ROLES) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height } })
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(BASE)
    await page.getByRole('radio', { name: role, exact: true }).check()
    await page.waitForTimeout(200)

    await page.addScriptTag({ content: axeSource })
    const result = await page.evaluate(() =>
      // eslint-disable-next-line no-undef
      axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }),
    )
    const label = `${size.name} / ${role}`
    for (const v of result.violations) {
      failures.push(`${label}: axe ${v.id} (${v.impact}) on ${v.nodes.length} node(s): ${v.help}`)
    }
    for (const e of errors) failures.push(`${label}: console error: ${e}`)
    if (size.name === 'phone') {
      const scrollW = await page.evaluate(() => document.documentElement.scrollWidth)
      if (scrollW > size.width) failures.push(`${label}: horizontal scroll (${scrollW}px wide)`)
    }
    console.log(`${failures.length === 0 ? 'ok  ' : '... '} ${label}`)
    await page.close()
  }
}
await browser.close()

if (failures.length > 0) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
console.log('\nSmoke check passed.')
