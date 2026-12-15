import { useId } from 'react'
import { CATEGORIES, type Region } from '../data/types.ts'
import { monthLabel } from '../lib/format.ts'
import type { Filters } from '../lib/query.ts'

interface Props {
  filters: Filters
  months: readonly string[]
  /** Regions the current role may see. */
  regionOptions: readonly Region[]
  onChange(next: Filters): void
  onReset(): void
}

function toggle<T extends string>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

export function FilterBar({ filters, months, regionOptions, onChange, onReset }: Props) {
  const searchId = useId()
  const fromId = useId()
  const toId = useId()

  return (
    <form
      className="panel filters"
      role="search"
      aria-label="Report filters"
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="field grow">
        <label htmlFor={searchId}>Branch name</label>
        <input
          id={searchId}
          type="search"
          value={filters.search}
          placeholder="Search branches"
          autoComplete="off"
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
        />
      </div>

      <div className="date-range">
        <div className="field">
          <label htmlFor={fromId}>From</label>
          <select
            id={fromId}
            value={filters.from}
            onChange={(e) => {
              const from = e.target.value
              onChange({ ...filters, from, to: from > filters.to ? from : filters.to })
            }}
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m, 'long')}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor={toId}>To</label>
          <select
            id={toId}
            value={filters.to}
            onChange={(e) => {
              const to = e.target.value
              onChange({ ...filters, to, from: to < filters.from ? to : filters.from })
            }}
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m, 'long')}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="chips">
        <legend>Region</legend>
        {regionOptions.map((region) => (
          <label key={region} className="chip">
            <input
              type="checkbox"
              checked={filters.regions.includes(region)}
              onChange={() => onChange({ ...filters, regions: toggle(filters.regions, region) })}
            />
            <span>{region}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="chips">
        <legend>Product category</legend>
        {CATEGORIES.map((category) => (
          <label key={category} className="chip">
            <input
              type="checkbox"
              checked={filters.categories.includes(category)}
              onChange={() =>
                onChange({ ...filters, categories: toggle(filters.categories, category) })
              }
            />
            <span>{category}</span>
          </label>
        ))}
      </fieldset>

      <button type="button" className="btn-quiet" onClick={onReset}>
        Reset filters
      </button>
    </form>
  )
}
