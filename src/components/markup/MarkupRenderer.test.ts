import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MarkupRenderer from "./MarkupRenderer";
import { SUPABASE_URL } from "../../config/constants";

const render = (text: string) =>
    renderToStaticMarkup(createElement(MarkupRenderer, { text }));

describe("MarkupRenderer rich formatting", () => {
    it("keeps the colors the editor writes", () => {
        const html = render(
            'A <span style="color: #e5484d;">red</span> and <span style="background-color: #fcb90055;">lit</span> word',
        );
        expect(html).toContain('<span style="color:#e5484d">red</span>');
        expect(html).toContain(
            '<span style="background-color:#fcb90055">lit</span>',
        );
    });

    it("drops any other style", () => {
        const html = render(
            '<span style="color: red; position: fixed; background-image: url(x)">x</span>',
        );
        expect(html).not.toMatch(/fixed|url\(|color:red/);
        expect(html).toContain(">x</span>");
    });

    it("aligns blocks and still reads the markdown inside", () => {
        const html = render(
            '<div style="text-align: center">\n  ## Welcome\n\n  **Hi** <span style="color: #12ab34;">there</span>\n</div>',
        );
        expect(html).toContain('<div style="text-align:center">');
        expect(html).toContain("<strong>Hi</strong>");
        expect(html).toContain("Welcome</h5>");
    });

    it("turns a lone video link into a click-to-play button", () => {
        const html = render("https://youtu.be/abcdefgh");
        expect(html).toContain("Play video");
        expect(html).not.toContain("<iframe");
        // a video link inside a sentence stays a link
        expect(render("Watch [this](https://youtu.be/abcdefgh) now")).toContain(
            'href="https://youtu.be/abcdefgh"',
        );
    });

    it("shows only images from our own storage", () => {
        const ours = `${SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/apply/content/a.png`;
        expect(render(`![Poster](${ours})`)).toContain(`<img src="${ours}"`);
        const remote = render("![Tracker](https://example.com/t.png)");
        expect(remote).not.toContain("<img");
        expect(remote).toContain("Tracker");
    });
});
