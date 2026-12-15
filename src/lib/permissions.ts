import { REGIONS, type Region } from '../data/types.ts'

export const ROLES = ['viewer', 'regional', 'analyst', 'admin'] as const
export type Role = (typeof ROLES)[number]

export type Permission =
  | 'view-revenue'
  | 'export-csv'
  | 'save-view'
  | 'delete-view'
  | 'flag-rows'
  | 'annotate-chart'

interface Grant {
  permissions: readonly Permission[]
  /** Regions whose rows this role may see. Rows outside the scope never reach the page. */
  regions: readonly Region[]
}

/** The region the demo Regional manager looks after. */
export const MANAGED_REGION: Region = 'South'

const GRANTS: Record<Role, Grant> = {
  viewer: { permissions: [], regions: REGIONS },
  regional: {
    permissions: ['view-revenue', 'export-csv', 'save-view'],
    regions: [MANAGED_REGION],
  },
  analyst: {
    permissions: ['view-revenue', 'export-csv', 'save-view', 'flag-rows'],
    regions: REGIONS,
  },
  admin: {
    permissions: [
      'view-revenue',
      'export-csv',
      'save-view',
      'delete-view',
      'flag-rows',
      'annotate-chart',
    ],
    regions: REGIONS,
  },
}

export function can(role: Role, permission: Permission): boolean {
  return GRANTS[role].permissions.includes(permission)
}

/** Regions a role may see, in the standard region order. */
export function regionScope(role: Role): readonly Region[] {
  return GRANTS[role].regions
}

export const ROLE_LABELS: Record<Role, string> = {
  viewer: 'Viewer',
  regional: 'Regional',
  analyst: 'Analyst',
  admin: 'Admin',
}

export const ROLE_SUMMARY: Record<Role, string> = {
  viewer:
    'Sees delivery and unit metrics. Revenue is hidden and nothing can be saved or exported. Switch to Analyst to see revenue.',
  regional: `Regional manager for the ${MANAGED_REGION}. Sees only ${MANAGED_REGION} branches, with revenue, and can save views and export CSV.`,
  analyst: 'Sees every region with revenue, saves views, and exports CSV.',
  admin:
    'Everything an analyst can do, plus deleting saved views and adding company events to the trend chart.',
}
