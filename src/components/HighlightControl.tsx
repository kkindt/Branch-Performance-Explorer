import { useId } from 'react'
import { countOf } from '../lib/format.ts'
import {
  RULE_LABELS,
  RULE_METRICS,
  describeRule,
  isRateMetric,
  type HighlightRule,
  type RuleMetric,
} from '../lib/highlight.ts'

interface Props {
  rule: HighlightRule | null
  /** Metrics this role may test (no revenue for a Viewer). */
  metrics: readonly RuleMetric[]
  flaggedCount: number
  /** Roles without the flag-rows grant see the rule's result but can't change it. */
  readOnly?: boolean
  onChange(rule: HighlightRule | null): void
}

/** "Flag rows where <metric> is <below|above> <value>". Uncontrolled form: state lives in the URL once applied. */
export function HighlightControl({
  rule,
  metrics,
  flaggedCount,
  readOnly = false,
  onChange,
}: Props) {
  const id = useId()
  const key = rule === null ? 'none' : describeRule(rule)
  const status =
    rule === null
      ? null
      : flaggedCount === 0
        ? `No branches match "${describeRule(rule)}".`
        : `${countOf(flaggedCount, 'branch', 'branches')} flagged: ${describeRule(rule)}.`

  if (readOnly) {
    return status === null ? null : (
      <p className="highlight-status" role="status">
        {status}
      </p>
    )
  }

  return (
    <form
      key={key}
      className="highlight-form"
      aria-label="Flag rows"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const metric = String(data.get('metric')) as RuleMetric
        const op = data.get('op') === 'above' ? 'above' : 'below'
        const raw = Number(data.get('value'))
        if (!RULE_METRICS.includes(metric) || !Number.isFinite(raw)) return
        onChange({ metric, op, value: isRateMetric(metric) ? raw / 100 : raw })
      }}
    >
      <span className="highlight-lead">Flag rows where</span>
      <label className="sr-only" htmlFor={`${id}-m`}>
        Metric
      </label>
      <select id={`${id}-m`} name="metric" defaultValue={rule?.metric ?? 'onTimeRate'}>
        {metrics.map((m) => (
          <option key={m} value={m}>
            {RULE_LABELS[m]}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`${id}-o`}>
        Comparison
      </label>
      <select id={`${id}-o`} name="op" defaultValue={rule?.op ?? 'below'}>
        <option value="below">is below</option>
        <option value="above">is above</option>
      </select>
      <label className="sr-only" htmlFor={`${id}-v`}>
        Value (percent for rates)
      </label>
      <input
        id={`${id}-v`}
        name="value"
        type="number"
        step="any"
        required
        inputMode="decimal"
        defaultValue={
          rule === null
            ? 90
            : isRateMetric(rule.metric)
              ? Math.round(rule.value * 1000) / 10
              : rule.value
        }
      />
      <button type="submit" className="btn-quiet">
        Flag
      </button>
      {rule !== null && (
        <>
          <button type="button" className="btn-quiet" onClick={() => onChange(null)}>
            Clear flag
          </button>
          <p className="highlight-status" role="status">
            {status}
          </p>
        </>
      )}
    </form>
  )
}
