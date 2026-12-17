import { describe, expect, it } from 'vitest'
import type { BranchRow } from './query.ts'
import {
  describeRule,
  matchesRule,
  parseRule,
  ruleInEffect,
  ruleMetricsFor,
  serializeRule,
  type HighlightRule,
} from './highlight.ts'

const row = (over: Partial<BranchRow>): BranchRow => ({
  branchId: 'b1',
  branch: 'Harbor Point',
  region: 'North',
  revenue: 1000,
  units: 100,
  revenuePerUnit: 10,
  onTimeRate: 0.9,
  returnRate: 0.02,
  ...over,
})

const lowOnTime: HighlightRule = { metric: 'onTimeRate', op: 'below', value: 0.9 }

describe('matchesRule', () => {
  it('flags strictly below or above the value', () => {
    expect(matchesRule(row({ onTimeRate: 0.89 }), lowOnTime)).toBe(true)
    expect(matchesRule(row({ onTimeRate: 0.9 }), lowOnTime)).toBe(false)
    expect(matchesRule(row({ units: 101 }), { metric: 'units', op: 'above', value: 100 })).toBe(
      true,
    )
  })
})

describe('describeRule', () => {
  it('shows rates as percents and amounts as numbers', () => {
    expect(describeRule(lowOnTime)).toBe('On-time delivery below 90%')
    expect(describeRule({ metric: 'units', op: 'above', value: 500000 })).toBe(
      'Units above 500,000',
    )
  })
})

describe('parseRule and serializeRule', () => {
  it('round-trips a rule', () => {
    expect(parseRule(serializeRule(lowOnTime))).toEqual(lowOnTime)
  })

  it('rejects anything malformed', () => {
    for (const bad of [
      null,
      '',
      'onTimeRate',
      'nope:below:1',
      'onTimeRate:under:1',
      'onTimeRate:below:',
      'onTimeRate:below:x',
    ]) {
      expect(parseRule(bad)).toBeNull()
    }
  })
})

describe('ruleMetricsFor and ruleInEffect', () => {
  const revenueRule: HighlightRule = { metric: 'revenue', op: 'above', value: 1000 }

  it('drops revenue for roles without it', () => {
    expect(ruleMetricsFor(false)).not.toContain('revenue')
    expect(ruleMetricsFor(true)).toContain('revenue')
  })

  it('ignores a rule on a metric the role cannot use', () => {
    expect(ruleInEffect(revenueRule, ruleMetricsFor(false))).toBeNull()
    expect(ruleInEffect(revenueRule, ruleMetricsFor(true))).toBe(revenueRule)
    expect(ruleInEffect(null, ruleMetricsFor(true))).toBeNull()
  })
})
