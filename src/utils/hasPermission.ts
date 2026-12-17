import type { SitePermission } from "../modules/stuyactivities/admin/links";

export default function hasPermission(
    user: { permission?: string; permissions?: string[] },
    ...names: SitePermission[]
): boolean {
    return names.some(
        (name) => user.permissions?.includes(name) || user.permission === name,
    );
}
