import { useState } from 'react'
import { addEvent, loadEvents, persistEvents, type CompanyEvent } from '../lib/annotations.ts'

export function useCompanyEvents() {
  const [events, setEvents] = useState<CompanyEvent[]>(loadEvents)

  function commit(next: CompanyEvent[]) {
    setEvents(next)
    persistEvents(next)
  }

  return {
    events,
    add: (event: CompanyEvent) => commit(addEvent(events, event)),
    remove: (id: string) => commit(events.filter((e) => e.id !== id)),
  }
}
