export const ROLES = ['viewer', 'analyst', 'admin'] as const
export type Role = (typeof ROLES)[number]

export type Permission = 'view-revenue' | 'export-csv' | 'save-view' | 'delete-view'

const GRANTS: Record<Role, readonly Permission[]> = {
  viewer: [],
  analyst: ['view-revenue', 'export-csv', 'save-view'],
  admin: ['view-revenue', 'export-csv', 'save-view', 'delete-view'],
}

export function can(role: Role, permission: Permission): boolean {
  return GRANTS[role].includes(permission)
}

export const ROLE_LABELS: Record<Role, string> = {
  viewer: 'Viewer',
  analyst: 'Analyst',
  admin: 'Admin',
}

export const ROLE_SUMMARY: Record<Role, string> = {
  viewer:
    'Sees delivery and unit metrics. Revenue is hidden and nothing can be saved or exported. Switch to Analyst to see revenue.',
  analyst: 'Sees revenue, saves views, and exports CSV.',
  admin: 'Everything an analyst can do, plus deleting saved views.',
}
