export default function hasPermission(
    user: { permission?: string; permissions?: string[] },
    ...names: string[]
): boolean {
    return names.some(
        (name) => user.permissions?.includes(name) || user.permission === name,
    );
}
