/** Permission catalog. Grows as later phases add domains (servers, monitoring, automation...). */
export const PERMISSIONS = {
  USERS_MANAGE: 'users.manage',
  SETTINGS_MANAGE: 'settings.manage',
  AUDIT_READ: 'audit.read',
  SERVERS_MANAGE: 'servers.manage',
  SERVERS_READ: 'servers.read',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: { key: PermissionKey; description: string }[] = [
  { key: PERMISSIONS.USERS_MANAGE, description: 'Create, update, and delete users and roles' },
  { key: PERMISSIONS.SETTINGS_MANAGE, description: 'Manage organization and system settings' },
  { key: PERMISSIONS.AUDIT_READ, description: 'Read the audit log' },
  { key: PERMISSIONS.SERVERS_MANAGE, description: 'Add, edit, and remove infrastructure' },
  { key: PERMISSIONS.SERVERS_READ, description: 'View infrastructure and monitoring data' },
];

/** Default roles provisioned by the setup wizard. */
export const DEFAULT_ROLES: { name: string; description: string; permissions: PermissionKey[] }[] = [
  {
    name: 'Administrator',
    description: 'Full access to every feature',
    permissions: ALL_PERMISSIONS.map((p) => p.key),
  },
  {
    name: 'Operator',
    description: 'Manage infrastructure and view audit history',
    permissions: [PERMISSIONS.SERVERS_MANAGE, PERMISSIONS.SERVERS_READ, PERMISSIONS.AUDIT_READ],
  },
  {
    name: 'Viewer',
    description: 'Read-only access to infrastructure data',
    permissions: [PERMISSIONS.SERVERS_READ],
  },
];
