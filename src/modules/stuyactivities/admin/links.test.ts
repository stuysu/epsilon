import { describe, expect, it } from "vitest";
import { ALL_LINKS, canOpen, getLinks } from "./links";

const all = (permissions: string[]) => [
    ...getLinks({ permissions }, "clubs"),
    ...getLinks({ permissions }, "site"),
];

describe("admin links", () => {
    it("gives ADMIN every page", () => {
        expect(all(["ADMIN"])).toHaveLength(ALL_LINKS.length);
    });
    it("gives other permissions only their own pages", () => {
        expect(all([])).toEqual([]);
        expect(all(["APPLICATIONS"])).toEqual([]);
        expect(canOpen({ permissions: ["VALENTINES"] }, "VALENTINES")).toBe(
            true,
        );
        expect(canOpen({ permissions: ["VALENTINES"] }, "ADMIN")).toBe(false);
    });
    it("keeps club pages under /stuyactivities/admin and the rest under /admin", () => {
        const clubs = getLinks({ permissions: ["CLUBS"] }, "clubs").map(
            (l) => l.to,
        );
        expect(clubs).toContain("/stuyactivities/admin/approve-pending");
        expect(clubs).toContain("/stuyactivities/admin/block-rooms");
        expect(getLinks({ permissions: ["CLUBS"] }, "site")).toEqual([]);
        const site = getLinks({ permissions: ["ADMIN"] }, "site").map(
            (l) => l.to,
        );
        expect(site).toContain("/admin/permissions");
        expect(site).not.toContain("/opportunities/admin");
        expect(site).not.toContain("/stuyactivities/admin/rooms");
        expect(getLinks({ permissions: ["OPPORTUNITIES"] }, "site")).toEqual(
            [],
        );
    });
});
