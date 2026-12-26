import type { SitePermission } from "./links";

export type PermissionInfo = {
    value: SitePermission;
    label: string;
};

export const PERMISSIONS: PermissionInfo[] = [
    { value: "ADMIN", label: "Site Admin" },
    { value: "CLUBS", label: "Clubs" },
    { value: "OPPORTUNITIES", label: "Opportunities" },
    { value: "APPLICATIONS", label: "SU Applications" },
    { value: "ELECTIONS", label: "Elections" },
    { value: "VALENTINES", label: "Valentines" },
];

export const permissionLabel = (value: string) =>
    PERMISSIONS.find((p) => p.value === value)?.label ?? value;
