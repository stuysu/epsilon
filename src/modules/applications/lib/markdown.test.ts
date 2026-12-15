import { describe, expect, it } from "vitest";
import {
    allowedImage,
    allowedLink,
    opensNewTab,
    safeStyle,
    shiftedHeading,
    unwrapAligned,
    videoEmbed,
} from "./markdown";

const PREFIX = "http://127.0.0.1:54321/storage/v1/object/public/apply/";

describe("markdown rules", () => {
    it("allow only safe links", () => {
        for (const href of [
            "https://example.com",
            "http://example.com",
            "mailto:someone@example.com",
            "/apply",
            "#section",
        ])
            expect(allowedLink(href)).toBe(true);
        for (const href of [
            "javascript:alert(1)",
            "data:text/html,x",
            "//example.com",
            "/\\example.com",
            "vbscript:x",
            "",
        ])
            expect(allowedLink(href)).toBe(false);
    });

    it("allow images only from the apply bucket", () => {
        expect(allowedImage(`${PREFIX}hero.png`, PREFIX)).toBe(true);
        expect(allowedImage(`${PREFIX}../private/x.png`, PREFIX)).toBe(false);
        expect(allowedImage("https://example.com/x.png", PREFIX)).toBe(false);
    });

    it("open other sites in a new tab", () => {
        expect(opensNewTab("https://example.com")).toBe(true);
        expect(opensNewTab("/apply")).toBe(false);
        expect(opensNewTab("#top")).toBe(false);
    });

    it("shift headings down two levels", () => {
        expect(shiftedHeading(1)).toBe("h3");
        expect(shiftedHeading(2)).toBe("h4");
        expect(shiftedHeading(4)).toBe("h6");
        expect(shiftedHeading(6)).toBe("h6");
    });
});

// renderMarkdown needs a DOM, which the node test environment lacks
describe.skipIf(typeof DOMParser === "undefined")("renderMarkdown", () => {
    it("drops unsafe links and images and shifts headings", async () => {
        const { renderMarkdown } = await import("../components/MarkdownBody");
        const { html, dropped } = renderMarkdown(
            "# Title\n\n[bad](javascript:alert(1)) ![x](https://example.com/x.png) <script>x</script>",
        );
        expect(html).toContain("<h3>Title</h3>");
        expect(html).not.toContain("javascript:");
        expect(html).not.toContain("<script");
        expect(dropped).toHaveLength(2);
    });
});

describe("rich formatting", () => {
    it("opens aligned blocks so the markdown inside is read", () => {
        expect(
            unwrapAligned(
                '<div style="text-align: center">\n  Hi **there**\n</div>',
            ),
        ).toBe('\n\n<div data-align="center">\n\nHi **there**\n\n</div>\n\n');
    });
    it("keeps only editor colors", () => {
        expect(safeStyle("color: #E5484D; position: fixed")).toBe(
            "color: #e5484d",
        );
        expect(safeStyle("background-color: #f5d90a55")).toBe(
            "background-color: #f5d90a55",
        );
        expect(safeStyle("color: url(x)")).toBe("");
    });
    it("turns video links into privacy-friendly embeds", () => {
        expect(videoEmbed("https://youtu.be/dQw4w9WgXcQ")).toBe(
            "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
        );
        expect(videoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
            "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
        );
        expect(videoEmbed("https://vimeo.com/123456")).toBe(
            "https://player.vimeo.com/video/123456?dnt=1",
        );
        expect(videoEmbed("https://evil.example/youtube.com/watch?v=x")).toBe(
            null,
        );
    });
});
