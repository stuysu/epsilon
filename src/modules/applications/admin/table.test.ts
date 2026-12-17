import { describe, expect, it } from "vitest";
import {
    guessDecisionColumn,
    guessIdColumn,
    hasLink,
    parseIdPaste,
    parseTable,
    readDecisions,
    readTable,
} from "./table";

describe("parseTable", () => {
    it("reads a Sheets paste as tab-separated cells", () => {
        expect(parseTable('A1B2C3D4\taccepted\n"x\ty"\tno\n')).toEqual([
            ["A1B2C3D4", "accepted"],
            ["x\ty", "no"],
        ]);
    });

    it("reads CSV with quoted commas", () => {
        expect(parseTable('id,name\nA1B2C3D4,"Lee, Sam"')).toEqual([
            ["id", "name"],
            ["A1B2C3D4", "Lee, Sam"],
        ]);
    });

    it("splits plain lines on spaces", () => {
        expect(parseTable("A1B2C3D4 accepted\n\nB1B2C3D4  rejected")).toEqual([
            ["A1B2C3D4", "accepted"],
            ["B1B2C3D4", "rejected"],
        ]);
    });
});

describe("readTable", () => {
    it("keeps the first row when it holds an ID", () => {
        const table = readTable("a1b2c3d4\tyes\nB1B2C3D4\tno");
        expect(table.hasHeader).toBe(false);
        expect(table.headers).toEqual(["Column 1", "Column 2"]);
        expect(table.rows).toHaveLength(2);
    });

    it("takes a first row without IDs as the header", () => {
        const table = readTable(
            "Timestamp,Anonymity ID\n11/20/2026,A1B2C3D4\n11/21/2026,bad",
        );
        expect(table.hasHeader).toBe(true);
        expect(table.headers).toEqual(["Timestamp", "Anonymity ID"]);
        expect(guessIdColumn(table)).toBe(1);
    });
});

describe("parseIdPaste", () => {
    it("skips a header line and counts duplicates", () => {
        expect(
            parseIdPaste("Anonymity ID\na1b2c3d4\nA1B2C3D4, B1B2C3D4;nope"),
        ).toEqual({
            valid: ["A1B2C3D4", "B1B2C3D4"],
            invalid: ["NOPE"],
            duplicates: 1,
            header: "Anonymity ID",
        });
    });

    it("keeps a mistyped first ID instead of treating it as a header", () => {
        const parsed = parseIdPaste("A1B2C3D\nB1B2C3D4");
        expect(parsed.header).toBeNull();
        expect(parsed.invalid).toEqual(["A1B2C3D"]);
    });
});

describe("readDecisions", () => {
    it("sorts IDs by decision and reports problems", () => {
        const table = readTable(
            [
                "ID\tDecision",
                "A1B2C3D4\tAccepted",
                "B1B2C3D4\trejected",
                "C1B2C3D4\tmaybe",
                "short\taccepted",
                "D1B2C3D4\taccepted",
                "D1B2C3D4\trejected",
            ].join("\n"),
        );
        const id = guessIdColumn(table);
        const decision = guessDecisionColumn(table, id);
        expect([id, decision]).toEqual([0, 1]);
        expect(readDecisions(table, id, decision)).toEqual({
            accepted: ["A1B2C3D4"],
            rejected: ["B1B2C3D4"],
            invalid: ["SHORT"],
            unclear: [{ id: "C1B2C3D4", value: "maybe" }],
            conflicts: ["D1B2C3D4"],
        });
    });
});

describe("hasLink", () => {
    it("matches the database's link rule", () => {
        for (const text of [
            "see https://x.test",
            "HTTP://x.test",
            "mailto:a@b.test",
            "www.example.test",
            "[here](/path)",
        ])
            expect(hasLink(text)).toBe(true);
        expect(hasLink("Bring a pen to the interview.")).toBe(false);
    });
});
