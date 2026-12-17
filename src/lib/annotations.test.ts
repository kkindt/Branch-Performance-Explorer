import { describe, expect, it } from 'vitest'
import {
  MAX_LABEL_LENGTH,
  addEvent,
  chartEvents,
  eventProblem,
  eventsInView,
  parseEvents,
  type CompanyEvent,
} from './annotations.ts'

const promo: CompanyEvent = { id: 'a', month: '2025-05', label: 'Spring promo' }

describe('eventProblem', () => {
  it('accepts a label and month', () => {
    expect(eventProblem([], '2025-05', 'Spring promo')).toBeNull()
  })

  it('asks for a label when it is blank', () => {
    expect(eventProblem([], '2025-05', '   ')).toBe('Enter a label for the event.')
  })

  it('limits the label length after trimming', () => {
    expect(eventProblem([], '2025-05', `  ${'x'.repeat(MAX_LABEL_LENGTH)}  `)).toBeNull()
    expect(eventProblem([], '2025-05', 'x'.repeat(MAX_LABEL_LENGTH + 1))).toMatch(/characters/)
  })

  it('needs a real month', () => {
    expect(eventProblem([], '2025-13', 'Promo')).toBe('Choose a month.')
    expect(eventProblem([], '', 'Promo')).toBe('Choose a month.')
  })

  it('refuses the same label twice in one month, ignoring case and spacing', () => {
    expect(eventProblem([promo], '2025-05', ' spring  PROMO ')).toBe(
      'That event is already on this month.',
    )
    expect(eventProblem([promo], '2025-06', 'Spring promo')).toBeNull()
  })
})

describe('addEvent', () => {
  it('cleans the label and keeps month order', () => {
    const list = addEvent([promo], { id: 'b', month: '2024-11', label: '  Price   change ' })
    expect(list.map((e) => e.label)).toEqual(['Price change', 'Spring promo'])
  })
})

describe('chartEvents', () => {
  it('puts company events after the built-in ones, unscoped', () => {
    const builtIn = [{ month: '2024-09', label: 'Branch opens', region: 'West' as const }]
    expect(chartEvents(builtIn, [promo])).toEqual([
      ...builtIn,
      { month: '2025-05', label: 'Spring promo' },
    ])
  })
})

describe('parseEvents', () => {
  it('keeps only well-formed events', () => {
    const raw = JSON.stringify([
      promo,
      { id: 'x', month: 'May', label: 'Bad month' },
      { id: 'y', month: '2025-01', label: '  ' },
      { month: '2025-01', label: 'No id' },
      'nonsense',
    ])
    expect(parseEvents(raw)).toEqual([promo])
  })

  it('survives missing or broken storage', () => {
    expect(parseEvents(null)).toEqual([])
    expect(parseEvents('{not json')).toEqual([])
    expect(parseEvents('{"a":1}')).toEqual([])
  })
})

describe('eventsInView', () => {
  const events = [
    { month: '2025-01', label: 'Everywhere' },
    { month: '2025-02', label: 'West only', region: 'West' as const },
    { month: '2025-03', label: 'Novelty only', category: 'Novelty' as const },
  ]

  it('keeps events whose region and category are in view', () => {
    expect(eventsInView(events, ['West'], ['Novelty']).map((e) => e.label)).toEqual([
      'Everywhere',
      'West only',
      'Novelty only',
    ])
    expect(eventsInView(events, ['North'], ['Core']).map((e) => e.label)).toEqual(['Everywhere'])
  })
})
