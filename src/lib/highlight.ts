import type { BranchRow } from './query.ts'

/** Metrics a highlight rule can test. Rates are 0–1; the UI shows and takes them as percents. */
export const RULE_METRICS = ['onTimeRate', 'returnRate', 'units', 'revenue'] as const
export type RuleMetric = (typeof RULE_METRICS)[number]
export type RuleOp = 'below' | 'above'

/** "Flag rows where <metric> is <op> <value>". One rule per report, saved with the view. */
export interface HighlightRule {
  metric: RuleMetric
  op: RuleOp
  value: number
}

export const RULE_LABELS: Record<RuleMetric, string> = {
  onTimeRate: 'On-time delivery',
  returnRate: 'Return rate',
  units: 'Units',
  revenue: 'Revenue',
}

export const isRateMetric = (m: RuleMetric) => m === 'onTimeRate' || m === 'returnRate'

export function matchesRule(row: BranchRow, rule: HighlightRule): boolean {
  const v = row[rule.metric]
  return rule.op === 'below' ? v < rule.value : v > rule.value
}

/** Plain-words description for the flag, the legend and screen readers. */
export function describeRule(rule: HighlightRule): string {
  const value = isRateMetric(rule.metric)
    ? `${Math.round(rule.value * 1000) / 10}%`
    : rule.value.toLocaleString('en-US')
  return `${RULE_LABELS[rule.metric]} ${rule.op} ${value}`
}

/** URL form, e.g. "onTimeRate:below:0.9". Anything malformed gives null (no rule). */
export function serializeRule(rule: HighlightRule): string {
  return `${rule.metric}:${rule.op}:${rule.value}`
}

export function parseRule(text: string | null): HighlightRule | null {
  if (!text) return null
  const [metric, op, raw] = text.split(':')
  const value = Number(raw)
  if (!RULE_METRICS.includes(metric as RuleMetric)) return null
  if (op !== 'below' && op !== 'above') return null
  if (raw === undefined || raw === '' || !Number.isFinite(value)) return null
  return { metric: metric as RuleMetric, op, value }
}
