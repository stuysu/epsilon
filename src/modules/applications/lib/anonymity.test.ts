import { describe, expect, it } from "vitest";
import { deriveAnonymityId, generateSecret, parseIdList } from "./anonymity";

// computed with node:crypto as the old site did:
// sha256(applicationId + secret).hex.slice(0, 8).toUpperCase()
const VECTORS = [
    // a new 40-character secret
    [
        "5f3c2a1b9e8d7c6b5a493827",
        "0a1b2c3d4e5f60718293a4b5c6d7e8f901234567",
        "227FD3C4",
    ],
    // old secrets used padStart(2), so they can be as short as 10 characters
    ["64a1f0c2e3b4d5a6f7081920", "7f3a9b2c1d", "2987C62E"],
    ["65f1e2d3c4b5a69788796a5b", "1a2b3c4d5e6f7a8b9c0d", "26BE911B"],
    [
        "000000000000000000000000",
        "ffffffffffffffffffffffffffffffffffffffff",
        "14A4969B",
    ],
];

describe("anonymity", () => {
    it("matches the old site's algorithm", async () => {
        for (const [publicId, secret, expected] of VECTORS)
            expect(await deriveAnonymityId(publicId, secret)).toBe(expected);
    });

    it("makes 40-character hex secrets", () => {
        for (let i = 0; i < 20; i++)
            expect(generateSecret()).toMatch(/^[0-9a-f]{40}$/);
    });

    it("splits, uppercases and de-duplicates ID lists", () => {
        expect(parseIdList("227fd3c4, 227FD3C4;2987c62e\nnope")).toEqual({
            valid: ["227FD3C4", "2987C62E"],
            invalid: ["NOPE"],
        });
    });
});
