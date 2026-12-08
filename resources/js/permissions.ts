export type AuthUser = { role: string; permissions?: string[] };

export const PERMISSION_KEYS = [
    'view_assets',
    'manage_assets',
    'view_borrowings',
    'create_borrowings',
    'create_requests',
    'manage_borrowings',
    'manage_categories',
    'view_reports',
    'manage_users',
    'view_activity_logs',
    'manage_settings',
] as const;

const ROLE_DEFAULTS: Record<string, readonly string[]> = {
    super_admin: PERMISSION_KEYS,
    admin: [
        'view_assets',
        'manage_assets',
        'view_borrowings',
        'create_borrowings',
        'create_requests',
        'manage_borrowings',
        'manage_categories',
        'view_reports',
        'manage_users',
        'view_activity_logs',
    ],
    user: ['view_assets', 'view_borrowings', 'create_borrowings', 'create_requests'],
};

export function permissionsFor(auth: AuthUser | null | undefined): string[] {
    if (!auth) return [];
    if (auth.permissions !== undefined) return auth.permissions;
    return [...(ROLE_DEFAULTS[auth.role] ?? [])];
}

export function can(auth: AuthUser | null | undefined, permission: string): boolean {
    return permissionsFor(auth).includes(permission);
}
