const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const currencyCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export const formatCompact = (n: number) => compact.format(n)
export const formatCurrencyCompact = (n: number) => `$${compact.format(n)}`
export const formatInt = (n: number) => integer.format(n)
export const formatCurrency = (n: number) => currency.format(n)
export const formatCurrencyCents = (n: number) => currencyCents.format(n)
export const formatPercent = (n: number, digits = 1) => `${(n * 100).toFixed(digits)}%`

/** 'YYYY-MM' to 'Jan 24' (short) or 'January 2024' (long). */
export function monthLabel(month: string, style: 'short' | 'long' = 'short'): string {
  const [year, mo] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, mo - 1, 1))
  return style === 'long'
    ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    : date.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' })
}

/** "1 branch", "3 branches". */
export function countOf(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** Short and full number formats for a chart metric: "$1.2M" and "$1,234,567", or "12K" and "12,345". */
export function metricFormats(metric: 'revenue' | 'units'): {
  short: (n: number) => string
  full: (n: number) => string
} {
  return metric === 'revenue'
    ? { short: formatCurrencyCompact, full: formatCurrency }
    : { short: formatCompact, full: formatInt }
}
