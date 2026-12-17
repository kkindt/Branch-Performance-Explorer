import type { Category, DataEvent, Region } from '../data/types.ts'
import { readStored, writeStored } from './storage.ts'

/**
 * A company event an Admin adds to the trend chart, e.g. "Spring promo starts".
 * Unlike the built-in data events it isn't tied to a region or category, so it shows whenever its month is in range.
 */
export interface CompanyEvent {
  id: string
  /** YYYY-MM. */
  month: string
  label: string
}

export const MAX_LABEL_LENGTH = 40

const STORAGE_KEY = 'report-explorer:events:v1'
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/** Trims and collapses spaces, so "  Spring   promo " is stored as "Spring promo". */
export function cleanLabel(label: string): string {
  return label.trim().replace(/\s+/g, ' ')
}

/** The message to show next to the label field, or null when the event can be added. */
export function eventProblem(
  events: readonly CompanyEvent[],
  month: string,
  label: string,
): string | null {
  const clean = cleanLabel(label)
  if (clean === '') return 'Enter a label for the event.'
  if (clean.length > MAX_LABEL_LENGTH)
    return `Keep the label to ${MAX_LABEL_LENGTH} characters or fewer.`
  if (!MONTH.test(month)) return 'Choose a month.'
  if (events.some((e) => e.month === month && e.label.toLowerCase() === clean.toLowerCase()))
    return 'That event is already on this month.'
  return null
}

/** Adds the event (label cleaned) and keeps the list in month order. */
export function addEvent(events: readonly CompanyEvent[], event: CompanyEvent): CompanyEvent[] {
  return [...events, { ...event, label: cleanLabel(event.label) }].sort((a, b) =>
    a.month.localeCompare(b.month),
  )
}

/** Company events in the shape the chart draws, after the built-in ones. */
export function chartEvents(
  builtIn: readonly DataEvent[],
  company: readonly CompanyEvent[],
): DataEvent[] {
  return [...builtIn, ...company.map(({ month, label }) => ({ month, label }))]
}

/** Events that belong to what's in view: one tied to a region or category shows only while it's selected. */
export function eventsInView(
  events: readonly DataEvent[],
  regions: readonly Region[],
  categories: readonly Category[],
): DataEvent[] {
  return events.filter(
    (e) =>
      (e.region === undefined || regions.includes(e.region)) &&
      (e.category === undefined || categories.includes(e.category)),
  )
}

function looksLikeEvent(value: unknown): value is CompanyEvent {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.month === 'string' &&
    MONTH.test(v.month) &&
    typeof v.label === 'string' &&
    cleanLabel(v.label) !== ''
  )
}

/** Accepts only well-formed events, so a hand-edited store can't break the chart. */
export function parseEvents(raw: string | null): CompanyEvent[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(looksLikeEvent) : []
  } catch {
    return []
  }
}

export const loadEvents = (): CompanyEvent[] => parseEvents(readStored(STORAGE_KEY))

/** Events are a demo convenience; if storage refuses, the chart still has the built-in ones. */
export function persistEvents(events: readonly CompanyEvent[]): void {
  writeStored(STORAGE_KEY, JSON.stringify(events))
}
