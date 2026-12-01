import { useMemo } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { SUPABASE_URL } from "../../../config/constants";
import {
    allowedImage,
    allowedLink,
    LINK_PATTERN,
    opensNewTab,
    shiftedHeading,
} from "../lib/markdown";

const IMAGE_PREFIX = `${SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/apply/`;

export function renderMarkdown(source: string): {
    html: string;
    dropped: string[];
} {
    const dropped: string[] = [];
    // DOMParser documents never load images, so this pass fetches nothing
    const raw = new DOMParser().parseFromString(
        marked.parse(source, { async: false }),
        "text/html",
    );
    raw.querySelectorAll("img").forEach((image) => {
        const src = image.getAttribute("src") ?? "";
        if (!allowedImage(src, IMAGE_PREFIX)) {
            dropped.push(`Image: ${src || "(no address)"}`);
            image.remove();
        }
    });
    raw.querySelectorAll("a").forEach((link) => {
        const href = link.getAttribute("href") ?? "";
        if (!allowedLink(href)) {
            dropped.push(`Link: ${href || "(no address)"}`);
            // keep the words, lose the link
            link.replaceWith(...Array.from(link.childNodes));
        }
    });
    const clean = DOMPurify.sanitize(raw.body.innerHTML, {
        // only what markdown emits
        ALLOWED_TAGS: [
            "p",
            "br",
            "hr",
            "strong",
            "em",
            "del",
            "code",
            "pre",
            "blockquote",
            "a",
            "img",
            "ul",
            "ol",
            "li",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "h6",
            "table",
            "thead",
            "tbody",
            "tr",
            "th",
            "td",
        ],
        ALLOWED_ATTR: ["href", "title", "start", "src", "alt"],
        ALLOWED_URI_REGEXP: LINK_PATTERN,
    });
    const document = new DOMParser().parseFromString(clean, "text/html");
    document.querySelectorAll("a").forEach((link) => {
        const href = link.getAttribute("href");
        if (!href || !opensNewTab(href)) return;
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
    });
    document.querySelectorAll("img").forEach((image) => {
        image.setAttribute("loading", "lazy");
        if (!image.hasAttribute("alt")) image.setAttribute("alt", "");
    });
    document.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((heading) => {
        const shifted = document.createElement(
            shiftedHeading(Number(heading.tagName.slice(1))),
        );
        shifted.append(...Array.from(heading.childNodes));
        heading.replaceWith(shifted);
    });
    return { html: document.body.innerHTML, dropped };
}

export default function MarkdownBody({
    children,
    showDropped = false,
}: {
    children: string;
    // admin previews list what students won't see
    showDropped?: boolean;
}) {
    const { html, dropped } = useMemo(
        () => renderMarkdown(children),
        [children],
    );
    return (
        <>
            {showDropped && dropped.length > 0 && (
                <div
                    role="note"
                    className="mb-4 rounded-lg border border-yellow p-3 text-[13px] text-yellow"
                >
                    <p className="mb-1 font-bold text-yellow">
                        Students won’t see{" "}
                        {dropped.length === 1 ? "this" : "these"}:
                    </p>
                    <ul className="list-disc pl-5">
                        {dropped.map((item, index) => (
                            <li key={index} className="break-all">
                                {item}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-1 text-yellow">
                        Links must start with https://, mailto:, / or #. Images
                        must be uploaded to the apply storage bucket.
                    </p>
                </div>
            )}
            <div
                className="apply-markdown break-words text-[13px] font-medium leading-[1.3] text-typography-2"
                dangerouslySetInnerHTML={{ __html: html }}
            />
        </>
    );
}
