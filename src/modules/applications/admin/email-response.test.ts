import { describe, expect, it } from "vitest";
import { readEmailResponse } from "./email-response";

const httpError = (status: number, body: unknown) => ({
    context: new Response(JSON.stringify(body), { status }),
});

describe("readEmailResponse", () => {
    it("returns the result of a send", async () => {
        expect(
            await readEmailResponse({ sent: 12, dry_run: false }, null),
        ).toEqual({ result: { sent: 12, dry_run: false } });
    });

    it("explains refusals by code", async () => {
        for (const [status, code, text] of [
            [429, "cooldown", "less than 10 minutes"],
            [409, "duplicate", "already attempted"],
            [409, "too_few", "Fewer than 5"],
            [409, "open", "after the application closes"],
        ] as const) {
            const outcome = await readEmailResponse(
                null,
                httpError(status, { code, error: "x" }),
            );
            expect(outcome.failure).toBeUndefined();
            expect(outcome.rejected).toContain(text);
        }
    });

    it("falls back to the status, then the server's message", async () => {
        expect(
            (await readEmailResponse(null, httpError(429, {}))).rejected,
        ).toContain("Wait 10 minutes");
        expect(
            (
                await readEmailResponse(
                    null,
                    httpError(409, { error: "something new" }),
                )
            ).rejected,
        ).toBe("No email was sent: something new");
    });

    it("reports a partial send", async () => {
        expect(
            await readEmailResponse(
                null,
                httpError(502, { sent: 50, failed_batch: 2, code: "failed" }),
            ),
        ).toEqual({ failure: { sent: 50, failed_batch: 2 } });
    });

    it("treats an unknown failure as uncertain", async () => {
        expect(await readEmailResponse(null, new Error("network"))).toEqual({
            failure: { sent: null, failed_batch: null },
        });
    });
});
